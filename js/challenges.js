/**
 * challenges.js — ՄԱՐՏԱՀՐԱՎԵՐՆԵՐ
 * -------------------------------------------------------------
 * Մարտահրավերները նկարագրված են plants.js-ում՝ դեկլարատիվ ձևով
 * ({ id, type, params, textHy, textEn })։ Այս ֆայլը միայն գնահատում է դրանք։
 *
 * Նոր տիպի մարտահրավեր ավելացնելու համար բավական է այստեղ ավելացնել
 * մեկ ֆունկցիա CHECKS օբյեկտում (տես README.md)։
 *
 * Կանոն 42. մեկ անգամ կատարված մարտահրավերը երբեք չի վերադառնում false վիճակի։
 */

import { getPlantDef } from './plants.js';
import { CONDITION } from './environment.js';

/**
 * Մարտահրավերների ստուգիչները։
 * Յուրաքանչյուրը ստանում է { plant, params, conditions } և վերադարձնում boolean։
 */
export const CHECKS = {
  /** Օպտիմալ ջերմաստիճանով մշակված օրերի քանակ */
  optimalTempDays: ({ plant, params }) => plant.counters.optimalTempDays >= (params.days || 1),

  /** Օպտիմալ ջրով մշակված օրերի քանակ */
  optimalWaterDays: ({ plant, params }) => plant.counters.optimalWaterDays >= (params.days || 1),

  /** Հասունացել է առանց ոչ մի վտանգավոր օրվա */
  noDangerousDays: ({ plant }) =>
    plant.stage >= 4 && plant.counters.dangerousDays === 0 && !plant.damaged,

  /** Հասունացել է առանց գերջրման */
  noOverwaterDays: ({ plant }) =>
    plant.stage >= 4 && plant.counters.overwaterDays === 0 && !plant.damaged,

  /** Առողջությունը երբեք չի իջել տվյալ արժեքից */
  minHealth: ({ plant, params }) =>
    plant.stage >= 4 && plant.counters.minHealth >= (params.value || 0),

  /** Հասնել տվյալ փուլին */
  reachStage: ({ plant, params }) => plant.stage >= (params.stage || 4) && !plant.damaged
};

/**
 * Գնահատել բույսի բոլոր մարտահրավերները։ Կանչվում է յուրաքանչյուր
 * մշակվող օրվա վերջում և բույսի վիճակի փոփոխությունից հետո։
 * @param {object} plant
 * @param {object} conditions evaluateConditions()-ի արդյունքը
 * @param {number} day
 * @returns {object[]} challengeCompleted event-ներ
 */
export function evaluateChallenges(plant, conditions, day) {
  const events = [];
  const def = getPlantDef(plant.plantType);
  if (!def || !Array.isArray(def.challenges)) return events;

  for (const challenge of def.challenges) {
    // արդեն կատարվածը չենք վերագնահատում
    if (plant.challenges[challenge.id]) continue;

    const check = CHECKS[challenge.type];
    if (!check) continue;

    let passed = false;
    try {
      passed = Boolean(check({ plant, params: challenge.params || {}, conditions }));
    } catch (err) {
      console.warn('Մարտահրավերի ստուգման սխալ:', challenge.id, err);
    }

    if (passed) {
      plant.challenges[challenge.id] = true;
      events.push({
        type: 'challengeCompleted',
        plantId: plant.id,
        challengeId: challenge.id,
        textHy: challenge.textHy,
        day
      });
    }
  }

  return events;
}

/**
 * Մարտահրավերների առաջընթացը տոկոսով (կանոն 41)։
 * @returns {{completed:number, total:number, percent:number}}
 */
export function getChallengeProgress(plant) {
  const def = getPlantDef(plant.plantType);
  const list = def && Array.isArray(def.challenges) ? def.challenges : [];
  const total = list.length;
  if (total === 0) return { completed: 0, total: 0, percent: 0 };

  let completed = 0;
  for (const challenge of list) {
    if (plant.challenges[challenge.id]) completed++;
  }
  return {
    completed,
    total,
    percent: Math.round((completed / total) * 100)
  };
}

/**
 * Մարտահրավերների ցուցակը UI-ի համար՝ վիճակով միասին։
 * @returns {Array<{id:string, textHy:string, textEn:string, completed:boolean}>}
 */
export function getChallengeList(plant) {
  const def = getPlantDef(plant.plantType);
  const list = def && Array.isArray(def.challenges) ? def.challenges : [];
  return list.map((challenge) => ({
    id: challenge.id,
    textHy: challenge.textHy,
    textEn: challenge.textEn,
    completed: Boolean(plant.challenges[challenge.id])
  }));
}

export { CONDITION };
