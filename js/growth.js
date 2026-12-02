/**
 * growth.js — ԱՃԻ ՇԱՐԺԻՉ (Growth Engine)
 * -------------------------------------------------------------
 * Այստեղ է համակարգի ամբողջ աճի տրամաբանությունը.
 *   Growth Multiplier → effectiveGrowth → փուլի անցում → totalProgress
 *   + առողջության հաշվարկ + հասունացում։
 *
 * ԿԱՐԵՎՈՐ.
 *   - Այստեղ չկան բույսերին վերաբերող hard-coded թվեր. բոլորը plants.js-ից են։
 *   - Աճը լիովին կանխատեսելի է՝ ոչ մի պատահական (random) գործակից։
 *   - Այս ֆայլը կախված չէ Three.js-ից կամ DOM-ից։
 */

import {
  getPlantDef,
  getStageDef,
  getTotalRequiredGrowth
} from './plants.js';

import {
  CONDITION,
  evaluateConditions,
  consumeDailyWater,
  getEffectiveLight
} from './environment.js';

import { evaluateChallenges } from './challenges.js';
import { toLocalDateString } from './storage.js';

/** Աճի գործակիցները (կանոն 90) */
export const GROWTH_MULTIPLIER = {
  BOTH_OPTIMAL: 1.0,
  ONE_NON_OPTIMAL: 0.5,
  TWO_NON_OPTIMAL: 0.25,
  DANGEROUS: 0
};

/** Առողջության օրական փոփոխությունը ըստ պայմանների (կանոն 35) */
export const HEALTH_DELTA = {
  BOTH_OPTIMAL: +1,
  ONE_NON_OPTIMAL: -1,
  TWO_NON_OPTIMAL: -2,
  DANGEROUS: -5
};

export const MAX_STAGE = 4;

/* ------------------------------------------------------------------ */
/*  ԲՈՒՅՍԻ ՍՏԵՂԾՈՒՄ                                                    */
/* ------------------------------------------------------------------ */

let plantCounter = 0;

/**
 * Նոր բույսի օբյեկտ՝ տնկման պահին։
 * @param {string} plantType
 * @param {number} plotId
 * @param {number} simulationDay ընթացիկ սիմուլյացիոն օրը
 */
export function createPlant(plantType, plotId, simulationDay) {
  const def = getPlantDef(plantType);
  plantCounter++;
  const seq = String(plantCounter).padStart(2, '0');

  return {
    id: `${plantType}-${Date.now().toString(36)}-${seq}`,
    plantType,
    plotId,

    plantingDate: toLocalDateString(),
    plantingSimulationDay: simulationDay,

    stage: 1,
    /** ընթացիկ փուլում կուտակված արդյունավետ աճ */
    stageProgress: 0,
    /** ամբողջ կյանքի ընթացքում կուտակված արդյունավետ աճ */
    effectiveGrowth: 0,
    totalProgress: 0,

    health: 100,
    water: def ? def.initialWater : 60,

    readyToHarvest: false,
    damaged: false,
    active: true,

    /** { challengeId: true/false } */
    challenges: {},

    /** մարտահրավերների գնահատման համար անհրաժեշտ հաշվիչներ */
    counters: {
      processedDays: 0,
      optimalTempDays: 0,
      optimalWaterDays: 0,
      dangerousDays: 0,
      overwaterDays: 0,
      minHealth: 100
    },

    /** վերջին մշակված օրվա արդյունքները՝ UI-ի համար */
    lastDayGrowth: null,
    lastDayProcessed: null
  };
}

/* ------------------------------------------------------------------ */
/*  ԱՃԻ ԳՈՐԾԱԿԻՑ                                                       */
/* ------------------------------------------------------------------ */

/**
 * Growth Multiplier ըստ պայմանների գնահատականի (կանոն 28)։
 * @param {{dangerous:boolean, nonOptimalCount:number}} conditions
 */
export function getGrowthMultiplier(conditions) {
  if (conditions.dangerous) return GROWTH_MULTIPLIER.DANGEROUS;
  if (conditions.nonOptimalCount === 0) return GROWTH_MULTIPLIER.BOTH_OPTIMAL;
  if (conditions.nonOptimalCount === 1) return GROWTH_MULTIPLIER.ONE_NON_OPTIMAL;
  return GROWTH_MULTIPLIER.TWO_NON_OPTIMAL;
}

/** Առողջության օրական փոփոխություն */
export function getHealthDelta(conditions) {
  if (conditions.dangerous) return HEALTH_DELTA.DANGEROUS;
  if (conditions.nonOptimalCount === 0) return HEALTH_DELTA.BOTH_OPTIMAL;
  if (conditions.nonOptimalCount === 1) return HEALTH_DELTA.ONE_NON_OPTIMAL;
  return HEALTH_DELTA.TWO_NON_OPTIMAL;
}

/* ------------------------------------------------------------------ */
/*  ԱՌԱՋԸՆԹԱՑ                                                          */
/* ------------------------------------------------------------------ */

