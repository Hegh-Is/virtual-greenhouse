/**
 * main.js — ՀԱՎԵԼՎԱԾԻ ԳԼԽԱՎՈՐ ՄՈՒՏՔԻ ԿԵՏԸ
 * -------------------------------------------------------------
 * Այստեղ.
 *   - բեռնվում է localStorage-ը,
 *   - ստեղծվում է 3D ջերմոցը,
 *   - մշակվում են չմշակված սիմուլյացիոն օրերը (նաև բացակայության),
 *   - միացվում են event listener-ները,
 *   - սկսվում է ժամանակի վերահսկումը։
 *
 * Մոդուլների հոսքը.
 *   main → storage → environment → growth → challenges → ui → greenhouse → notifications
 */

import {
  loadState, saveState, resetState, toLocalDateString
} from './storage.js';

import {
  getRealTimeSimulationDay, msUntilMidnight, getDayNightState,
  waterPlant as applyWater, parseLocalDate
} from './environment.js';

import {
  createPlant, processSimulationDay, harvestPlant,
  removeDamagedPlant as removeDamagedPlantFromState
} from './growth.js';

import { getPlantDef, getStageDef } from './plants.js';

import {
  initNotifications, setNotificationState, notify, notifyKey, showToast, renderLog
} from './notifications.js';

import {
  initUI, setUIState, setGreenhouse, renderAll, renderStats,
  selectPlot, showPlantConditions, animateWatering, animateHarvest,
  animateCelebrate, animateStageChange, setNextDayBusy, getSelectedPlotId,
  renderAIAdvisor
} from './ui.js';

import { createGreenhouse } from './greenhouse.js';
import aiAdvisor from './ai-advisor.js';
// charts removed: charts.js is not used when charts are disabled
let chartsModule = null;
let chartsUpdateInterval = null;
// Expose a global bridge so inline onclick can trigger charts reliably
window.__showCharts = async () => {
  try {
    // If the app hasn't fully initialized yet, wait briefly and retry a few times.
    let attempts = 0;
    while ((!handlers || typeof handlers.showCharts !== 'function') && attempts < 6) {
      await new Promise((r) => setTimeout(r, 200));
      attempts += 1;
    }
    if (handlers && typeof handlers.showCharts === 'function') {
      await handlers.showCharts();
    } else {
      console.warn('Global __showCharts: handlers.showCharts unavailable after retries');
    }
  } catch (e) {
    console.warn('Global __showCharts failed:', e);
  }
};

/* ------------------------------------------------------------------ */
/*  ԳԼՈԲԱԼ ՎԻՃԱԿ                                                       */
/* ------------------------------------------------------------------ */

const MAX_CATCHUP_DAYS = 400; // պաշտպանություն շատ երկար բացակայությունից

let state = null;
let greenhouse = null;
let nextDayBusy = false;  // կրկնակի click-ի պաշտպանություն (կանոն 19)
let midnightTimer = null;

/* ------------------------------------------------------------------ */
/*  ՄԵԿՆԱՐԿ                                                            */
/* ------------------------------------------------------------------ */

const splash = document.getElementById('splash');
const app = document.getElementById('app');
const enterBtn = document.getElementById('enter-btn');

enterBtn.addEventListener('click', enterGreenhouse);

/** Splash screen → ջերմոց */
async function enterGreenhouse() {
  enterBtn.disabled = true;
  splash.classList.add('splash--hidden');
  app.hidden = false;

  setTimeout(() => { splash.hidden = true; }, 650);

  await start();
}

