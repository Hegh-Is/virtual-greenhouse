/**
 * ui.js — ԻՆՏԵՐՖԵՅՍ
 * -------------------------------------------------------------
 * Պատասխանատու է DOM-ի թարմացման համար. վիճակագրություն, բույսերի ցուցակ,
 * ընտրված բույսի վահանակ, progress bar-եր, modal-ներ, անիմացիաներ։
 *
 * ԿԱՐԵՎՈՐ. այստեղ չկա աճի հաշվարկ (կանոն 87)։ UI-ը միայն կարդում է
 * state-ը և կանչում main.js-ի տրամադրած handler-ները։
 */

import { PLANTS, PLANT_ORDER, getPlantDef, getStageDef } from './plants.js';
import { evaluateConditions, CONDITION, formatClock } from './environment.js';
import { computeStageProgress, MAX_STAGE } from './growth.js';
import { getChallengeList, getChallengeProgress } from './challenges.js';
import { showTimedInfo, showToast } from './notifications.js';

/** DOM հղումներ */
const el = {};

let state = null;
let handlers = {};
let greenhouse = null;

// Modal focus-trap state
let _currentModalId = null;
let _previousActiveElement = null;
let _modalKeyHandler = null;

let selectedPlotId = null;
let pickerPlotId = null;
let confirmCallback = null;

/* ------------------------------------------------------------------ */
/*  ՄԻԱՑՈՒՄ                                                            */
/* ------------------------------------------------------------------ */

export function initUI(appState, appHandlers) {
  state = appState;
  handlers = appHandlers;

  const $ = (id) => document.getElementById(id);
  Object.assign(el, {
    statDay: $('stat-day'),
    statTemp: $('stat-temp'),
    statWater: $('stat-water'),
    statPhaseLabel: $('stat-phase-label'),
    statClock: $('stat-clock'),

    statCo2: $('stat-co2'),
    statLight: $('stat-light'),

    tempSlider: $('temp-slider'),
    tempOutput: $('temp-output'),
    tempMinus: $('temp-minus'),
    tempPlus: $('temp-plus'),
    co2Output: $('co2-output'),
    co2Minus: $('co2-minus'),
    co2Plus: $('co2-plus'),
    co2Slider: $('co2-slider'),
    lightOutput: $('light-output'),
    lightMinus: $('light-minus'),
    lightPlus: $('light-plus'),
    lightSlider: $('light-slider'),
    lightManual: $('light-manual'),

    btnWaterAll: $('btn-water-all'),
    btnNextDay: $('btn-next-day'),
    btnChallenges: $('btn-challenges'),
    btnStorage: $('btn-storage'),
    btnReset: $('btn-reset'),
    btnCharts: $('btn-charts'),
    demoToggle: $('demo-toggle'),

    plantList: $('plant-list'),
    plantInfo: $('plant-info'),
    selectedPanel: $('selected-panel'),
    selectedContent: $('selected-content'),

    hint: $('greenhouse-hint'),
    dropsLayer: $('drops-layer'),
    flyLayer: $('fly-layer'),

    pickerBody: $('picker-body'),
    challengesBody: $('challenges-body'),
    storageBody: $('storage-body'),
    confirmOk: $('confirm-ok'),
    confirmText: $('confirm-text')
  });

  bindEvents();
  renderPlantList();
  initAIAdvisorUI();
}

/* ------------------------------------------------------------------ */
/*  AI ADVISOR UI                                                       */
/* ------------------------------------------------------------------ */
let _aiEl = null;
export function initAIAdvisorUI() {
  if (document.getElementById('ai-advisor')) return;
  const node = document.createElement('aside');
  node.id = 'ai-advisor';
  node.className = 'ai-advisor';
  node.setAttribute('aria-live', 'polite');
  node.innerHTML = `
    <div class="ai-advisor__head">🤖 AI Ագրոնոմ <button class="btn btn--ghost btn--round ai-advisor__collapse" aria-label="collapse">—</button></div>
    <div class="ai-advisor__body"><div class="ai-advisor__item">AI-ն պատրաստ է՝ վերլուծում է տվյալները…</div></div>`;
  document.body.appendChild(node);
  _aiEl = node;
  const collapse = node.querySelector('.ai-advisor__collapse');
  collapse.addEventListener('click', () => node.classList.toggle('ai-advisor--collapsed'));
}

