/**
 * plants.js — ԲՈՒՅՍԵՐԻ ՍՏԱՏԻԿ ՏՎՅԱԼՆԵՐ
 * -------------------------------------------------------------
 * Այս ֆայլը միակ տեղն է, որտեղ նկարագրվում են բույսերի բոլոր թվային
 * պարամետրերը՝ ջերմաստիճան, ջուր, օրական սպառում, փուլերի տևողություն,
 * վտանգավոր միջակայքեր և մարտահրավերներ։
 *
 * growth.js-ը, environment.js-ը և challenges.js-ը ՉԵՆ պարունակում
 * hard-coded արժեքներ. նոր բույս ավելացնելու համար բավական է այստեղ
 * ավելացնել նոր գրառում (տես README.md)։
 *
 * Փուլերը՝ 1 Սերմ → 2 Ծիլ → 3 Փոքր բույս → 4 Հասուն բույս
 * growthRequired — քանի "արդյունավետ աճի օր" է պետք տվյալ փուլն ավարտելու համար։
 * 4-րդ փուլի growthRequired-ը 0 է (վերջնական փուլ)։
 */

/**
 * Մարտահրավերների տիպերը (գնահատվում են challenges.js-ում).
 *   optimalTempDays   — { days }  օպտիմալ ջերմաստիճանով մշակված օրերի քանակ
 *   optimalWaterDays  — { days }  օպտիմալ ջրով մշակված օրերի քանակ
 *   noDangerousDays   — { }       ոչ մի վտանգավոր օր (ստուգվում է հասունացման պահին)
 *   noOverwaterDays   — { }       ոչ մի գերջրման օր
 *   minHealth         — { value } առողջությունը երբեք չի իջել տվյալ արժեքից
 *   reachStage        — { stage } հասնել տվյալ փուլին
 */