async function start() {
  // 1. Բեռնել պահպանված վիճակը
  const loaded = loadState();
  state = loaded.state;

  // 2. Միացնել հաղորդագրությունները
  initNotifications({
    messageArea: document.getElementById('message-area'),
    toastArea: document.getElementById('toast-area'),
    state,
    save
  });

  if (loaded.recovered) {
    notify('⚠️ Պահպանված տվյալները վնասված էին։ Սիմուլյացիան սկսվում է նորից։', 'warning');
  }
  if (loaded.fresh) {
    state.simulationStartDate = toLocalDateString();
    state.simulationDay = 1;
    state.lastProcessedDay = 0;
    notify('🌱 Բարի գալուստ։ Սիմուլյացիան սկսվեց՝ Օր 1։', 'success', { silent: true });
  }

  // 3. UI
  initUI(state, handlers);
  // initialize AI advisor UI hook
  try { aiAdvisor.initAdvisor(state, renderAIAdvisor); } catch (e) { console.warn('AI advisor init failed', e); }
  // charts disabled: skip chart initialization

  // 4. 3D ջերմոց
  greenhouse = await createGreenhouse({
    container: document.getElementById('greenhouse-view'),
    onPlotClick: (plotId) => {
      selectPlot(plotId);
      renderStats();
    }
  });
  setGreenhouse(greenhouse);
  // Ensure the renderer and camera get the correct size after the layout/splash transition.
  try {
    if (greenhouse && typeof greenhouse.resize === 'function') {
      greenhouse.resize();
      // Call again after a short delay to let CSS/layout settle (transitions/animations).
      setTimeout(() => {
        try { greenhouse.resize(); } catch (err) { console.warn('greenhouse.resize() failed:', err); }
      }, 250);
    }
  } catch (err) {
    console.warn('Error scheduling greenhouse resize:', err);
  }

  // Day/Night toggle button for Demo Mode: toggles day/night immediately
  const dayNightToggle = document.getElementById('daynight-toggle');
  if (dayNightToggle) {
    dayNightToggle.addEventListener('click', () => {
      // Only allow manual toggle when Demo Mode is enabled
      if (!state.demoMode) {
        showToast('Demo Mode-ը պետք է միացված լինի՝ օր/գիշեր փոխելու համար։', 'info');
        return;
      }
      const newPhase = state.dayNightState === 'night' ? 'day' : 'night';
      state.dayNightState = newPhase;
      if (greenhouse) greenhouse.setDayNight(newPhase);
      // reflect change in UI/stat labels
      renderStats();
      save();
    });
  }

  // start AI advisor auto updates (lightweight)
  try { aiAdvisor.startAuto(5000); aiAdvisor.updateAdvisor(state); } catch (e) { /* ignore */ }
  

  // 5. Չմշակված օրերի մշակում (refresh կամ բացակայություն)
  updateDayNight();
  catchUpDays();

  renderAll();
  // charts disabled
  renderLog();
  startClock();
}

// Dynamic loader for Chart.js
function loadChartJs() {
  return new Promise((resolve, reject) => {
    if (window.Chart) return resolve();
    const s = document.createElement('script');
    // No external Chart.js required — our charts module draws directly on canvas.
    resolve();
  });
}

// Global click handler for retry and modal close (ensures charts cleanup)
document.addEventListener('click', (e) => {
  const t = e.target;
  if (!(t instanceof Element)) return;
  if (t.id === 'charts-retry') {
    if (handlers && typeof handlers.showCharts === 'function') handlers.showCharts();
    return;
  }
  const close = t.getAttribute('data-close');
  if (close === 'modal-charts') {
      const modal = document.getElementById('modal-charts');
      if (modal) modal.hidden = true;
      // cleanup handled via app:modal-closed listener
  }
});

  // Listen for modal closed events from ui.closeModal and run cleanup
  window.addEventListener('app:modal-closed', (ev) => {
    const id = ev && ev.detail && ev.detail.id;
    if (!id) return;
    if (id === 'modal-charts') {
      // revert modal sizing classes and body styles
      const modal = document.getElementById('modal-charts');
      if (modal) {
        const card = modal.querySelector('.modal__card');
        if (card) {
          card.classList.remove('modal__card--huge');
          card.classList.add('modal__card--wide');
        }
        modal.querySelector('.modal__body')?.classList.remove('modal__body--charts');
      }
      if (chartsUpdateInterval) { clearInterval(chartsUpdateInterval); chartsUpdateInterval = null; }
      if (chartsModule && typeof chartsModule.destroyCharts === 'function') chartsModule.destroyCharts();
    }
  });