export function renderAIAdvisor(messages = []) {
  if (!_aiEl) initAIAdvisorUI();
  const body = _aiEl.querySelector('.ai-advisor__body');
  if (!body) return;
  if (!messages || messages.length === 0) {
    body.innerHTML = '<div class="ai-advisor__item">Ոչ մի խորհուրդ չի կան՝ իրավիճակը նորմալ է։</div>';
    return;
  }
  body.innerHTML = messages.map(m => {
    const cls = m.level === 'danger' ? 'ai-advisor__item--danger' : m.level === 'warning' ? 'ai-advisor__item--warn' : 'ai-advisor__item--info';
    return `<div class="ai-advisor__item ${cls}">${m.text}</div>`;
  }).join('');
}

/** Reset-ից հետո նոր state-ի միացում */
export function setUIState(newState) {
  state = newState;
  selectedPlotId = null;
  renderAll();
}

export function setGreenhouse(gh) {
  greenhouse = gh;
}

export function getSelectedPlotId() {
  return selectedPlotId;
}

/* ------------------------------------------------------------------ */
/*  EVENT-ՆԵՐ                                                          */
/* ------------------------------------------------------------------ */

function bindEvents() {
  // Ջերմաստիճան (կանոն 26)
  el.tempSlider.addEventListener('input', () => {
    handlers.setTemperature(Number(el.tempSlider.value));
  });
  el.tempMinus.addEventListener('click', () => {
    handlers.setTemperature(Number(el.tempSlider.value) - 1);
  });
  el.tempPlus.addEventListener('click', () => {
    handlers.setTemperature(Number(el.tempSlider.value) + 1);
  });

  // CO2 controls
  if (el.co2Slider) el.co2Slider.addEventListener('input', () => handlers.setCO2(Number(el.co2Slider.value)));
  if (el.co2Minus) el.co2Minus.addEventListener('click', () => handlers.setCO2(Number(el.co2Slider.value) - 10));
  if (el.co2Plus) el.co2Plus.addEventListener('click', () => handlers.setCO2(Number(el.co2Slider.value) + 10));

  // Light controls
  if (el.lightSlider) el.lightSlider.addEventListener('input', () => handlers.setLightIntensity(Number(el.lightSlider.value)));
  if (el.lightMinus) el.lightMinus.addEventListener('click', () => handlers.setLightIntensity(Number(el.lightSlider.value) - 100));
  if (el.lightPlus) el.lightPlus.addEventListener('click', () => handlers.setLightIntensity(Number(el.lightSlider.value) + 100));
  if (el.lightManual) el.lightManual.addEventListener('change', () => handlers.toggleLightManual(Boolean(el.lightManual.checked)));

  el.btnWaterAll.addEventListener('click', () => handlers.waterAll());
  el.btnNextDay.addEventListener('click', () => handlers.nextDay());
  el.btnChallenges.addEventListener('click', openChallenges);
  el.btnStorage.addEventListener('click', openStorage);

  if (el.btnCharts) el.btnCharts.addEventListener('click', () => {
    if (handlers && typeof handlers.showCharts === 'function') handlers.showCharts();
  });

  el.demoToggle.addEventListener('change', () => handlers.toggleDemoMode(el.demoToggle.checked));

  el.btnReset.addEventListener('click', () => {
    openConfirm(() => handlers.reset());
  });

  el.confirmOk.addEventListener('click', () => {
    closeModal('modal-confirm');
    if (confirmCallback) confirmCallback();
    confirmCallback = null;
  });

  // modal-ների փակում
  document.querySelectorAll('[data-close]').forEach((node) => {
    node.addEventListener('click', () => closeModal(node.dataset.close));
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      document.querySelectorAll('.modal:not([hidden])').forEach((m) => closeModal(m.id));
    }
  });
}

