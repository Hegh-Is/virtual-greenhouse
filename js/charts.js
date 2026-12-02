// Lightweight charts implementation (no external dependencies)
// This module provides the same exported API as before but draws simple
// line charts directly into canvas elements so we don't rely on Chart.js CDN.

import { getEffectiveLight } from './environment.js';

let currentState = null;
let canvases = {};
let canvasMeta = {};
let chartData = {};
let tooltipEl = null;

export function setChartsState(state) {
    currentState = state;
    if (state) window.__greenhouseState = state;
}

function getState() {
    return currentState || window.__greenhouseState || null;
}

function ensureHistoricalData(stateObj) {
    if (!stateObj) return null;
    if (!stateObj.historicalData) {
        stateObj.historicalData = { days: [], temperature: [], water: [], health: {}, growth: {}, co2: [], light: [] };
    }
    return stateObj.historicalData;
}

function getCanvas(id) {
    const el = document.getElementById(id);
    if (!el || !(el instanceof HTMLCanvasElement)) return null;
    canvases[id] = el;
    canvasMeta[id] = { dpr: 1 };
    return el;
}

function resizeCanvasToDisplaySize(id) {
    const el = canvases[id];
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const dpr = Math.max(1, window.devicePixelRatio || 1);
    const displayW = Math.max(1, Math.floor(rect.width));
    const displayH = Math.max(1, Math.floor(rect.height));
    el.style.width = displayW + 'px';
    el.style.height = displayH + 'px';
    el.width = Math.floor(displayW * dpr);
    el.height = Math.floor(displayH * dpr);
    const ctx = el.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    canvasMeta[id] = { dpr, w: displayW, h: displayH, ctx };
}

function resizeAllCanvases() {
    Object.keys(canvases).forEach((id) => resizeCanvasToDisplaySize(id));
}

export { resizeAllCanvases };

export function downloadAll() {
    Object.keys(canvases).forEach((id) => downloadChart(id));
}

export function downloadChart(id) {
    const c = canvases[id];
    if (!c) return;
    const url = c.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = id + '.png';
    document.body.appendChild(a);
    a.click();
    a.remove();
}

function clearCanvas(ctx) {
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
}

function drawLine(ctx, dataSets, labels, options = {}) {
    // ctx has been scaled to devicePixelRatio via setTransform; compute logical size
    const dpr = (ctx.canvas.width / ctx.canvas.clientWidth) || (window.devicePixelRatio || 1);
    const logicalW = ctx.canvas.width / dpr;
    const logicalH = ctx.canvas.height / dpr;
    clearCanvas(ctx);
    ctx.save();
    ctx.fillStyle = options.background || '#fff';
    ctx.fillRect(0, 0, logicalW, logicalH);
    // padding
    const pad = 28;
    const innerW = logicalW - pad * 2;
    const innerH = logicalH - pad * 2;

    // normalize dataset data to arrays (defensive: allow objects from older state formats)
    for (const ds of dataSets) {
        if (!Array.isArray(ds.data)) {
            if (ds.data && typeof ds.data === 'object') {
                try { ds.data = Object.values(ds.data); } catch (e) { ds.data = []; }
            } else {
                ds.data = [];
            }
        }
    }

    // compute min/max across datasets
    let min = Infinity, max = -Infinity;
    for (const ds of dataSets) {
        for (const v of ds.data) if (v !== null && v !== undefined) { min = Math.min(min, v); max = Math.max(max, v); }
    }
    if (!isFinite(min) || !isFinite(max)) { min = 0; max = 1; }
    if (min === max) { max = min + 1; }

    // draw grid lines
    ctx.strokeStyle = 'rgba(0,0,0,0.06)'; ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i <= 4; i++) {
        const y = pad + (innerH * i) / 4;
        ctx.moveTo(pad, y);
        ctx.lineTo(pad + innerW, y);
    }
    ctx.stroke();

    // draw each dataset
    const pointCount = labels.length || (dataSets[0] && dataSets[0].data.length) || 0;
    for (let s = 0; s < dataSets.length; s++) {
        const ds = dataSets[s];
        const color = ds.color || (['#ff6384','#36a2eb','#ffcd56','#4bc0c0','#9966ff','#ff9f40'][s % 6]);
        ctx.beginPath();
        let started = false;
        for (let i = 0; i < pointCount; i++) {
            const v = ds.data[i] == null ? null : Number(ds.data[i]);
            const x = pad + (pointCount > 1 ? (innerW * i) / (pointCount - 1) : innerW / 2);
            const y = pad + innerH - ((v - min) / (max - min)) * innerH;
            if (v === null) { started = false; continue; }
            if (!started) { ctx.moveTo(x, y); started = true; } else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.stroke();

        // optional fill
        if (ds.fill) {
            ctx.lineTo(pad + innerW, pad + innerH);
            ctx.lineTo(pad, pad + innerH);
            ctx.closePath();
            ctx.fillStyle = ds.fillColor || color + '33'; ctx.fill();
        }
    }

    // draw legend
    ctx.fillStyle = '#222'; ctx.font = '12px sans-serif';
    let lx = pad; let ly = 12;
    for (const ds of dataSets) {
        ctx.fillStyle = ds.color || '#333';
        ctx.fillRect(lx, ly, 10, 6);
        ctx.fillStyle = '#222'; ctx.fillText(ds.label || '', lx + 14, ly + 6);
        lx += 120;
    }

    ctx.restore();
}