export const PLANTS = {
  cucumber: {
    nameHy: 'Վարունգ',
    nameEn: 'Cucumber',
    emoji: '🥒',
    color: '#4caf50',

    optimalTemperature: { min: 22, max: 28 },
    optimalWater: { min: 60, max: 80 },
    optimalCO2: { min: 800, max: 1000 },
    dangerousCO2: { min: 200, max: 5000 },
    optimalLight: { min: 15000, max: 30000 },
    dangerousLight: { min: 0, max: 70000 },
    dangerousTemperature: { min: 10, max: 40 },
    dangerousWater: { min: 15, max: 97 },

    dailyWaterConsumption: 10,
    initialWater: 70,
    wateringAmount: 15,

    stages: [
      { id: 1, nameHy: 'Վարունգի սերմ', nameEn: 'Cucumber Seed', growthRequired: 2, emoji: '🌱' },
      { id: 2, nameHy: 'Վարունգի ծիլ', nameEn: 'Cucumber Sprout', growthRequired: 3, emoji: '🌿' },
      { id: 3, nameHy: 'Փոքր վարունգ', nameEn: 'Young Cucumber Plant', growthRequired: 5, emoji: '🍃' },
      { id: 4, nameHy: 'Հասուն վարունգ', nameEn: 'Mature Cucumber Plant', growthRequired: 0, emoji: '🥒' }
    ],

    challenges: [
      { id: 'temp', type: 'optimalTempDays', params: { days: 5 }, textHy: 'Պահպանել ջերմաստիճանը օպտիմալ միջակայքում 5 օր', textEn: 'Keep temperature optimal for 5 days' },
      { id: 'water', type: 'optimalWaterDays', params: { days: 5 }, textHy: 'Պահպանել ջրի օպտիմալ մակարդակը 5 օր', textEn: 'Keep water optimal for 5 days' },
      { id: 'safe', type: 'noDangerousDays', params: {}, textHy: 'Հասունացնել առանց վտանգավոր պայմանների', textEn: 'Mature without dangerous conditions' },
      { id: 'mature', type: 'reachStage', params: { stage: 4 }, textHy: 'Հասցնել բույսը հասուն փուլին', textEn: 'Bring the plant to the mature stage' }
    ]
  },

  broccoli: {
    nameHy: 'Բրոկոլի',
    nameEn: 'Broccoli',
    emoji: '🥦',
    color: '#2e7d32',

    optimalTemperature: { min: 16, max: 22 },
    optimalWater: { min: 55, max: 75 },
    optimalCO2: { min: 800, max: 1000 },
    dangerousCO2: { min: 200, max: 5000 },
    optimalLight: { min: 10000, max: 25000 },
    dangerousLight: { min: 0, max: 70000 },
    dangerousTemperature: { min: 5, max: 34 },
    dangerousWater: { min: 15, max: 95 },

    dailyWaterConsumption: 8,
    initialWater: 65,
    wateringAmount: 15,

    stages: [
      { id: 1, nameHy: 'Բրոկոլիի սերմ', nameEn: 'Broccoli Seed', growthRequired: 2, emoji: '🌱' },
      { id: 2, nameHy: 'Բրոկոլիի ծիլ', nameEn: 'Broccoli Sprout', growthRequired: 4, emoji: '🌿' },
      { id: 3, nameHy: 'Փոքր բրոկոլի', nameEn: 'Young Broccoli Plant', growthRequired: 5, emoji: '🍃' },
      { id: 4, nameHy: 'Հասուն բրոկոլի', nameEn: 'Mature Broccoli Plant', growthRequired: 0, emoji: '🥦' }
    ],

    challenges: [
      { id: 'temp', type: 'optimalTempDays', params: { days: 6 }, textHy: 'Պահպանել օպտիմալ ջերմաստիճան 6 օր', textEn: 'Keep optimal temperature for 6 days' },
      { id: 'water', type: 'optimalWaterDays', params: { days: 6 }, textHy: 'Պահպանել ջրի օպտիմալ մակարդակը 6 օր', textEn: 'Keep water optimal for 6 days' },
      { id: 'nodanger', type: 'noDangerousDays', params: {}, textHy: 'Չթողնել ջուրը վտանգավոր մակարդակի հասնի', textEn: 'Never let conditions become dangerous' },
      { id: 'health', type: 'minHealth', params: { value: 80 }, textHy: 'Առողջությունը չիջեցնել 80%-ից ցածր', textEn: 'Keep health above 80%' },
      { id: 'mature', type: 'reachStage', params: { stage: 4 }, textHy: 'Հասցնել բույսը հասուն փուլին', textEn: 'Bring the plant to the mature stage' }
    ]
  },

  tomato: {
    nameHy: 'Լոլիկ',
    nameEn: 'Tomato',
    emoji: '🍅',
    color: '#e53935',

    optimalTemperature: { min: 20, max: 28 },
    optimalWater: { min: 50, max: 70 },
    optimalCO2: { min: 800, max: 1000 },
    dangerousCO2: { min: 200, max: 5000 },
    optimalLight: { min: 15000, max: 30000 },
    dangerousLight: { min: 0, max: 70000 },
    dangerousTemperature: { min: 8, max: 38 },
    dangerousWater: { min: 12, max: 92 },

    dailyWaterConsumption: 8,
    initialWater: 60,
    wateringAmount: 12,

    stages: [
      { id: 1, nameHy: 'Լոլիկի սերմ', nameEn: 'Tomato Seed', growthRequired: 2, emoji: '🌱' },
      { id: 2, nameHy: 'Լոլիկի ծիլ', nameEn: 'Tomato Sprout', growthRequired: 3, emoji: '🌿' },
      { id: 3, nameHy: 'Փոքր լոլիկ', nameEn: 'Young Tomato Plant', growthRequired: 6, emoji: '🍃' },
      { id: 4, nameHy: 'Հասուն լոլիկ', nameEn: 'Mature Tomato Plant', growthRequired: 0, emoji: '🍅' }
    ],

    challenges: [
      { id: 'temp', type: 'optimalTempDays', params: { days: 6 }, textHy: 'Պահպանել ջերմաստիճանը 20–28°C միջակայքում 6 օր', textEn: 'Keep temperature at 20–28°C for 6 days' },
      { id: 'noover', type: 'noOverwaterDays', params: {}, textHy: 'Խուսափել գերջրումից', textEn: 'Avoid overwatering' },
      { id: 'mature', type: 'reachStage', params: { stage: 4 }, textHy: 'Հասնել հասունացման', textEn: 'Reach maturity' }
    ]
  },

  corn: {
    nameHy: 'Եգիպտացորեն',
    nameEn: 'Corn',
    emoji: '🌽',
    color: '#fbc02d',

    optimalTemperature: { min: 21, max: 30 },
    optimalWater: { min: 55, max: 85 },
    optimalCO2: { min: 800, max: 1100 },
    dangerousCO2: { min: 200, max: 5000 },
    optimalLight: { min: 25000, max: 50000 },
    dangerousLight: { min: 0, max: 80000 },
    dangerousTemperature: { min: 10, max: 42 },
    dangerousWater: { min: 15, max: 98 },

    dailyWaterConsumption: 12,
    initialWater: 70,
    wateringAmount: 18,

    stages: [
      { id: 1, nameHy: 'Եգիպտացորենի սերմ', nameEn: 'Corn Seed', growthRequired: 3, emoji: '🌱' },
      { id: 2, nameHy: 'Եգիպտացորենի ծիլ', nameEn: 'Corn Sprout', growthRequired: 4, emoji: '🌿' },
      { id: 3, nameHy: 'Փոքր եգիպտացորեն', nameEn: 'Young Corn Plant', growthRequired: 6, emoji: '🌾' },
      { id: 4, nameHy: 'Հասուն եգիպտացորեն', nameEn: 'Mature Corn Plant', growthRequired: 0, emoji: '🌽' }
    ],

    challenges: [
      { id: 'water', type: 'optimalWaterDays', params: { days: 8 }, textHy: 'Պահպանել ջրի օպտիմալ մակարդակը 8 օր', textEn: 'Keep water optimal for 8 days' },
      { id: 'temp', type: 'optimalTempDays', params: { days: 7 }, textHy: 'Պահպանել օպտիմալ ջերմաստիճան 7 օր', textEn: 'Keep optimal temperature for 7 days' },
      { id: 'safe', type: 'noDangerousDays', params: {}, textHy: 'Աճեցնել առանց վտանգավոր օրերի', textEn: 'Grow without dangerous days' },
      { id: 'mature', type: 'reachStage', params: { stage: 4 }, textHy: 'Հասցնել բույսը հասուն փուլին', textEn: 'Bring the plant to the mature stage' }
    ]
  },

  sunflower: {
    nameHy: 'Արևածաղիկ',
    nameEn: 'Sunflower',
    emoji: '🌻',
    color: '#f9a825',

    optimalTemperature: { min: 20, max: 32 },
    optimalWater: { min: 40, max: 65 },
    optimalCO2: { min: 800, max: 1200 },
    dangerousCO2: { min: 200, max: 5000 },
    optimalLight: { min: 30000, max: 50000 },
    dangerousLight: { min: 0, max: 80000 },
    dangerousTemperature: { min: 8, max: 44 },
    dangerousWater: { min: 10, max: 90 },

    dailyWaterConsumption: 7,
    initialWater: 55,
    wateringAmount: 12,

    stages: [
      { id: 1, nameHy: 'Արևածաղիկի սերմ', nameEn: 'Sunflower Seed', growthRequired: 2, emoji: '🌱' },
      { id: 2, nameHy: 'Արևածաղիկի ծիլ', nameEn: 'Sunflower Sprout', growthRequired: 3, emoji: '🌿' },
      { id: 3, nameHy: 'Փոքր արևածաղիկ', nameEn: 'Young Sunflower Plant', growthRequired: 5, emoji: '🌾' },
      { id: 4, nameHy: 'Հասուն արևածաղիկ', nameEn: 'Mature Sunflower Plant', growthRequired: 0, emoji: '🌻' }
    ],

    challenges: [
      { id: 'temp', type: 'optimalTempDays', params: { days: 6 }, textHy: 'Պահպանել ջերմ և արևոտ պայմաններ 6 օր', textEn: 'Keep warm conditions for 6 days' },
      { id: 'noover', type: 'noOverwaterDays', params: {}, textHy: 'Խուսափել գերջրումից', textEn: 'Avoid overwatering' },
      { id: 'health', type: 'minHealth', params: { value: 70 }, textHy: 'Առողջությունը պահել 70%-ից բարձր', textEn: 'Keep health above 70%' },
      { id: 'mature', type: 'reachStage', params: { stage: 4 }, textHy: 'Հասցնել բույսը հասուն փուլին', textEn: 'Bring the plant to the mature stage' }
    ]
  },

  lettuce: {
    nameHy: 'Հազար',
    nameEn: 'Lettuce',
    emoji: '🥬',
    color: '#8bc34a',

    optimalTemperature: { min: 15, max: 22 },
    optimalWater: { min: 55, max: 75 },
    optimalCO2: { min: 800, max: 1000 },
    dangerousCO2: { min: 200, max: 5000 },
    optimalLight: { min: 10000, max: 25000 },
    dangerousLight: { min: 0, max: 70000 },
    dangerousTemperature: { min: 5, max: 32 },
    dangerousWater: { min: 15, max: 95 },

    dailyWaterConsumption: 8,
    initialWater: 65,
    wateringAmount: 15,

    stages: [
      { id: 1, nameHy: 'Հազարի սերմ', nameEn: 'Lettuce Seed', growthRequired: 2, emoji: '🌱' },
      { id: 2, nameHy: 'Հազարի ծիլ', nameEn: 'Lettuce Sprout', growthRequired: 3, emoji: '🌿' },
      { id: 3, nameHy: 'Երիտասարդ հազար', nameEn: 'Young Lettuce', growthRequired: 4, emoji: '🥬' },
      { id: 4, nameHy: 'Հասուն հազար', nameEn: 'Mature Lettuce', growthRequired: 0, emoji: '🥬' }
    ],

    challenges: [
      { id: 'lettuce-temp', type: 'optimalTempDays', params: { days: 5 }, textHy: 'Պահպանել օպտիմալ ջերմաստիճանը 5 օր', textEn: 'Keep optimal temperature for 5 days' },
      { id: 'lettuce-water', type: 'optimalWaterDays', params: { days: 5 }, textHy: 'Պահպանել ջրի օպտիմալ մակարդակը 5 օր', textEn: 'Keep optimal water level for 5 days' },
      { id: 'lettuce-safe', type: 'noDangerousDays', params: {}, textHy: 'Աճեցնել առանց վտանգավոր օրերի', textEn: 'Grow without dangerous days' },
      { id: 'lettuce-health', type: 'minHealth', params: { value: 80 }, textHy: 'Առողջությունը պահել 80%-ից բարձր', textEn: 'Keep health above 80%' },
      { id: 'lettuce-mature', type: 'reachStage', params: { stage: 4 }, textHy: 'Հասցնել հազարը հասուն փուլին', textEn: 'Bring the lettuce to the mature stage' }
    ]
  }
};