/* ------------------------------------------------------------------ */
/*  ԸՆԴՀԱՆՈՒՐ ԹԱՐՄԱՑՈՒՄ                                               */
/* ------------------------------------------------------------------ */

export function renderAll() {
  renderStats();
  renderPlantList();
  renderSelectedPanel();
  if (greenhouse) {
    greenhouse.sync(state);
    greenhouse.setSelectedPlot(selectedPlotId);
  }
  updateHint();
}

export function renderStats() {
  el.statDay.textContent = String(state.simulationDay);
  el.statTemp.textContent = `${state.greenhouseTemperature}°C`;
  if (el.statCo2) el.statCo2.textContent = `${state.greenhouseCO2} ppm`;
  if (el.statLight) el.statLight.textContent = `${state.lightIntensity} lx`;

  const active = state.plants.filter((p) => p.active);
  el.statWater.textContent = active.length
    ? `${Math.round(active.reduce((s, p) => s + p.water, 0) / active.length)}%`
    : '—';

  const night = state.dayNightState === 'night';
  el.statPhaseLabel.textContent = night ? '🌙 Գիշեր' : '☀️ Ցերեկ';
  el.statClock.textContent = formatClock();

  el.tempSlider.value = String(state.greenhouseTemperature);
  el.tempOutput.textContent = `${state.greenhouseTemperature}°C`;
  if (el.co2Slider) el.co2Slider.value = String(state.greenhouseCO2);
  if (el.co2Output) el.co2Output.textContent = `${state.greenhouseCO2} ppm`;
  if (el.lightSlider) el.lightSlider.value = String(state.lightIntensity);
  if (el.lightOutput) el.lightOutput.textContent = `${state.lightIntensity} lx`;
  if (el.lightManual) el.lightManual.checked = Boolean(state.lightManual);

  el.demoToggle.checked = Boolean(state.demoMode);
  el.btnNextDay.hidden = !state.demoMode;

  el.btnWaterAll.disabled = active.length === 0;
  document.body.classList.toggle('is-night', night);
}

/* ------------------------------------------------------------------ */
/*  ԲՈՒՅՍԵՐԻ ՑՈՒՑԱԿ                                                    */
/* ------------------------------------------------------------------ */

function renderPlantList() {
  el.plantList.innerHTML = '';
  for (const type of PLANT_ORDER) {
    const def = PLANTS[type];
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'plant-card';
    card.innerHTML =
      `<span class="plant-card__emoji" aria-hidden="true">${def.emoji}</span>` +
      `<span class="plant-card__names">` +
      `<span class="plant-card__hy">${def.nameHy}</span>` +
      `<span class="plant-card__en">${def.nameEn}</span>` +
      `</span>`;
    card.addEventListener('click', () => {
      showPlantConditions(type);
      const freePlot = state.plots.find((p) => !p.occupied);
      if (!freePlot) {
        showToast('⚠️ Ազատ հողային հատված չկա։ Նախ հավաքեք հասունացած բերքը։', 'warning');
        return;
      }
      openPicker(freePlot.id, type);
    });
    el.plantList.appendChild(card);
  }
}

/**
 * Ընտրված բույսի օպտիմալ պայմանների տեղեկատվություն (կանոն 23)։
 * Անհետանում է 15 վայրկյանից։
 */
export function showPlantConditions(type) {
  const def = getPlantDef(type);
  if (!def) return;
  showTimedInfo(
    el.plantInfo,
    `<div class="info-box__title">${def.emoji} ${def.nameHy} / ${def.nameEn}</div>` +
    `<div class="info-box__row"><span>🌡 Օպտիմալ ջերմաստիճան</span><strong>${def.optimalTemperature.min}–${def.optimalTemperature.max}°C</strong></div>` +
    `<div class="info-box__row"><span>💧 Օպտիմալ ջուր</span><strong>${def.optimalWater.min}–${def.optimalWater.max}%</strong></div>` +
    `<div class="info-box__row"><span>💦 Օրական սպառում</span><strong>${def.dailyWaterConsumption}%</strong></div>`
  );
}