function drawScatter(ctx, points, options = {}) {
    // points: [{x, y, size?, color?}]
    const dpr = (ctx.canvas.width / ctx.canvas.clientWidth) || (window.devicePixelRatio || 1);
    const logicalW = ctx.canvas.width / dpr;
    const logicalH = ctx.canvas.height / dpr;
    clearCanvas(ctx);
    ctx.save();
    ctx.fillStyle = options.background || '#fff';
    ctx.fillRect(0,0,logicalW,logicalH);
    const pad = 36;
    const innerW = logicalW - pad*2;
    const innerH = logicalH - pad*2;
    // compute bounds
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const p of points) {
        if (p.x == null || p.y == null) continue;
        minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
        minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
    }
    if (!isFinite(minX)) { minX = 0; maxX = 1; }
    if (!isFinite(minY)) { minY = 0; maxY = 1; }
    if (minX === maxX) maxX = minX + 1;
    if (minY === maxY) maxY = minY + 1;

    // axes
    ctx.strokeStyle = 'rgba(0,0,0,0.06)'; ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(pad, pad);
    ctx.lineTo(pad, pad + innerH);
    ctx.lineTo(pad + innerW, pad + innerH);
    ctx.stroke();

    // draw points
    for (const p of points) {
        if (p.x == null || p.y == null) continue;
        const rx = pad + ((p.x - minX) / (maxX - minX)) * innerW;
        const ry = pad + innerH - ((p.y - minY) / (maxY - minY)) * innerH;
        const size = (p.size || 6);
        ctx.beginPath();
        ctx.fillStyle = p.color || '#2f9c4f';
        ctx.arc(rx, ry, size, 0, Math.PI*2);
        ctx.fill();
    }

    // labels
    ctx.fillStyle = '#222'; ctx.font = '12px sans-serif';
    ctx.fillText(options.xLabel || 'Light (lux)', pad, logicalH - 8);
    ctx.save(); ctx.translate(10, logicalH/2); ctx.rotate(-Math.PI/2);
    ctx.fillText(options.yLabel || 'Avg Growth Δ', 0, 0);
    ctx.restore();

    ctx.restore();
}

