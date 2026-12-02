/**
 * environment.js — ՄԻՋԱՎԱՅՐ
 * -------------------------------------------------------------
 * Պատասխանատու է.
 *   - ջերմաստիճանի և ջրի գնահատման (OPTIMAL / NON_OPTIMAL / DANGEROUS),
 *   - ցերեկ/գիշեր ռեժիմի,
 *   - սիմուլյացիոն օրվա հաշվարկի (իրական ժամանակով),
 *   - ջրի օրական սպառման և ջրելու։
 *
 * Այստեղ չկա աճի տրամաբանություն — այն growth.js-ում է։
 */

import { getPlantDef } from './plants.js';

export const CONDITION = {
  OPTIMAL: 'OPTIMAL',
  NON_OPTIMAL: 'NON_OPTIMAL',
  DANGEROUS: 'DANGEROUS'
};

/** Ցերեկը՝ 06:00–18:00, գիշերը՝ 18:00–06:00 */
export const DAY_START_HOUR = 6;
export const DAY_END_HOUR = 18;

/* ------------------------------------------------------------------ */
/*  ՊԱՅՄԱՆՆԵՐԻ ԴԱՍԱԿԱՐԳՈՒՄ                                            */
/* ------------------------------------------------------------------ */

/**
 * Ջերմաստիճանի գնահատում տվյալ բույսի համար։
 * @param {number} temperature ջերմոցի ջերմաստիճանը
 * @param {string} plantType
 * @returns {'OPTIMAL'|'NON_OPTIMAL'|'DANGEROUS'}
 */
export function evaluateTemperature(temperature, plantType) {
  const def = getPlantDef(plantType);
  if (!def) return CONDITION.NON_OPTIMAL;

  const { dangerousTemperature: danger, optimalTemperature: opt } = def;
  if (temperature <= danger.min || temperature >= danger.max) return CONDITION.DANGEROUS;
  if (temperature >= opt.min && temperature <= opt.max) return CONDITION.OPTIMAL;
  return CONDITION.NON_OPTIMAL;
}

/**
 * Ջրի մակարդակի գնահատում տվյալ բույսի համար։
 * @param {number} water 0–100
 * @param {string} plantType
 */
export function evaluateWater(water, plantType) {
  const def = getPlantDef(plantType);
  if (!def) return CONDITION.NON_OPTIMAL;

  const { dangerousWater: danger, optimalWater: opt } = def;
  if (water <= danger.min || water >= danger.max) return CONDITION.DANGEROUS;
  if (water >= opt.min && water <= opt.max) return CONDITION.OPTIMAL;
  return CONDITION.NON_OPTIMAL;
}

/**
 * CO2 գնահատում տվյալ բույսի համար (ppm)
 */
export function evaluateCO2(co2, plantType) {
  const def = getPlantDef(plantType);
  if (!def || !def.optimalCO2 || !def.dangerousCO2) return CONDITION.NON_OPTIMAL;
  const opt = def.optimalCO2; const danger = def.dangerousCO2;
  if (co2 <= danger.min || co2 >= danger.max) return CONDITION.DANGEROUS;
  if (co2 >= opt.min && co2 <= opt.max) return CONDITION.OPTIMAL;
  return CONDITION.NON_OPTIMAL;
}

/**
 * Light (lux) գնահատում տվյալ բույսի համար
 */
export function evaluateLight(lux, plantType) {
  const def = getPlantDef(plantType);
  if (!def || !def.optimalLight || !def.dangerousLight) return CONDITION.NON_OPTIMAL;
  const opt = def.optimalLight; const danger = def.dangerousLight;
  if (lux <= danger.min || lux >= danger.max) return CONDITION.DANGEROUS;
  if (lux >= opt.min && lux <= opt.max) return CONDITION.OPTIMAL;
  return CONDITION.NON_OPTIMAL;
}

/**
 * Բույսի ընթացիկ միջավայրային վիճակը՝ երկու ցուցանիշով միասին։
 * @returns {{temperature: string, water: string, dangerous: boolean, nonOptimalCount: number}}
 */