/* ------------------------------------------------------------------ */
/*  ԸՆՏՐՎԱԾ ԲՈՒՅՍԻ ՎԱՀԱՆԱԿ (կանոն 49)                                  */
/* ------------------------------------------------------------------ */

/** Plot-ի ընտրություն 3D տեսարանից կամ fallback-ից */
export function selectPlot(plotId) {
  const plot = state.plots.find((p) => p.id === plotId);
  if (!plot) return;

  selectedPlotId = plotId;
  if (greenhouse) greenhouse.setSelectedPlot(plotId);

  if (!plot.occupied) {
    openPicker(plotId, null);
    renderSelectedPanel();
    return;
  }
  renderSelectedPanel();
}

export function renderSelectedPanel() {
  const plant = getSelectedPlant();
  if (!plant) {
    el.selectedPanel.hidden = true;
    el.selectedContent.innerHTML = '';
    return;
  }

  const def = getPlantDef(plant.plantType);
  const stageDef = getStageDef(plant.plantType, plant.stage);
  const conditions = evaluateConditions(state.greenhouseTemperature, plant.water, plant.plantType);
  const challenge = getChallengeProgress(plant);
  const stagePercent = Math.round(computeStageProgress(plant));
  const plantAge = Math.max(0, state.simulationDay - plant.plantingSimulationDay + 1);

  el.selectedPanel.hidden = false;
  el.selectedContent.innerHTML = `
    <div class="selected__head">
      <span class="selected__emoji" id="selected-emoji" aria-hidden="true">${plant.damaged ? '🥀' : stageDef.emoji}</span>
      <div>
        <div class="selected__name">${def.emoji} ${def.nameHy} / ${def.nameEn}</div>
        <div class="selected__stage">Փուլ ${plant.stage} / ${MAX_STAGE} · ${stageDef.nameHy}</div>
        <div class="selected__stage">Հողային հատված ${plant.plotId} · Բույսի օր ${plantAge}</div>
      </div>
    </div>

    <div class="badges">
      ${conditionBadge('🌡 Ջերմաստիճան', conditions.temperature)}
      ${conditionBadge('💧 Ջուր', conditions.water)}
      ${plant.damaged ? '<span class="badge badge--dangerous">☠️ Վնասված</span>' : ''}
      ${plant.readyToHarvest ? '<span class="badge badge--optimal">🎉 Պատրաստ է</span>' : ''}
    </div>

    ${meter('🌱 Ընդհանուր աճ', Math.round(plant.totalProgress), 'growth')}
    ${meter(`📈 Փուլի առաջընթաց (${plant.stage}/${MAX_STAGE})`, stagePercent, 'stage')}
    ${meter('❤️ Առողջություն', Math.round(plant.health), plant.health < 40 ? 'health is-low' : 'health')}
    ${meter('💧 Ջուր', Math.round(plant.water), 'water')}
    ${meter('🎯 Մարտահրավերներ', challenge.percent, 'challenge')}

    <p class="selected__stage">
      🌡 ${state.greenhouseTemperature}°C (օպտիմալ՝ ${def.optimalTemperature.min}–${def.optimalTemperature.max}°C) ·
      💧 ${Math.round(plant.water)}% (օպտիմալ՝ ${def.optimalWater.min}–${def.optimalWater.max}%)
      ${plant.lastDayGrowth !== null ? `<br>🌱 Վերջին օրվա աճ՝ +${Math.round(plant.lastDayGrowth * 100)}%` : ''}
    </p>

    <div class="selected__actions">
      <button class="btn" type="button" id="btn-water-one">💧 Ջրել</button>
      <button class="btn btn--primary" type="button" id="btn-harvest" ${plant.readyToHarvest ? '' : 'disabled'}>
        🌾 Հավաքել բերքը
      </button>
      ${plant.damaged ? '<button class="btn btn--danger" type="button" id="btn-remove-damaged">🗑 Հեռացնել վնասված բույսը</button>' : ''}
      <button class="btn btn--ghost" type="button" id="btn-plant-challenges">🎯 Մարտահրավերներ</button>
    </div>
  `;

  document.getElementById('btn-water-one').addEventListener('click', () => handlers.waterPlant(plant.id));
  document.getElementById('btn-harvest').addEventListener('click', () => handlers.harvest(plant.id));
  if (plant.damaged) {
    document.getElementById('btn-remove-damaged').addEventListener('click', () => handlers.removeDamagedPlant(plant.id));
  }
  document.getElementById('btn-plant-challenges').addEventListener('click', () => openChallenges(plant.id));
}