export function initializeCharts() {
    const stateObj = getState();
    if (!stateObj) return;
    const historical = ensureHistoricalData(stateObj);
    // ensure canvases exist
    getCanvas('temperatureChart'); getCanvas('waterChart'); getCanvas('co2Chart'); getCanvas('lightChart'); getCanvas('healthChart'); getCanvas('growthChart'); getCanvas('growthAnalysisChart');
    // initial resize
    resizeAllCanvases();
    updateCharts();
    // keep responsive
    window.addEventListener('resize', () => {
        resizeAllCanvases();
        updateCharts();
    });
    // create tooltip element
    if (!tooltipEl) {
        tooltipEl = document.createElement('div');
        tooltipEl.className = 'chart-tooltip';
        tooltipEl.id = 'chart-tooltip';
        document.body.appendChild(tooltipEl);
    }
    // attach mouse handlers
    Object.keys(canvases).forEach((id) => {
        const c = canvases[id];
        if (!c) return;
        const moveFn = (ev) => handleMouseMove(ev, id);
        const leaveFn = () => { if (tooltipEl) tooltipEl.style.display = 'none'; };
        c.addEventListener('mousemove', moveFn);
        c.addEventListener('mouseleave', leaveFn);
        // store listeners so they can be removed later
        canvasMeta[id] = canvasMeta[id] || {};
        canvasMeta[id].listeners = { move: moveFn, leave: leaveFn };
    });
}

export function updateCharts() {
    const stateObj = getState();
    if (!stateObj || !stateObj.historicalData) return;
    const h = stateObj.historicalData;

    // Defensive normalization: ensure expected arrays/structures exist
    function ensureArr(obj, key) {
        if (!obj[key] || !Array.isArray(obj[key])) obj[key] = Array.isArray(obj[key]) ? obj[key] : [];
    }
    ensureArr(h, 'days');
    ensureArr(h, 'temperature');
    ensureArr(h, 'water');
    if (!h.co2 || !Array.isArray(h.co2)) h.co2 = [];
    if (!h.light || !Array.isArray(h.light)) h.light = [];
    if (!h.health || typeof h.health !== 'object') h.health = {};
    if (!h.growth || typeof h.growth !== 'object') h.growth = {};

    // temperature
    const tCanvas = canvases['temperatureChart'];
    if (tCanvas) {
        const datasets = [{ label: 'Temp (°C)', data: h.temperature, color: '#ff6384', fill: true, fillColor: 'rgba(255,99,132,0.12)' }];
        chartData['temperatureChart'] = { labels: h.days.slice(), datasets };
        drawLine(tCanvas.getContext('2d'), datasets, h.days);
    }

    // water
    const wCanvas = canvases['waterChart'];
    if (wCanvas) {
        const datasets = [{ label: 'Water (%)', data: h.water, color: '#36a2eb', fill: true, fillColor: 'rgba(54,162,235,0.12)' }];
        chartData['waterChart'] = { labels: h.days.slice(), datasets };
        drawLine(wCanvas.getContext('2d'), datasets, h.days);
    }

    // health (multiple plant types)
    const healthCanvas = canvases['healthChart'];
    if (healthCanvas) {
        const types = Object.keys(h.health || {});
        const datasets = types.map((k, i) => ({ label: k, data: h.health[k], color: ['#ff6384','#36a2eb','#ffcd56','#4bc0c0','#9966ff'][i % 5] }));
        if (datasets.length === 0) datasets.push({ label: 'No data', data: [], color: '#999' });
        chartData['healthChart'] = { labels: h.days.slice(), datasets };
        drawLine(healthCanvas.getContext('2d'), datasets, h.days);
    }

    // growth
    const growthCanvas = canvases['growthChart'];
    if (growthCanvas) {
        const types = Object.keys(h.growth || {});
        const datasets = types.map((k, i) => ({ label: k, data: h.growth[k], color: ['#4bc0c0','#ffcd56','#36a2eb','#ff6384'][i % 4] }));
        if (datasets.length === 0) datasets.push({ label: 'No data', data: [], color: '#999' });
        chartData['growthChart'] = { labels: h.days.slice(), datasets };
        drawLine(growthCanvas.getContext('2d'), datasets, h.days);
    }

    // co2
    const co2Canvas = canvases['co2Chart'];
    if (co2Canvas) {
        const datasets = [{ label: 'CO₂ (ppm)', data: h.co2, color: '#9966ff', fill: true, fillColor: 'rgba(153,102,255,0.08)' }];
        chartData['co2Chart'] = { labels: h.days.slice(), datasets };
        drawLine(co2Canvas.getContext('2d'), datasets, h.days);
    }

    // light
    const lightCanvas = canvases['lightChart'];
    if (lightCanvas) {
        const datasets = [{ label: 'Light (lux)', data: h.light, color: '#ff9f40', fill: true, fillColor: 'rgba(255,159,64,0.08)' }];
        chartData['lightChart'] = { labels: h.days.slice(), datasets };
        drawLine(lightCanvas.getContext('2d'), datasets, h.days);
    }

    // Growth vs Light/CO2 analysis (scatter)
    const analysisCanvas = canvases['growthAnalysisChart'];
    if (analysisCanvas) {
        // compute avg growth per day (total progress across plants)
        const types = Object.keys(h.growth || {});
        const dayCount = h.days.length;
        const avgGrowth = [];
        for (let i = 0; i < dayCount; i++) {
            let sum = 0, cnt = 0;
            for (const t of types) {
                const arr = h.growth[t] || [];
                if (arr[i] != null) { sum += arr[i]; cnt++; }
            }
            avgGrowth.push(cnt ? sum / cnt : null);
        }
        const points = [];
        for (let i = 1; i < dayCount; i++) {
            const prev = avgGrowth[i-1], cur = avgGrowth[i];
            if (prev == null || cur == null) continue;
            const delta = cur - prev;
            const light = h.light[i] || 0;
            const co2 = h.co2[i] || 0;
            // size scaled by co2 (clamped)
            const size = Math.max(3, Math.min(12, (co2 - 400) / 100));
            const color = light > 25000 ? '#ff9f40' : '#36a2eb';
            points.push({ x: light, y: delta, size, color });
        }
        drawScatter(analysisCanvas.getContext('2d'), points, { xLabel: 'Light (lux)', yLabel: 'Avg growth Δ' });
        chartData['growthAnalysisChart'] = { points };
    }
}