/** Ընդհանուր աճի տոկոսը՝ 0–100 (կանոն 32) */
export function computeTotalProgress(plant) {
  if (plant.stage >= MAX_STAGE) return 100;
  const total = getTotalRequiredGrowth(plant.plantType);
  if (total <= 0) return 100;
  return Math.min(100, Math.max(0, (plant.effectiveGrowth / total) * 100));
}

/** Ընթացիկ փուլի առաջընթացը՝ 0–100 (կանոն 33) */
export function computeStageProgress(plant) {
  if (plant.stage >= MAX_STAGE) return 100;
  const stageDef = getStageDef(plant.plantType, plant.stage);
  const required = stageDef ? stageDef.growthRequired : 0;
  if (required <= 0) return 100;
  return Math.min(100, Math.max(0, (plant.stageProgress / required) * 100));
}

/* ------------------------------------------------------------------ */
/*  ՄԵԿ ՕՐՎԱ ՄՇԱԿՈՒՄ                                                   */
/* ------------------------------------------------------------------ */

/**
 * Մեկ բույսի համար մեկ սիմուլյացիոն օրվա ամբողջական հաշվարկը (կանոն 55)։
 * @param {object} plant
 * @param {number} temperature ջերմոցի ջերմաստիճանը այդ օրվա ընթացքում
 * @param {number} day մշակվող սիմուլյացիոն օրը
 * @returns {object[]} event-ների ցուցակ
 */
export function processPlantDay(plant, temperature, day, state) {
  const events = [];
  if (!plant.active) return events;

  // 3. Նվազեցնել ջուրը
  consumeDailyWater(plant);

  // 4–5. Գնահատել ջերմաստիճանը և ջուրը
  const co2 = state && typeof state.greenhouseCO2 === 'number' ? state.greenhouseCO2 : null;
  const lux = state ? getEffectiveLight(state) : null;
  const conditions = evaluateConditions(temperature, plant.water, plant.plantType, co2, lux);

  // հաշվիչների թարմացում (մարտահրավերների համար)
  const c = plant.counters;
  c.processedDays++;
  if (conditions.temperature === CONDITION.OPTIMAL) c.optimalTempDays++;
  if (conditions.water === CONDITION.OPTIMAL) c.optimalWaterDays++;
  if (conditions.dangerous) c.dangerousDays++;
  const def = getPlantDef(plant.plantType);
  if (def && plant.water >= def.optimalWater.max + 10) c.overwaterDays++;

  // 8. Առողջության փոփոխություն
  const healthDelta = plant.damaged ? 0 : getHealthDelta(conditions);
  plant.health = Math.min(100, Math.max(0, plant.health + healthDelta));
  if (plant.health < c.minHealth) c.minHealth = plant.health;

  if (plant.health === 0 && !plant.damaged) {
    plant.damaged = true;
    events.push({ type: 'plantDamaged', plantId: plant.id, day });
  }

  // 6–7. Growth Multiplier և արդյունավետ աճ
  let dailyGrowth = 0;
  if (!plant.damaged && plant.stage < MAX_STAGE) {
    dailyGrowth = getGrowthMultiplier(conditions);
    plant.effectiveGrowth = round2(plant.effectiveGrowth + dailyGrowth);
    plant.stageProgress = round2(plant.stageProgress + dailyGrowth);
  }
  plant.lastDayGrowth = dailyGrowth;
  plant.lastDayProcessed = day;

  // 10–11. Փուլի ավարտ. ավելցուկային աճը փոխանցվում է հաջորդ փուլին (կանոն 31)
  let guard = 0;
  while (plant.stage < MAX_STAGE && guard++ < MAX_STAGE) {
    const stageDef = getStageDef(plant.plantType, plant.stage);
    const required = stageDef ? stageDef.growthRequired : 0;
    if (required > 0 && plant.stageProgress >= required) {
      plant.stageProgress = round2(plant.stageProgress - required);
      plant.stage++;
      events.push({ type: 'stageChanged', plantId: plant.id, stage: plant.stage, day });
    } else {
      break;
    }
  }

  // 12. Հասունացում (կանոն 43)
  if (plant.stage === MAX_STAGE && !plant.damaged && !plant.readyToHarvest) {
    plant.readyToHarvest = true;
    events.push({ type: 'plantMatured', plantId: plant.id, day });
  }

  // Ընդհանուր առաջընթաց
  plant.totalProgress = round2(computeTotalProgress(plant));

  // 9. Մարտահրավերների ստուգում
  const challengeEvents = evaluateChallenges(plant, conditions, day);
  events.push(...challengeEvents);

  // 13. Warning-ներ
  events.push(...buildConditionEvents(plant, conditions, day, temperature));

  // աճի օրվա ամփոփում
  events.push({
    type: 'dailyGrowth',
    plantId: plant.id,
    growth: dailyGrowth,
    day
  });

  return events;
}