/* ------------------------------------------------------------------ */
/*  ՕՐԵՐԻ ՄՇԱԿՈՒՄ                                                      */
/* ------------------------------------------------------------------ */

/**
 * Մշակել բոլոր ավարտված, բայց դեռ չմշակված սիմուլյացիոն օրերը
 * (կանոն 15, 16, 54)։ Ընթացիկ օրը ՉԻ մշակվում, քանի դեռ չի ավարտվել։
 */
function catchUpDays() {
  if (state.demoMode) {
    // Demo Mode-ում օրերն անցնում են միայն կոճակով
    updateDayNight();
    return [];
  }

  let targetDay = getRealTimeSimulationDay(state.simulationStartDate);
  if (!Number.isFinite(targetDay) || targetDay < 1) targetDay = 1;

  // չափազանց երկար բացակայության դեպքում խուսափել սառեցումից
  if (targetDay - 1 - state.lastProcessedDay > MAX_CATCHUP_DAYS) {
    state.lastProcessedDay = targetDay - 1 - MAX_CATCHUP_DAYS;
  }

  const allEvents = [];
  let processedDays = 0;

  while (state.lastProcessedDay < targetDay - 1) {
    const day = state.lastProcessedDay + 1;
    allEvents.push(...processSimulationDay(state, day));
    state.simulationDay = day + 1;
    processedDays++;
  }

  if (state.simulationDay < targetDay) state.simulationDay = targetDay;

  if (processedDays > 0) {
    if (processedDays > 2) {
      notify(`⏱ Ձեր բացակայության ընթացքում մշակվել է ${processedDays} օր։`, 'info');
    }
    handleEvents(allEvents, { summarize: processedDays > 2 });
    try { aiAdvisor.updateAdvisor(state); } catch (e) { /* ignore */ }
    save();
  }
  updateDayNight();
  return allEvents;
}

/**
 * Demo Mode. «Հաջորդ օր» = ավարտել ընթացիկ օրը և սկսել հաջորդը (կանոն 57)։
 */
function nextDayDemo() {
  if (nextDayBusy) return;          // կրկնակի click-ի պաշտպանություն
  if (!state.demoMode) return;

  nextDayBusy = true;
  setNextDayBusy(true);

  const day = state.simulationDay;
  const events = processSimulationDay(state, day);
  state.simulationDay = day + 1;

  handleEvents(events, { summarize: false });
  try { aiAdvisor.updateAdvisor(state); } catch (e) { /* ignore */ }
  notify(`📅 Օր ${state.simulationDay} սկսվեց։`, 'info', { silent: true });
  save();
  renderAll();

  setTimeout(() => {
    nextDayBusy = false;
    setNextDayBusy(false);
  }, 450);
}

/* ------------------------------------------------------------------ */
/*  EVENT-ՆԵՐԻ ՄՇԱԿՈՒՄ → ՀԱՂՈՐԴԱԳՐՈՒԹՅՈՒՆՆԵՐ                          */
/* ------------------------------------------------------------------ */