function handleMouseMove(ev, canvasId) {
    const meta = canvasMeta[canvasId];
    const info = chartData[canvasId];
    if (!meta || !info) return;
    const rect = canvases[canvasId].getBoundingClientRect();
    const pad = 28;
    const displayW = rect.width;
    const displayH = rect.height;
    const innerW = Math.max(1, displayW - pad * 2);
    const innerH = Math.max(1, displayH - pad * 2);
    const mouseX = ev.clientX - rect.left;
    const mouseY = ev.clientY - rect.top;

    // Line chart tooltip (time-series)
    if (info.datasets && Array.isArray(info.datasets) && info.datasets.length > 0) {
        const labels = info.labels || [];
        const firstDs = info.datasets[0] || {};
        const dsLen = (firstDs.data && firstDs.data.length) || 0;
        const pointCount = labels.length || dsLen || 0;
        if (pointCount === 0) { tooltipEl.style.display = 'none'; return; }
        const rel = (mouseX - pad) / innerW;
        const idx = Math.min(pointCount - 1, Math.max(0, Math.round(rel * (pointCount - 1))));
        const lines = [];
        for (const ds of info.datasets) {
            const v = ds && ds.data && ds.data[idx];
            if (v === null || v === undefined) continue;
            lines.push(`${ds.label}: ${Math.round(v * 100) / 100}`);
        }
        if (lines.length === 0) { tooltipEl.style.display = 'none'; return; }
        tooltipEl.textContent = lines.join(' \n');
        tooltipEl.style.left = ev.clientX + 'px';
        tooltipEl.style.top = (ev.clientY - 10) + 'px';
        tooltipEl.style.display = 'block';
        return;
    }

    // Scatter chart tooltip (growthAnalysisChart) — find nearest point by distance
    if (info.points && Array.isArray(info.points) && info.points.length > 0) {
        // Need to map logical plotting coords back to canvas coordinates
        const ctx = canvases[canvasId].getContext('2d');
        const dpr = (ctx.canvas.width / ctx.canvas.clientWidth) || (window.devicePixelRatio || 1);
        const logicalW = ctx.canvas.width / dpr;
        const logicalH = ctx.canvas.height / dpr;
        const padL = 36;
        const innerW_L = logicalW - padL*2;
        const innerH_L = logicalH - padL*2;
        // compute bounds from points
        let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
        for (const p of info.points) {
            minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
            minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
        }
        if (!isFinite(minX)) { tooltipEl.style.display = 'none'; return; }
        if (minX === maxX) maxX = minX + 1;
        if (minY === maxY) maxY = minY + 1;

        // convert mouse to logical coords
        const logicalMouseX = ((mouseX - padL) / (displayW - padL*2)) * innerW_L + 0; // approx
        const logicalMouseY = ((mouseY - padL) / (displayH - padL*2)) * innerH_L + 0; // approx
        // find nearest by projecting points to display coords
        let nearest = null; let minDist = Infinity;
        for (const p of info.points) {
            const rx = padL + ((p.x - minX) / (maxX - minX)) * innerW_L;
            const ry = padL + innerH_L - ((p.y - minY) / (maxY - minY)) * innerH_L;
            const dx = (mouseX - rx);
            const dy = (mouseY - ry);
            const dist = dx*dx + dy*dy;
            if (dist < minDist) { minDist = dist; nearest = { p, rx, ry }; }
        }
        if (!nearest) { tooltipEl.style.display = 'none'; return; }
        tooltipEl.textContent = `Light: ${Math.round(nearest.p.x)}, Δgrowth: ${Math.round(nearest.p.y * 100)/100}`;
        tooltipEl.style.left = (rect.left + nearest.rx + 8) + 'px';
        tooltipEl.style.top = (rect.top + nearest.ry - 10) + 'px';
        tooltipEl.style.display = 'block';
        return;
    }

    tooltipEl.style.display = 'none';
}

