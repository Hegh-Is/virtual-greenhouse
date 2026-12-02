/**
 * storage.js — localStorage-ի հետ աշխատանք
 * -------------------------------------------------------------
 * Ամբողջ հավելվածի վիճակը պահվում է ՄԵԿ state օբյեկտում՝ մեկ key-ի տակ։
 * Վնասված կամ սխալ JSON-ի դեպքում հավելվածը չի կանգնում,
 * այլ վերադառնում է default state և ցույց է տալիս հաղորդագրություն։
 */

import { PLOT_COUNT, createEmptyStorage } from './plants.js';

export const STORAGE_KEY = 'virtualGreenhouseState';

/** state սխեմայի տարբերակ՝ ապագա միգրացիաների համար */
export const STATE_VERSION = 2;

/**
 * Տեղական ամսաթիվը YYYY-MM-DD ձևաչափով (ոչ UTC)։
 * @param {Date} [date]
 */
export function toLocalDateString(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Դատարկ հողային հատվածներ */
function createPlots() {
  const plots = [];
  for (let i = 1; i <= PLOT_COUNT; i++) {
    plots.push({ id: i, occupied: false, plantId: null });
  }
  return plots;
}

/** Սկզբնական (default) state */
export function createDefaultState() {
  return {
    version: STATE_VERSION,

    simulationStartDate: toLocalDateString(),
    simulationDay: 1,

    /** վերջին ՄՇԱԿՎԱԾ սիմուլյացիոն օրը (0 = դեռ ոչ մի օր չի մշակվել) */
    lastProcessedDay: 0,
    lastProcessedDate: null,
    lastProcessedTimestamp: null,

    demoMode: false,

    greenhouseTemperature: 24,
    greenhouseCO2: 800,
    lightIntensity: 30000,
    lightManual: false,
    dayNightState: 'day',

    plants: [],
    plots: createPlots(),

    storage: createEmptyStorage(),

    /** վերջին հաղորդագրությունները (բացակայության ընթացքում գրանցվածներն էլ) */
    log: []
  };
}

/**
 * Բեռնել state-ը localStorage-ից։
 * @returns {{state: object, recovered: boolean, fresh: boolean}}
 *   recovered=true՝ եթե տվյալները վնասված էին և վերականգնվել է default state։
 *   fresh=true՝ եթե սա առաջին մուտքն է։
 */
export function loadState() {
  let raw = null;
  try {
    raw = localStorage.getItem(STORAGE_KEY);
  } catch (err) {
    // localStorage-ը կարող է անհասանելի լինել (private mode և այլն)
    console.warn('localStorage անհասանելի է:', err);
    return { state: createDefaultState(), recovered: true, fresh: true };
  }

  if (!raw) {
    return { state: createDefaultState(), recovered: false, fresh: true };
  }

  try {
    const parsed = JSON.parse(raw);
    const state = migrate(parsed);
    return { state, recovered: false, fresh: false };
  } catch (err) {
    console.warn('Վնասված localStorage տվյալներ, վերականգնվում է default state:', err);
    return { state: createDefaultState(), recovered: true, fresh: true };
  }
}

/**
 * Ստուգել և լրացնել բացակայող դաշտերը (պաշտպանություն կիսատ տվյալներից)։
 */
function migrate(parsed) {
  const base = createDefaultState();
  if (!parsed || typeof parsed !== 'object') return base;

  const state = { ...base, ...parsed };

  if (!Array.isArray(state.plants)) state.plants = [];
  if (!Array.isArray(state.log)) state.log = [];
  for (const plant of state.plants) {
    if (plant && plant.plantType === 'fruitTree') {
      plant.plantType = 'lettuce';
      plant.challenges = {};
    }
  }
  if (!Array.isArray(state.plots) || state.plots.length !== PLOT_COUNT) {
    state.plots = base.plots;
    // վերականգնել զբաղվածությունը ակտիվ բույսերից
    for (const plant of state.plants) {
      if (plant.active && plant.plotId) {
        const plot = state.plots.find((p) => p.id === plant.plotId);
        if (plot) {
          plot.occupied = true;
          plot.plantId = plant.id;
        }
      }
    }
  }
  if (!state.storage || typeof state.storage !== 'object') {
    state.storage = createEmptyStorage();
  } else {
    state.storage = { ...createEmptyStorage(), ...state.storage };
  }
  const legacyHarvests = Number(state.storage.fruitTree);
  const lettuceHarvests = Number(state.storage.lettuce);
  state.storage.lettuce =
    (Number.isFinite(lettuceHarvests) ? lettuceHarvests : 0) +
    (Number.isFinite(legacyHarvests) && legacyHarvests > 0 ? legacyHarvests : 0);
  delete state.storage.fruitTree;
  if (state.historicalData && typeof state.historicalData === 'object') {
    for (const key of ['health', 'growth']) {
      const series = state.historicalData[key];
      if (!series || typeof series !== 'object') continue;
      if (Object.prototype.hasOwnProperty.call(series, 'fruitTree')) {
        if (!Object.prototype.hasOwnProperty.call(series, 'lettuce')) {
          series.lettuce = series.fruitTree;
        }
        delete series.fruitTree;
      }
    }
  }
  if (typeof state.simulationDay !== 'number' || state.simulationDay < 1) state.simulationDay = 1;
  if (typeof state.lastProcessedDay !== 'number' || state.lastProcessedDay < 0) state.lastProcessedDay = 0;
  if (typeof state.greenhouseTemperature !== 'number') state.greenhouseTemperature = 24;
  if (typeof state.greenhouseCO2 !== 'number') state.greenhouseCO2 = 800;
  if (typeof state.lightIntensity !== 'number') state.lightIntensity = 30000;
  if (typeof state.lightManual !== 'boolean') state.lightManual = false;
  if (typeof state.simulationStartDate !== 'string') state.simulationStartDate = toLocalDateString();
  state.version = STATE_VERSION;

  return state;
}

/**
 * Պահպանել state-ը։ Կանչվում է յուրաքանչյուր կարևոր գործողությունից հետո։
 */
export function saveState(state) {
  try {
    // log-ը չափազանց չմեծանա
    if (state.log && state.log.length > 60) {
      state.log = state.log.slice(-60);
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch (err) {
    console.warn('Չհաջողվեց պահպանել տվյալները:', err);
    return false;
  }
}

/** Ամբողջությամբ մաքրել պահպանված սիմուլյացիան */
export function resetState() {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch (err) {
    console.warn('Չհաջողվեց մաքրել տվյալները:', err);
  }
  return createDefaultState();
}