function handleEvents(events, { summarize = false } = {}) {
  const seenWarnings = new Set();
  let lastDay = 0;
  for (const e of events) if (e.day > lastDay) lastDay = e.day;

  for (const event of events) {
    const plant = state.plants.find((p) => p.id === event.plantId);
    const def = plant ? getPlantDef(plant.plantType) : null;
    const name = def ? def.nameHy : 'Բույսը';

    switch (event.type) {
      case 'stageChanged': {
        const stageDef = plant ? getStageDef(plant.plantType, event.stage) : null;
        notify(
          `🌿 ${name}՝ նոր փուլ — ${stageDef ? stageDef.nameHy : 'փուլ ' + event.stage} (${event.stage}/4)`,
          'success',
          { day: event.day, silent: summarize }
        );
        if (plant && plant.plotId === getSelectedPlotId()) animateStageChange();
        break;
      }

      case 'plantMatured':
        notify(`🎉 ${name}՝ բույսը հասունացել է և պատրաստ է բերքահավաքի։`, 'success', { day: event.day });
        if (plant) animateCelebrate(plant.plotId);
        break;

      case 'plantDamaged':
        notify(`☠️ ${name}՝ բույսը չափազանց վնասվել է և այլևս չի աճում։`, 'danger', { day: event.day });
        break;

      case 'challengeCompleted':
        notify(`✓ Մարտահրավեր կատարված՝ ${event.textHy} (${name})`, 'success', { day: event.day });
        break;

      case 'warning': {
        // միևնույն օրվա կրկնվող warning-ները միայն մեկ անգամ
        const key = `${event.day}:${event.key}`;
        if (seenWarnings.has(key)) break;
        seenWarnings.add(key);
        if (summarize && event.day !== lastDay) break;
        notifyKey(event.key, event.level === 'danger' ? 'danger' : 'warning', {
          day: event.day,
          silent: summarize
        });
        break;
      }

      case 'dailyGrowth':
        if (summarize || !plant) break;
        notify(
          `🌱 ${name}՝ այս օրվա աճ՝ +${Math.round(event.growth * 100)}%`,
          event.growth > 0 ? 'info' : 'warning',
          { day: event.day, silent: true }
        );
        break;
    }
  }
}

/* ------------------------------------------------------------------ */
/*  ԺԱՄԱՆԱԿԻ ՎԵՐԱՀՍԿՈՒՄ                                               */
/* ------------------------------------------------------------------ */

/** Ցերեկ/գիշեր վիճակի թարմացում (կանոն 20) */
function updateDayNight() {
  const phase = getDayNightState();
  const changed = state.dayNightState !== phase;
  state.dayNightState = phase;
  if (greenhouse) greenhouse.setDayNight(phase);
  if (changed) {
    // if light is in auto mode, effective light may change
    save();
    notify(phase === 'night' ? '🌙 Ջերմոցում գիշեր է։' : '☀️ Ջերմոցում ցերեկ է։', 'info', { silent: true });
    try { aiAdvisor.updateAdvisor(state); } catch (e) { /* ignore */ }
  }
}

/** Ամեն րոպե՝ ժամացույց + ցերեկ/գիշեր; կեսգիշերին՝ օրվա մշակում */
function startClock() {
  setInterval(() => {
    updateDayNight();
    renderStats();
    // պաշտպանություն՝ եթե setTimeout-ը բաց է թողնվել (քնած սարք, tab sleep)
    if (!state.demoMode) {
      const target = getRealTimeSimulationDay(state.simulationStartDate);
      if (state.lastProcessedDay < target - 1) {
        catchUpDays();
        renderAll();
      }
    }
  }, 30000);

  scheduleMidnight();

  // էջը նորից տեսանելի դառնալիս ստուգել օրերը
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      updateDayNight();
      if (!state.demoMode) catchUpDays();
      renderAll();
    }
  });
}

/** Կեսգիշերին՝ նախ ավարտել նախորդ օրվա աճը, ապա ցուցադրել նոր օրը (կանոն 15) */
function scheduleMidnight() {
  clearTimeout(midnightTimer);
  midnightTimer = setTimeout(() => {
    if (!state.demoMode) {
      catchUpDays();
      renderAll();
    }
    updateDayNight();
    scheduleMidnight();
  }, msUntilMidnight() + 500);
}