/**
 * Մեկ սիմուլյացիոն օրվա մշակում ամբողջ ջերմոցի համար։
 * Մշակվում են միայն այն բույսերը, որոնք տվյալ օրվա ընթացքում արդեն տնկված են եղել
 * (կանոն 11 և 15) — Օր 3-ին տնկված բույսը Օր 1-ի և Օր 2-ի աճ չի ստանում։
 * @param {object} state
 * @param {number} day մշակվող օրը
 * @returns {object[]} event-ներ
 */
export function processSimulationDay(state, day) {
  const events = [];
  const temperature = state.greenhouseTemperature;
  for (const plant of state.plants) {
    if (!plant.active) continue;
    if (plant.plantingSimulationDay > day) continue; // դեռ տնկված չէր
    events.push(...processPlantDay(plant, temperature, day, state));
  }

  state.lastProcessedDay = day;
  state.lastProcessedDate = toLocalDateString();
  state.lastProcessedTimestamp = Date.now();

  return events;
}

/**
 * Պայմաններից բխող warning event-ներ։
 * Դրանք գրանցվում են նաև այն օրերին, երբ օգտատերը կայքում չի եղել,
 * և վերադարձի պահին հասանելի են UI-ում (կանոն 37)։
 */
export function buildConditionEvents(plant, conditions, day, temperature) {
  const events = [];
  const def = getPlantDef(plant.plantType);
  if (!def) return events;

  if (conditions.temperature === CONDITION.DANGEROUS) {
    events.push({
      type: 'warning',
      plantId: plant.id,
      day,
      key: temperature > def.optimalTemperature.max ? 'tempDangerousHigh' : 'tempDangerousLow',
      level: 'danger'
    });
  } else if (conditions.temperature === CONDITION.NON_OPTIMAL) {
    events.push({
      type: 'warning',
      plantId: plant.id,
      day,
      key: temperature > def.optimalTemperature.max ? 'tempHigh' : 'tempLow',
      level: 'warning'
    });
  }

  if (conditions.water === CONDITION.DANGEROUS) {
    events.push({
      type: 'warning',
      plantId: plant.id,
      day,
      key: plant.water <= def.dangerousWater.min ? 'waterCritical' : 'waterOverflow',
      level: 'danger'
    });
  } else if (conditions.water === CONDITION.NON_OPTIMAL) {
    events.push({
      type: 'warning',
      plantId: plant.id,
      day,
      key: plant.water < def.optimalWater.min ? 'waterLow' : 'waterHigh',
      level: 'warning'
    });
  }

  // CO2 & Light warnings
  if (conditions.co2 === CONDITION.DANGEROUS) {
    events.push({ type: 'warning', plantId: plant.id, day, key: 'co2Danger', level: 'danger' });
  } else if (conditions.co2 === CONDITION.NON_OPTIMAL) {
    events.push({ type: 'warning', plantId: plant.id, day, key: 'co2NonOptimal', level: 'warning' });
  }

  if (conditions.light === CONDITION.DANGEROUS) {
    events.push({ type: 'warning', plantId: plant.id, day, key: 'lightDanger', level: 'danger' });
  } else if (conditions.light === CONDITION.NON_OPTIMAL) {
    events.push({ type: 'warning', plantId: plant.id, day, key: 'lightNonOptimal', level: 'warning' });
  }

  if (conditions.dangerous) {
    events.push({ type: 'warning', plantId: plant.id, day, key: 'growthStopped', level: 'danger' });
  }

  return events;
}

/** Կլորացում 2 նիշով՝ float-ի կուտակվող սխալից խուսափելու համար */
function round2(n) {
  return Math.round(n * 100) / 100;
}

/* ------------------------------------------------------------------ */
/*  ԲԵՐՔԱՀԱՎԱՔ                                                         */
/* ------------------------------------------------------------------ */

/**
 * Բերքահավաք (կանոն 45)։ Բույսը դառնում է ոչ ակտիվ, plot-ը՝ ազատ։
 * @returns {boolean} հաջողվե՞ց
 */
export function harvestPlant(state, plantId) {
  const plant = state.plants.find((p) => p.id === plantId);
  if (!plant || !plant.active || !plant.readyToHarvest) return false;

  plant.active = false;
  plant.readyToHarvest = false;

  state.storage[plant.plantType] = (state.storage[plant.plantType] || 0) + 1;

  const plot = state.plots.find((p) => p.id === plant.plotId);
  if (plot) {
    plot.occupied = false;
    plot.plantId = null;
  }
  return true;
}

/** Վնասված բույսը հեռացնել՝ առանց բերքահավաքի։ */
export function removeDamagedPlant(state, plantId) {
  const plant = state.plants.find((p) => p.id === plantId);
  if (!plant || !plant.active || !plant.damaged) return false;

  plant.active = false;
  plant.readyToHarvest = false;

  const plot = state.plots.find((p) => p.id === plant.plotId);
  if (plot && plot.plantId === plant.id) {
    plot.occupied = false;
    plot.plantId = null;
  }
  return true;
}
