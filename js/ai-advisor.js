/**
 * ai-advisor.js — Արհեստական բանականության ագրոնոմ խորհրդատու
 * Provides simple, scientific recommendations in Armenian based on `state`.
 */

import { getPlantDef } from './plants.js';

let _state = null;
let _renderFn = null;
let _intervalId = null;

function summarizeState(state) {
  const active = state.plants.filter(p => p.active);
  const avgWater = active.length ? Math.round(active.reduce((s,p)=>s+p.water,0)/active.length) : null;
  const avgHealth = active.length ? Math.round(active.reduce((s,p)=>s+p.health,0)/active.length) : null;
  const temp = state.greenhouseTemperature;
  const day = state.simulationDay;

  const plantAlerts = [];
  for (const p of active) {
    const def = getPlantDef(p.plantType);
    if (!def) continue;
    // temperature
    if (temp < def.optimalTemperature.min - 2) {
      plantAlerts.push({ level: 'warning', text: `Օրվա ${day}: ${def.nameHy} (հողային հատված ${p.plotId}) — ջերմաստիճանը ցածր է (${temp}°C), առաջարկվում է բարձրացնել մինչև ${def.optimalTemperature.min}–${def.optimalTemperature.max}°C։` });
    } else if (temp > def.optimalTemperature.max + 2) {
      plantAlerts.push({ level: 'warning', text: `Օրվա ${day}: ${def.nameHy} (հողային հատված ${p.plotId}) — ջերմաստիճանը բարձր է (${temp}°C), առաջարկվում է ցածեցնել մինչև ${def.optimalTemperature.min}–${def.optimalTemperature.max}°C։` });
    }
    // water
    if (p.water < def.optimalWater.min) {
      plantAlerts.push({ level: p.water < def.optimalWater.min / 2 ? 'danger' : 'warning', text: `Օրվա ${day}: ${def.nameHy} (հողային հատված ${p.plotId}) — ջրի մակարդակը նվազագույնի է (${Math.round(p.water)}%)։ Ջրելու անհրաժեշտություն կա։` });
    } else if (p.water > def.optimalWater.max) {
      plantAlerts.push({ level: 'warning', text: `Օրվա ${day}: ${def.nameHy} (հողային հատված ${p.plotId}) — ջրի մակարդակը բարձր է (${Math.round(p.water)}%)։ Չմշակվող լոնդ ապահովելու համար հնարավոր է պետք լինի կոնտրոլլել ջրումը։` });
    }
  }

  const recommendations = [];
  if (active.length === 0) {
    recommendations.push({ level: 'info', text: `Այժմ տնկված բույսեր չկան։ Դա լավ պահ է փորձելու տարբեր մշակաբույսեր և դիտարկելու դրանց օպտիմալ պայմանները։` });
  } else {
    if (avgWater !== null) {
      if (avgWater < 40) recommendations.push({ level: 'warning', text: `Միջին ջուր՝ ${avgWater}%. Խորհուրդ՝ ջրել մարագրային հատվածները կամ թույլ տալ ավելի հաճախակի փոքր փչոցներ։` });
      else if (avgWater > 90) recommendations.push({ level: 'warning', text: `Միջին ջուր՝ ${avgWater}%. Խորհուրդ՝ նվազեցնել ջրման հաճախականությունը՝ քանակությունը վերահսկելու համար։` });
      else recommendations.push({ level: 'success', text: `Միջին ջուր՝ ${avgWater}% — լավ կայունություն՝ ջրի տեսանկյունից։` });
    }
    if (avgHealth !== null) {
      if (avgHealth < 50) recommendations.push({ level: 'warning', text: `Միջին առողջություն՝ ${avgHealth}%. Խորհուրդ՝ ուսումնասիրել վնասված բույսերը և հնարավոր լուծումներ կիրառել (պարարտում/աճի միջամտություններ)։` });
      else recommendations.push({ level: 'success', text: `Միջին առողջություն՝ ${avgHealth}% — ընդհանուր միրգավորման ցուցանիշները լավ են։` });
    }
    // temperature overall
    const defs = new Set(active.map(p => p.plantType));
    // if multiple plants, check common safe band
    let minReq = -Infinity, maxReq = Infinity;
    for (const t of defs) {
      const d = getPlantDef(t);
      if (!d) continue;
      minReq = Math.max(minReq, d.optimalTemperature.min);
      maxReq = Math.min(maxReq, d.optimalTemperature.max);
    }
    if (Number.isFinite(minReq) && Number.isFinite(maxReq)) {
      if (temp < minReq) recommendations.push({ level: 'warning', text: `Ընդհանուր առաջարկ՝ तापը ${temp}°C է, նպատակն է ${minReq}–${maxReq}°C միջակայք հավասարեցնել։` });
      else if (temp > maxReq) recommendations.push({ level: 'warning', text: `Ընդհանուր առաջարկ՝ तापը ${temp}°C է, նպատակն է ${minReq}–${maxReq}°C միջակայք իջեցնել։` });
      else recommendations.push({ level: 'success', text: `Ջերմաստիճանը (${temp}°C) համապատասխանում է ընտրված բույսերի ընդհանուր օպտիմալ միջակայքին։` });
    }
  }

  // Merge plantAlerts with recommendations, prioritize dangers
  const merged = [...plantAlerts.filter(a=>a.level==='danger'), ...recommendations, ...plantAlerts.filter(a=>a.level!=='danger')];
  return merged.slice(0, 6); // limit messages
}

export function initAdvisor(state, renderFn) {
  _state = state;
  _renderFn = typeof renderFn === 'function' ? renderFn : null;
  if (_renderFn) _renderFn([{ level: 'info', text: '🤖 AI Ագրոնոմը ակտիվ է — վերլուծում է վիճակը…' }]);
}

export function updateAdvisor(state) {
  _state = state || _state;
  if (!_renderFn || !_state) return null;
  const out = summarizeState(_state);
  try { _renderFn(out); } catch (e) { console.warn('AI Advisor render failed', e); }
  return out;
}

export function startAuto(intervalMs = 5000) {
  if (_intervalId) clearInterval(_intervalId);
  _intervalId = setInterval(() => updateAdvisor(_state), intervalMs);
}

export function stopAuto() { if (_intervalId) clearInterval(_intervalId); _intervalId = null; }

export default { initAdvisor, updateAdvisor, startAuto, stopAuto };