function getSelectedPlant() {
  if (selectedPlotId === null) return null;
  return state.plants.find((p) => p.active && p.plotId === selectedPlotId) || null;
}

function conditionBadge(label, condition) {
  const map = {
    [CONDITION.OPTIMAL]: ['optimal', 'օպտիմալ'],
    [CONDITION.NON_OPTIMAL]: ['nonoptimal', 'ոչ օպտիմալ'],
    [CONDITION.DANGEROUS]: ['dangerous', 'վտանգավոր']
  };
  const [cls, text] = map[condition] || map[CONDITION.NON_OPTIMAL];
  return `<span class="badge badge--${cls}">${label}՝ ${text}</span>`;
}

function meter(label, percent, variant) {
  const value = Math.max(0, Math.min(100, percent));
  return `
    <div class="meter">
      <div class="meter__head"><span>${label}</span><strong>${value}%</strong></div>
      <div class="meter__track">
        <div class="meter__fill meter__fill--${variant}" style="width:${value}%"></div>
      </div>
    </div>`;
}

function updateHint() {
  const free = state.plots.filter((p) => !p.occupied).length;
  el.hint.textContent = free > 0
    ? `Սեղմեք ազատ հողային հատվածին՝ բույս տնկելու համար (ազատ՝ ${free})`
    : 'Բոլոր հատվածները զբաղված են — հավաքեք հասունացած բերքը';
}

/* ------------------------------------------------------------------ */
/*  MODAL-ՆԵՐ                                                          */
/* ------------------------------------------------------------------ */

export function openModal(id) {
  const modal = document.getElementById(id);
  if (!modal) return;
  // save active element to restore focus later
  _previousActiveElement = document.activeElement;
  modal.hidden = false;
  _currentModalId = id;

  // focus first focusable element inside modal
  const focusable = modal.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])');
  const first = focusable.length ? focusable[0] : modal.querySelector('.modal__card');
  try { first && first.focus && first.focus(); } catch (e) { /* ignore */ }

  // key handler to trap focus and close on Escape
  _modalKeyHandler = function (e) {
    if (e.key === 'Escape') {
      closeModal(id);
      return;
    }
    if (e.key === 'Tab') {
      const nodes = Array.from(focusable).filter((n) => !n.hasAttribute('disabled') && n.offsetParent !== null);
      if (nodes.length === 0) { e.preventDefault(); return; }
      const firstNode = nodes[0];
      const lastNode = nodes[nodes.length - 1];
      if (e.shiftKey) {
        if (document.activeElement === firstNode) {
          e.preventDefault(); lastNode.focus();
        }
      } else {
        if (document.activeElement === lastNode) {
          e.preventDefault(); firstNode.focus();
        }
      }
    }
  };
  document.addEventListener('keydown', _modalKeyHandler);
}