/** Բույսերի ցուցադրման հերթականությունը UI-ում */
export const PLANT_ORDER = ['cucumber', 'broccoli', 'tomato', 'corn', 'sunflower', 'lettuce'];

/** Հողային հատվածների քանակը (plots) */
export const PLOT_COUNT = 6;

/** @returns {object} տվյալ տիպի բույսի սահմանումը */
export function getPlantDef(plantType) {
  return PLANTS[plantType];
}

/** @returns {object} տվյալ փուլի նկարագրությունը (stage՝ 1..4) */
export function getStageDef(plantType, stage) {
  const def = PLANTS[plantType];
  if (!def) return null;
  return def.stages[Math.min(Math.max(stage, 1), def.stages.length) - 1];
}

/** Բույսի ամբողջական աճի պահանջը՝ բոլոր փուլերի growthRequired-ների գումարը */
export function getTotalRequiredGrowth(plantType) {
  const def = PLANTS[plantType];
  if (!def) return 1;
  return def.stages.reduce((sum, s) => sum + (s.growthRequired || 0), 0);
}

/** Դատարկ ամբարի օբյեկտ՝ բոլոր բույսերի համար 0 */
export function createEmptyStorage() {
  const out = {};
  for (const key of PLANT_ORDER) out[key] = 0;
  return out;
}
