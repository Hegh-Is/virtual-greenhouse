# Վիրտուալ Ջերմոց / Virtual Greenhouse

ՀԱԱՀ Վանաձոր մասնաճյուղի վիրտուալ ջերմոց՝ ստեղծված սիրով՝ Հեղինե Իսպիրյանի, ՀԳՆ-3 2025 շրջանավարտների և նրանց վիրտուալ ընկերոջ՝ AI Genius-ի կողմից։

## Ինչպես աշխատեցնել նախագիծը

1. Բացեք `index.html` ֆայլը բրաուզերում
2. Սպասեք splash screen-ի ավարտին և սեղմեք «Մուտք գործել ջերմոց» կոճակը
3. Ջերմոցը բացվելուց հետո կարող եք՝
   - Ընտրել և տնկել բույսեր
   - Կառավարել ջերմաստիճանը
   - Ջրել բույսերը
   - Հետևել աճին և առողջությանը
   - Կատարել մարտահրավերներ
   - Հավաքել հասունացած բերքը
   - Դիտել ամբարը

## Ֆայլերի կառուցվածք

```
virtual-greenhouse/
│
├── index.html              # Հիմնական HTML էջ
├── README.md               # Փաստաթություն
│
├── css/
│   ├── style.css          # Հիմնական ստիլերներ
│   └── responsive.css     # Հարմարեցում տարբեր էկրանների համար
│
└── js/
    ├── main.js            # Հավելվածի մուտքի կետ
    ├── greenhouse.js      # Three.js 3D ջերմոց
    ├── plants.js          # Բույսերի տվյալներ
    ├── growth.js          # Աճի հաշվարկներ
    ├── environment.js     # Միջավայրի կառավարում
    ├── challenges.js      # Մարտահրավերների համակարգ
    ├── storage.js         # localStorage պահպանում
    ├── notifications.js   # Հաղորդագրություններ
    └── ui.js              # UI թարմացումներ
```

## Ինչպես ավելացնել նոր բույս

1. Բացեք `js/plants.js` ֆայլը
2.  Ավելացրեք նոր բույս `PLANTS` օբյեկտի մեջ

Օրինակ՝ լոլիկ ավելացնելու համար:

```javascript
tomato: {
    id: "tomato",
    nameHy: "Լոլիկ",
    nameEn: "Tomato",
    emoji: "🍅",
    
    optimalTemperature: {
        min: 20,
        max: 28
    },
    
    optimalWater: {
        min: 50,
        max: 70
    },
    
    dangerousTemperature: {
        min: 10,
        max: 38
    },
    
    dangerousWater: {
        min: 25,
        max: 90
    },
    
    dailyWaterConsumption: 8,
    
    stages: [
        {
            id: 1,
            nameHy: "Լոլիկի սերմ",
            nameEn: "Tomato Seed",
            growthRequired: 2,
            emoji: "🌱"
        },
        {
            id: 2,
            nameHy: "Լոլիկի ծիլ",
            nameEn: "Tomato Sprout",
            growthRequired: 3,
            emoji: "🌱"
        },
        {
            id: 3,
            nameHy: "Փոքր լոլիկ",
            nameEn: "Young Tomato Plant",
            growthRequired: 5,
            emoji: "🌿"
        },
        {
            id: 4,
            nameHy: "Հասուն լոլիկ",
            nameEn: "Mature Tomato Plant",
            growthRequired: 0,
            emoji: "🍅"
        }
    ],
    
    challenges: [
        {
            id: "tomato_temp",
            textHy: "Պահպանել ջերմաստիճանը որոշակի միջակայքում",
            textEn: "Keep temperature in specific range",
            condition: (plant, env) => {
                return env.temperature >= 20 && env.temperature <= 28;
            }
        },
        {
            id: "tomato_mature",
            textHy: "Հասնել հասունացման",
            textEn: "Reach maturity",
            condition: (plant, env) => {
                return plant.stage === 4;
            }
        }
    ]
}
```

3.  Ավելացրեք բույսը `defaultState.storage`-ում `js/storage.js`-ում

## Ինչպես փոխել բույսի պայմանները

Բույսի բոլոր պարամետրերները գտնվում են `js/plants.js`-ում համապատասխան բույսի օբյեկտի մեջ:

- `optimalTemperature.min` / `optimalTemperature.max` - Օպտիմալ ջերմաստիճան
- `optimalWater.min` / `optimalWater.max` - Օպտիմալ ջուր
- `dangerousTemperature.min` / `dangerousTemperature.max` - Վտանգավոր ջերմաստիճան
- `dangerousWater.min` / `dangerousWater.max` - Վտանգավոր ջուր
- `dailyWaterConsumption` - Օրական ջրի սպառում

## Ինչպես ավելացնել նոր աճի փուլ

Բույսի `stages` զանգվածում ավելացրեք նոր փուլ:

```javascript
{
    id: 5,
    nameHy: "Նոր փուլի անուն",
    nameEn: "New Stage Name",
    growthRequired: 5,  // Պահանջվող արդյունավետ աճ
    emoji: "🌱"
}
```

## Ինչպես ավելացնել մարտահրավեր

Բույսի `challenges` զանգվածում ավելացրեք նոր մարտահրավեր:

```javascript
{
    id: "challenge_id",
    textHy: "Մարտահրավերի տեքստը հայերեն",
    textEn: "Challenge text in English",
    condition: (plant, env) => {
        // Վերադարձրեք true, եթե պայմանը կատարված է
        return plant.health > 80;
    }
}
```