export function closeModal(id) {
  const modal = document.getElementById(id);
  if (modal) {
    modal.hidden = true;
    // dispatch an app-level event so other modules (main.js) can cleanup
    try {
      window.dispatchEvent(new CustomEvent('app:modal-closed', { detail: { id } }));
    } catch (e) {
      // ignore
    }
    // remove focus trap handler and restore focus
    if (_modalKeyHandler) {
      document.removeEventListener('keydown', _modalKeyHandler);
      _modalKeyHandler = null;
    }
    if (_previousActiveElement && typeof _previousActiveElement.focus === 'function') {
      try { _previousActiveElement.focus(); } catch (err) { /* ignore */ }
    }
    _currentModalId = null;
    _previousActiveElement = null;
  }
}

/** Բույսի ընտրություն տվյալ հողային հատվածի համար */
export function openPicker(plotId, preselectType) {
  const plot = state.plots.find((p) => p.id === plotId);
  if (!plot || plot.occupied) {
    showToast('⚠️ Այս հողային հատվածը զբաղված է։', 'warning');
    return;
  }
  pickerPlotId = plotId;

  el.pickerBody.innerHTML =
    `<p>Հողային հատված <strong>${plotId}</strong>. ընտրեք, թե որ բույսը տնկել։</p>
     <div class="plant-list" id="picker-list"></div>`;

  const list = document.getElementById('picker-list');
  for (const type of PLANT_ORDER) {
    const def = PLANTS[type];
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'plant-card' + (type === preselectType ? ' plant-card--active' : '');
    card.innerHTML =
      `<span class="plant-card__emoji" aria-hidden="true">${def.emoji}</span>` +
      `<span class="plant-card__names">` +
      `<span class="plant-card__hy">${def.nameHy}</span>` +
      `<span class="plant-card__en">${def.nameEn}</span>` +
      `<span class="plant-card__en">🌡 ${def.optimalTemperature.min}–${def.optimalTemperature.max}°C · 💧 ${def.optimalWater.min}–${def.optimalWater.max}%</span>` +
      `</span>`;
    card.addEventListener('click', () => {
      closeModal('modal-picker');
      handlers.plantSeed(pickerPlotId, type);
    });
    list.appendChild(card);
  }

  openModal('modal-picker');
}

/** Մարտահրավերների modal (կանոն 40) */
export function openChallenges(plantId) {
  const plants = state.plants.filter((p) => p.active);
  const target = plantId ? plants.filter((p) => p.id === plantId) : plants;

  if (target.length === 0) {
    el.challengesBody.innerHTML = '<p>Դեռ տնկված բույս չկա։ Տնկեք բույս՝ մարտահրավերները տեսնելու համար։</p>';
    openModal('modal-challenges');
    return;
  }

  el.challengesBody.innerHTML = target.map((plant) => {
    const def = getPlantDef(plant.plantType);
    const progress = getChallengeProgress(plant);
    const items = getChallengeList(plant).map((c) => `
      <li class="challenge-item ${c.completed ? 'challenge-item--done' : ''}">
        <span class="challenge-item__mark" aria-hidden="true">${c.completed ? '✓' : '□'}</span>
        <span>${c.textHy}<br><span class="plant-card__en">${c.textEn}</span></span>
      </li>`).join('');

    return `
      <section class="challenge-group">
        <div class="challenge-group__head">
          <span style="font-size:1.6rem" aria-hidden="true">${def.emoji}</span>
          <div>
            <strong>${def.nameHy} / ${def.nameEn}</strong>
            <div class="plant-card__en">Հողային հատված ${plant.plotId}</div>
          </div>
        </div>
        <ul class="challenge-list">${items}</ul>
        ${meter('Առաջընթաց', progress.percent, 'challenge')}
      </section>`;
  }).join('');

  openModal('modal-challenges');
}