/* ------------------------------------------------------------------ */
/*  ԳՈՐԾՈՂՈՒԹՅՈՒՆՆԵՐ (UI handler-ներ)                                  */
/* ------------------------------------------------------------------ */

const handlers = {
  /** Բույսի տնկում ազատ հողային հատվածում (կանոն 10) */
  plantSeed(plotId, plantType) {
    const plot = state.plots.find((p) => p.id === plotId);
    if (!plot) return;
    if (plot.occupied) {
      showToast('⚠️ Այս հողային հատվածը զբաղված է։', 'warning');
      return;
    }
    const def = getPlantDef(plantType);
    if (!def) return;

    const plant = createPlant(plantType, plotId, state.simulationDay);
    state.plants.push(plant);
    plot.occupied = true;
    plot.plantId = plant.id;

    notify(`🌱 ${def.nameHy} / ${def.nameEn} տնկվեց ${plotId} հողային հատվածում (Օր ${state.simulationDay})։`, 'success');
    showPlantConditions(plantType);

    save();
    selectPlot(plotId);
    renderAll();
  },

  /** Մեկ բույսի ջրում (կանոն 24) */
  waterPlant(plantId) {
    const plant = state.plants.find((p) => p.id === plantId && p.active);
    if (!plant) return;
    const added = applyWater(plant);
    animateWatering(plant.plotId);
    const def = getPlantDef(plant.plantType);
    notify(
      added > 0
        ? `💧 ${def.nameHy}՝ ջրվեց (+${Math.round(added)}%) → ${Math.round(plant.water)}%`
        : `💧 ${def.nameHy}՝ ջրի մակարդակն արդեն 100% է։`,
      'info',
      { silent: true }
    );
    save();
    renderAll();
  },

  /** Բոլոր ակտիվ բույսերի ջրում */
  waterAll() {
    const active = state.plants.filter((p) => p.active);
    if (active.length === 0) {
      showToast('Դեռ տնկված բույս չկա։', 'warning');
      return;
    }
    for (const plant of active) {
      applyWater(plant);
      animateWatering(plant.plotId);
    }
    notify(`💧 Բոլոր բույսերը ջրվեցին (${active.length})։`, 'info');
    save();
    renderAll();
  },

  /** Բերքահավաք (կանոն 45 / 47) */
  harvest(plantId) {
    const plant = state.plants.find((p) => p.id === plantId);
    if (!plant || !plant.readyToHarvest) return;
    const def = getPlantDef(plant.plantType);
    const plotId = plant.plotId;

    animateHarvest(plotId, def.emoji);

    if (harvestPlant(state, plantId)) {
      notify(`🌾 ${def.nameHy} բերքը հավաքվեց և տեղափոխվեց ամբար (${state.storage[plant.plantType]})։`, 'success');
      save();
      renderAll();
    }
  },

  removeDamagedPlant(plantId) {
    const plant = state.plants.find((p) => p.id === plantId);
    if (!plant || !plant.damaged) return;
    const def = getPlantDef(plant.plantType);
    if (!removeDamagedPlantFromState(state, plantId)) return;

    notify(`🗑 ${def.nameHy} վնասված բույսը հեռացվեց։ Հողային հատվածը ազատ է։`, 'info');
    save();
    renderAll();
  },

  /** Ջերմաստիճանի կառավարում (կանոն 26) */
  setTemperature(value) {
    const temp = Math.max(0, Math.min(45, Math.round(Number(value) || 0)));
    state.greenhouseTemperature = temp;
    save();
    renderStats();
    renderAll();
  },

  setCO2(value) {
    const v = Math.max(400, Math.min(1500, Math.round(Number(value) || 0)));
    state.greenhouseCO2 = v;
    save();
    renderStats();
    try { aiAdvisor.updateAdvisor(state); } catch (e) { /* ignore */ }
  },

  setLightIntensity(value) {
    const v = Math.max(0, Math.min(50000, Math.round(Number(value) || 0)));
    state.lightIntensity = v;
    // if manual mode is enabled, respect this value immediately
    if (state.lightManual) {
      save();
      renderStats();
      renderAll();
    } else {
      // store value but effective light depends on day/night
      save();
      renderStats();
    }
    try { aiAdvisor.updateAdvisor(state); } catch (e) { /* ignore */ }
  },

  toggleLightManual(enabled) {
    state.lightManual = Boolean(enabled);
    save();
    renderStats();
    renderAll();
    try { aiAdvisor.updateAdvisor(state); } catch (e) { /* ignore */ }
  },

  /** «Հաջորդ օր» (միայն Demo Mode-ում) */
  nextDay() {
    nextDayDemo();
  },

  /** Demo Mode-ի միացում/անջատում (կանոն 18) */
  toggleDemoMode(enabled) {
    state.demoMode = Boolean(enabled);

    if (!state.demoMode) {
      // Անջատելիս ընթացիկ սիմուլյացիոն օրը կապում ենք այսօրվա իրական ամսաթվին,
      // որպեսզի օրը հետ չցատկի։
      const today = new Date();
      const newStart = new Date(today.getFullYear(), today.getMonth(), today.getDate() - (state.simulationDay - 1));
      state.simulationStartDate = toLocalDateString(newStart);
      notify('⏱ Իրական ժամանակի ռեժիմ. մեկ սիմուլյացիոն օրը հավասար է մեկ օրացուցային օրվա։', 'info');
    } else {
      notify('⏭ Demo Mode միացված է. օրերն անցնում են «Հաջորդ օր» կոճակով։', 'info');
    }

    save();
    // charts disabled
    renderAll();
  },

  /** Սիմուլյացիայի վերականգնում (կանոն 66) */
  reset() {
    state = resetState();
    // charts disabled
    setNotificationState(state);
    setUIState(state);
    updateDayNight();
    notify('↻ Սիմուլյացիան վերականգնվեց։ Օր 1։', 'success');
    save();
    renderAll();
  }
  ,
  /** Open charts modal and lazy-load Chart.js */
  async showCharts() {
    
    const modal = document.getElementById('modal-charts');
    const body = document.getElementById('charts-body');
    if (!modal || !body) return;
    // Ensure modal is attached to document.body so fixed positioning and z-index work reliably
    try {
      if (modal.parentElement !== document.body) document.body.appendChild(modal);
    } catch (e) { console.warn('Could not move modal to body:', e); }
    modal.style.zIndex = 9999;
    modal.hidden = false;
    body.innerHTML = '<div style="padding:1rem">Բեռնում...</div>';

    try {
      if (!chartsModule) {
        await loadChartJs();
        chartsModule = await import('./charts.js');
      }
      if (chartsModule && typeof chartsModule.setChartsState === 'function') {
        chartsModule.setChartsState(state);
        modal.querySelector('.modal__card').classList.remove('modal__card--wide');
        modal.querySelector('.modal__card').classList.add('modal__card--huge');
        body.classList.add('modal__body--charts');
        body.innerHTML = `
            <div class="charts-toolbar">
            <div><strong>Միկրոկլիմայի վերլուծություն</strong></div>
            <div class="chart-download">
              <button class="btn" data-download-target="temperatureChart">Download Temp</button>
              <button class="btn" data-download-target="waterChart">Download Water</button>
              <button class="btn" data-download-target="co2Chart">Download CO₂</button>
              <button class="btn" data-download-target="lightChart">Download Light</button>
              <button class="btn" data-download-target="growthAnalysisChart">Download Growth Analysis</button>
              <button class="btn" data-download-target="healthChart">Download Health</button>
              <button class="btn" data-download-target="growthChart">Download Growth</button>
            </div>
          </div>
          <div class="charts-grid">
            <div style="height:36vh;"><canvas id="temperatureChart" class="chart-canvas"></canvas></div>
            <div style="height:36vh;"><canvas id="waterChart" class="chart-canvas"></canvas></div>
            <div style="height:36vh;"><canvas id="co2Chart" class="chart-canvas"></canvas></div>
            <div style="height:36vh;"><canvas id="lightChart" class="chart-canvas"></canvas></div>
            <div style="height:36vh;"><canvas id="growthAnalysisChart" class="chart-canvas"></canvas></div>
            <div style="height:36vh;"><canvas id="healthChart" class="chart-canvas"></canvas></div>
            <div style="height:36vh;"><canvas id="growthChart" class="chart-canvas"></canvas></div>
          </div>`;
        chartsModule.initializeCharts();
      }

      if (chartsModule && typeof chartsModule.recordHistoricalData === 'function') chartsModule.recordHistoricalData();

      if (chartsUpdateInterval) clearInterval(chartsUpdateInterval);
      chartsUpdateInterval = setInterval(() => {
        if (chartsModule && typeof chartsModule.updateCharts === 'function') chartsModule.updateCharts();
      }, 2000);
      // fullscreen toggle
      const fsToggle = document.getElementById('charts-fullscreen-toggle');
      if (fsToggle) {
        fsToggle.onclick = () => {
          const modal = document.getElementById('modal-charts');
          if (!modal) return;
          const card = modal.querySelector('.modal__card');
          if (!card) return;
          card.classList.toggle('modal__card--fullscreen');
          fsToggle.setAttribute('aria-pressed', card.classList.contains('modal__card--fullscreen') ? 'true' : 'false');
          if (chartsModule && typeof chartsModule.resizeAllCanvases === 'function') chartsModule.resizeAllCanvases();
        };
      }

      // add a download-all button next to fullscreen toggle
      if (fsToggle && fsToggle.parentElement) {
        const dlBtn = document.createElement('button');
        dlBtn.className = 'btn btn--ghost';
        dlBtn.type = 'button';
        dlBtn.title = 'Download all charts';
        dlBtn.textContent = '⬇️';
        dlBtn.style.marginLeft = '6px';
        dlBtn.addEventListener('click', () => {
          if (chartsModule && typeof chartsModule.downloadAll === 'function') chartsModule.downloadAll();
        });
        // insert before the close button if present
        const closeBtn = fsToggle.parentElement.querySelector('[data-close="modal-charts"]');
        if (closeBtn) fsToggle.parentElement.insertBefore(dlBtn, closeBtn);
        else fsToggle.parentElement.appendChild(dlBtn);
      }

      // download buttons
      document.querySelectorAll('button[data-download-target]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const id = btn.getAttribute('data-download-target');
          const canvas = document.getElementById(id);
          if (!canvas || !canvas.toDataURL) return;
          const url = canvas.toDataURL('image/png');
          const a = document.createElement('a');
          a.href = url;
          a.download = id + '.png';
          document.body.appendChild(a);
          a.click();
          a.remove();
        });
      });
    } catch (err) {
      console.warn('Charts failed to load:', err);
      body.innerHTML = `<div style="padding:1rem">Չհաջողվեց բեռնել Charts գրադարանները։<div style="margin-top:0.5rem"><button id="charts-retry" class="btn">Փորձել կրկին</button></div></div>`;
    }
  }
};

/* ------------------------------------------------------------------ */
/*  ՊԱՀՊԱՆՈՒՄ                                                          */
/* ------------------------------------------------------------------ */

function save() {
  saveState(state);
}

// Ապահովել պահպանումը էջը փակելիս
window.addEventListener('beforeunload', () => {
  if (state) saveState(state);
});

// Չբռնված սխալի դեպքում հավելվածը չպետք է լուռ կանգնի
window.addEventListener('error', (e) => {
  console.error('Չմշակված սխալ:', e.error || e.message);
});

// Թողարկվող parseLocalDate-ը օգտագործվում է debug-ի համար
export { parseLocalDate };