export function recordHistoricalData() {
    const stateObj = getState();
    if (!stateObj) return;
    const historicalData = ensureHistoricalData(stateObj);
    if (!historicalData) return;

    const day = stateObj.simulationDay;
    if (historicalData.days.length > 0 && historicalData.days[historicalData.days.length - 1] === day) return;

    historicalData.days.push(day);
    historicalData.temperature.push(stateObj.greenhouseTemperature);

    const activePlants = stateObj.plants.filter((p) => p.active);
    historicalData.water.push(activePlants.length ? activePlants.reduce((sum, p) => sum + p.water, 0) / activePlants.length : 0);

    // record CO2 and effective light
    historicalData.co2.push(stateObj.greenhouseCO2 || 0);
    historicalData.light.push(getEffectiveLight(stateObj) || 0);

    stateObj.plants.forEach((plant) => {
        if (!plant.active) return;
        if (!historicalData.health[plant.plantType]) historicalData.health[plant.plantType] = [];
        while (historicalData.health[plant.plantType].length < historicalData.days.length - 1) historicalData.health[plant.plantType].push(null);
        historicalData.health[plant.plantType].push(plant.health);

        if (!historicalData.growth[plant.plantType]) historicalData.growth[plant.plantType] = [];
        while (historicalData.growth[plant.plantType].length < historicalData.days.length - 1) historicalData.growth[plant.plantType].push(null);
        historicalData.growth[plant.plantType].push(plant.totalProgress);
    });

    const maxDays = 30;
    if (historicalData.days.length > maxDays) {
        historicalData.days = historicalData.days.slice(-maxDays);
        historicalData.temperature = historicalData.temperature.slice(-maxDays);
        historicalData.water = historicalData.water.slice(-maxDays);
        Object.keys(historicalData.health).forEach((plantType) => {
            historicalData.health[plantType] = historicalData.health[plantType].slice(-maxDays);
        });
        Object.keys(historicalData.growth).forEach((plantType) => {
            historicalData.growth[plantType] = historicalData.growth[plantType].slice(-maxDays);
        });
    }
}

export function destroyCharts() {
    // remove listeners
    Object.keys(canvasMeta || {}).forEach((id) => {
        const c = canvases[id];
        const m = canvasMeta[id];
        if (c && m && m.listeners) {
            try {
                c.removeEventListener('mousemove', m.listeners.move);
                c.removeEventListener('mouseleave', m.listeners.leave);
            } catch (e) { }
        }
    });
    if (tooltipEl && tooltipEl.parentElement) tooltipEl.remove();
    tooltipEl = null;
    canvases = {};
    canvasMeta = {};
    chartData = {};
}