export function evaluateConditions(temperature, water, plantType, co2 = null, lux = null) {
  const t = evaluateTemperature(temperature, plantType);
  const w = evaluateWater(water, plantType);
  const c = co2 === null ? null : evaluateCO2(co2, plantType);
  const l = lux === null ? null : evaluateLight(lux, plantType);
  let dangerous = t === CONDITION.DANGEROUS || w === CONDITION.DANGEROUS;
  let nonOptimalCount = 0;
  if (t === CONDITION.NON_OPTIMAL) nonOptimalCount++;
  if (w === CONDITION.NON_OPTIMAL) nonOptimalCount++;
  if (c === CONDITION.DANGEROUS) dangerous = true;
  if (l === CONDITION.DANGEROUS) dangerous = true;
  if (c === CONDITION.NON_OPTIMAL) nonOptimalCount++;
  if (l === CONDITION.NON_OPTIMAL) nonOptimalCount++;
  return { temperature: t, water: w, co2: c, light: l, dangerous, nonOptimalCount };
}

/**
 * Compute effective light (lux) based on state and day/night.
 * If state.lightManual is true, return state.lightIntensity; otherwise auto based on day/night.
 */
export function getEffectiveLight(state) {
  if (!state) return 0;
  if (state.lightManual) return state.lightIntensity || 0;
  // auto: strong daylight ~30000 lux, night low ambient ~50 lux
  return state.dayNightState === 'day' ? (state.lightIntensity || 30000) : 50;
}

/* ------------------------------------------------------------------ */
/*  ՋՈՒՐ                                                               */
/* ------------------------------------------------------------------ */

/** Օրական ջրի սպառում — ջուրը երբեք չի իջնում 0-ից ցածր */
export function consumeDailyWater(plant) {
  const def = getPlantDef(plant.plantType);
  const consumption = def ? def.dailyWaterConsumption : 10;
  plant.water = Math.max(0, plant.water - consumption);
  return plant.water;
}

/** Ջրել բույսը — ջուրը երբեք չի գերազանցում 100%-ը */
export function waterPlant(plant) {
  const def = getPlantDef(plant.plantType);
  const amount = def ? def.wateringAmount : 15;
  const before = plant.water;
  plant.water = Math.min(100, plant.water + amount);
  return plant.water - before;
}

/* ------------------------------------------------------------------ */
/*  ՑԵՐԵԿ / ԳԻՇԵՐ                                                      */
/* ------------------------------------------------------------------ */

/**
 * Ցերեկ/գիշեր ռեժիմը ժամից կախված։
 * Ցերեկ/գիշերը ՉԻ նշանակում նոր աճի օր։
 * @param {Date} [now]
 * @returns {'day'|'night'}
 */
export function getDayNightState(now = new Date()) {
  const hour = now.getHours();
  return hour >= DAY_START_HOUR && hour < DAY_END_HOUR ? 'day' : 'night';
}

/* ------------------------------------------------------------------ */
/*  ՍԻՄՈՒԼՅԱՑԻՈՆ ՕՐ                                                    */
/* ------------------------------------------------------------------ */

/** "YYYY-MM-DD" → Date (տեղական կեսգիշեր) */
export function parseLocalDate(str) {
  if (!str) return new Date();
  const [y, m, d] = str.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

/**
 * Օրացուցային օրերի տարբերություն (տեղական ժամանակով, առանց UTC-ի)։
 * @param {Date} a
 * @param {Date} b
 * @returns {number} a − b օրերով
 */
export function differenceInCalendarDays(a, b) {
  const da = new Date(a.getFullYear(), a.getMonth(), a.getDate());
  const db = new Date(b.getFullYear(), b.getMonth(), b.getDate());
  return Math.round((da - db) / 86400000);
}

/**
 * Ընթացիկ սիմուլյացիոն օրը իրական ժամանակի ռեժիմում.
 *   simulationDay = differenceInCalendarDays(today, startDate) + 1
 */
export function getRealTimeSimulationDay(simulationStartDate, now = new Date()) {
  const start = parseLocalDate(simulationStartDate);
  return differenceInCalendarDays(now, start) + 1;
}

/** Քանի միլիվայրկյան է մնացել մինչև տեղական կեսգիշեր */
export function msUntilMidnight(now = new Date()) {
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 1, 0);
  return next - now;
}

/** Ժամը HH:MM ձևաչափով */
export function formatClock(now = new Date()) {
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}