/** Ամբար (կանոն 46) */
export function openStorage() {
  const cells = PLANT_ORDER.map((type) => {
    const def = PLANTS[type];
    const count = state.storage[type] || 0;
    return `
      <div class="storage-cell">
        <span class="storage-cell__emoji" aria-hidden="true">${def.emoji}</span>
        <span>
          <strong>${def.nameHy}</strong><br>
          <span class="plant-card__en">${def.nameEn}</span>
        </span>
        <span class="storage-cell__count">${count}</span>
      </div>`;
  }).join('');

  const total = PLANT_ORDER.reduce((sum, t) => sum + (state.storage[t] || 0), 0);
  el.storageBody.innerHTML =
    `<div class="storage-grid">${cells}</div>
     <p style="margin-top:1rem"><strong>Ընդհանուր բերք՝ ${total}</strong></p>`;
  openModal('modal-storage');
}

/** Հաստատման modal */
export function openConfirm(callback) {
  confirmCallback = callback;
  openModal('modal-confirm');
}

/* ------------------------------------------------------------------ */
/*  ԱՆԻՄԱՑԻԱՆԵՐ (կանոն 62)                                             */
/* ------------------------------------------------------------------ */

/** Ջրման կաթիլներ */
export function animateWatering(plotId) {
  const pos = greenhouse && plotId ? greenhouse.getPlotScreenPosition(plotId) : null;
  const layer = el.dropsLayer;
  const rect = layer.getBoundingClientRect();

  for (let i = 0; i < 7; i++) {
    const drop = document.createElement('span');
    drop.className = 'drop';
    drop.textContent = '💧';
    const baseX = pos ? pos.x - rect.left : rect.width / 2;
    drop.style.left = `${baseX + (Math.random() * 70 - 35)}px`;
    drop.style.top = `${(pos ? pos.y - rect.top : rect.height / 3) - 60 - Math.random() * 40}px`;
    drop.style.animationDelay = `${i * 70}ms`;
    layer.appendChild(drop);
    setTimeout(() => drop.remove(), 1500 + i * 70);
  }
}

/** Հասունացման փոքր տոնակատարություն */
export function animateCelebrate(plotId) {
  const pos = greenhouse ? greenhouse.getPlotScreenPosition(plotId) : null;
  if (!pos) return;
  const rect = el.dropsLayer.getBoundingClientRect();
  for (const emoji of ['🎉', '✨', '🌟']) {
    const node = document.createElement('span');
    node.className = 'celebrate';
    node.textContent = emoji;
    node.style.left = `${pos.x - rect.left + (Math.random() * 60 - 30)}px`;
    node.style.top = `${pos.y - rect.top - 20}px`;
    el.dropsLayer.appendChild(node);
    setTimeout(() => node.remove(), 1500);
  }
}

/** Բերքահավաք. բույս → ամբարի կոճակ (կանոն 47) */
export function animateHarvest(plotId, emoji) {
  const from = greenhouse ? greenhouse.getPlotScreenPosition(plotId) : null;
  const target = el.btnStorage.getBoundingClientRect();
  if (!from) return;

  const node = document.createElement('span');
  node.className = 'fly-item';
  node.textContent = emoji;
  node.style.left = `${from.x}px`;
  node.style.top = `${from.y}px`;
  el.flyLayer.appendChild(node);

  requestAnimationFrame(() => {
    const dx = target.left + target.width / 2 - from.x;
    const dy = target.top + target.height / 2 - from.y;
    node.style.transform = `translate(${dx}px, ${dy}px) scale(.4)`;
    node.style.opacity = '0.2';
  });
  setTimeout(() => node.remove(), 1000);
}

/** Աճի փուլի փոփոխության թեթև անիմացիա */
export function animateStageChange() {
  const node = document.getElementById('selected-emoji');
  if (!node) return;
  node.classList.remove('selected__emoji--grow');
  void node.offsetWidth;
  node.classList.add('selected__emoji--grow');
}

/** «Հաջորդ օր» կոճակի արգելափակում մշակման ընթացքում (կանոն 19) */
export function setNextDayBusy(busy) {
  el.btnNextDay.disabled = busy;
  el.btnNextDay.textContent = busy ? '⏳ Մշակվում է…' : '⏭ Հաջորդ օր';
}