## Ինչպես փոխել ջրի սպառումը

Փոխեք `dailyWaterConsumption` արժեքը `js/plants.js`-ում համապատասխան բույսի համար:

```javascript
dailyWaterConsumption: 15  // Օրական 15% ջրի սպառում
```

## Ինչպես փոխել growth duration-ը

Փոխեք յուրաքանչյուր փուլի `growthRequired` արժեքը `js/plants.js`-ում:

```javascript
stages: [
    {
        id: 1,
        growthRequired: 3  // 3 արդյունավետ աճի օր է պահանջվում
    },
    // ...
]
```

## Ինչպես է աշխատում Demo Mode-ը

Demo Mode-ը թույլ է տալիս արագ անցնել օրերը՝ սեղմելով «Հաջորդ օր» կոճակը։

- Demo Mode-ը չի փոխում համակարգչի իրական ամսաթիվը
- Մեկ սեղմում = մեկ ամբողջ վիրտուալ օրվա հաշվարկ
- Կարող եք ակտիվացնել/անջատել այն `state.demoMode`-ի միջոցով

## Պեղել GitHub Pages-ով (հրապարակել)

Եթե ուզում եք ծանոթացնող կայքի հղում տալ այլոց, կարող եք հրապարակել այս նախագծը GitHub Pages-ով:

1. Ստեղծեք GitHub repository և push արեք ողջ նախագծը (փնջ `main` բրանչ):

```bash
git init
git add .
git commit -m "Initial commit"
git remote add origin https://github.com/<your-user>/<repo>.git
git push -u origin main
```

2. Այս ռեպոյում արդեն ավելացված է GitHub Actions workflow (`.github/workflows/deploy-pages.yml`), որը ավտոմատ publish-կաելու է ձեր կայքն՝ երբ push անեք `main`։

3. Սպասեք մի քանի րոպե, անցեք GitHub repo → Settings → Pages (կամ Pages բաժինը) և տեսեք հրապարակված URL-ն՝ սովորաբար `https://<your-user>.github.io/<repo>/`:

Նշում.
- Եթե ցանկանում եք արտա-ձեռնարկային այլ ելք (օր. `gh-pages` npm փաթեթով), կարող եմ ավելացնեմ նաև այդ տարբերակը։


## Ինչպես է աշխատում իրական ժամանակի հաշվարկը

Իրական ռեժիմում մեկ սիմուլյացիոն օրը համապատասխանում է մեկ իրական օրացուցային օրվան։

- Օրը սկսվում է 00:00-ին
- Համակարգը ամեն րոպե ստուգում է՝ արդյոք նոր օր է սկսվել
- Եթե օգտատերը փակել է կայքը, անցած օրերը չեն կորչում
- Վերադարձի պահին համակարգը մշակում է բոլոր չմշակված օրերը

## Ինչպես է ատախատում localStorage-ը

Տվյալները պահպանվում են `virtualGreenhouseState` key-ի տակ:

```javascript
{
    simulationStartDate: "2026-09-21",
    simulationDay: 1,
    lastProcessedDate: "2026-09-21",
    lastProcessedTimestamp: 1726900000000,
    demoMode: false,
    greenhouseTemperature: 24,
    dayNightState: "day",
    plants: [],
    plots: [...],
    storage: {...}
}
```

## Տեխնոլոգիաներ

- HTML5
- CSS3
- JavaScript ES6+
- Three.js (CDN)

## Հիմնական աճի բանաձև

```
DailyGrowth = GrowthMultiplier

որտեղ՝
- Օպտիմալ ջերմաստիճան + Օպտիմալ ջուր = 1.00
- Մեկ ոչ օպտիմալ պայման = 0.50
- Երկու ոչ օպտիմալ պայման = 0.25
- Վտանգավոր պայման = 0
```

## Հիմնական կանոններ

1. Իրական ժամանակը և Demo Mode-ը տարբեր են
2. Իրական օրացուցային նոր օրը սկսվում է 00:00-ին
3. «Հաջորդ օր» կոճակը գործում է միայն Demo Mode-ում
4. Նույն օրը երբեք չի մշակվում երկու անգամ
5. Կայքը փակ լինելու դեպքում անցած օրերը չեն կորչում
6. Բույսի տնկման օրը և բույսի աճի օրերը հաշվարկվում են առաձին
7. Simulation Day-ը և Effective Growth Day-ը նույնը չեն
8. Աճը կախված է ջերմաստիճանից և ջրից
9. Աճը և առողջությունը երկու առաձին ցուցանիշներ են
10. Բույսը հասունանում է միայն 4-րդ փուլին հասնելուց հետո

## Հասանելի ընդլայնումներ

Նախագիծը կառուցված է այնպես, որ հետագայում հնարավոր լինի ավելացնել՝

- Իրական 3D բույսերի մոդելներ
- Պարարտանյութ
- Հողի խոնավության սենսոր
- Օդի խոնավություն
- CO₂
- Ավտոմատ ոռոգում
- Հիվանդություններ
- Վնասատուներ
- Եղանակային պայմաններ
- Տարբեր ջերմոցներ
- Օգտատերերի հաշիվներ
- Backend/database
- Leaderboard
- Ուսուցողական առաջադրանքներ
- Բույսերի ավելի բարդ աճի ալգորիթմներ

## License

Այս նախագիծը ստեղծվել է կրթական նպատակներով՝ ՀԱԱՀ Վանաձոր մասնաճյուղի համար։
