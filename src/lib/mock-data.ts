import {
  build2GisStopUrl,
  computeModeScores,
  estimateCrowdLevel,
  getCrowdMeta,
  getTrafficMeta,
  normalizeBusNumber,
  pickContextBadge,
  sortRoutesByMode,
} from "./almaty-scoring";
import {
  CrowdStatus,
  JolMode,
  PlaceItem,
  RouteCandidate,
  RouteStep,
  SavedPlace,
} from "./types";

export const DEFAULT_SAVED_PLACES: SavedPlace[] = [
  {
    id: "saved_home",
    icon: "🏠",
    name: "Дом",
    address: "ул. Жандосова, 58",
    lat: 43.22561,
    lng: 76.899412,
  },
  {
    id: "saved_uni",
    icon: "🎓",
    name: "Универ",
    address: "КазНУ им. аль-Фараби, пр. аль-Фараби 71",
    lat: 43.222015,
    lng: 76.922526,
  },
  {
    id: "saved_mega",
    icon: "🛍",
    name: "MEGA",
    address: "MEGA Center Alma-Ata, ул. Розыбакиева 247А",
    lat: 43.201675,
    lng: 76.892684,
  },
  {
    id: "saved_arbat",
    icon: "☕️",
    name: "Арбат",
    address: "ул. Жибек Жолы, 100",
    lat: 43.261529,
    lng: 76.941208,
  },
];

// Популярные узловые точки старта строго внутри Алматы
export const ALMATY_START_HUBS: PlaceItem[] = [
  {
    id: "hub_abay_rozybakieva",
    name: "Абая / Розыбакиева",
    address: "Бостандыкский район",
    lat: 43.238949,
    lng: 76.889709,
  },
  {
    id: "hub_abay_dostyk",
    name: "Абая / Достык",
    address: "Дворец Республики",
    lat: 43.24228,
    lng: 76.95715,
  },
  {
    id: "hub_arbat",
    name: "Арбат / Жибек Жолы",
    address: "Алмалинский район",
    lat: 43.261529,
    lng: 76.941208,
  },
  {
    id: "hub_abay_baitursynova",
    name: "Абая / Байтурсынова",
    address: "ст. м. Байконыр",
    lat: 43.24002,
    lng: 76.92779,
  },
  {
    id: "hub_sairan",
    name: "Автовокзал Сайран",
    address: "ул. Толе би / пр. Отеген батыра",
    lat: 43.24392,
    lng: 76.85995,
  },
  {
    id: "hub_orbita",
    name: "мкр. Орбита-1",
    address: "ул. Мустафина / пр. аль-Фараби",
    lat: 43.19815,
    lng: 76.88284,
  },
  {
    id: "hub_sayakhat",
    name: "Саяхат",
    address: "пр. Райымбека / пр. Суюнбая",
    lat: 43.27411,
    lng: 76.95224,
  },
  {
    id: "hub_almaty2",
    name: "Вокзал Алматы-2",
    address: "пр. Абылай хана, 1",
    lat: 43.273585,
    lng: 76.939652,
  },
];

interface MockPlaceRecord extends PlaceItem {
  keywords: string[];
}

export const ALMATY_MOCK_PLACES: MockPlaceRecord[] = [
  {
    id: "almaty_dostyk_plaza",
    name: "Dostyk Plaza",
    address: "мкр. Самал-2, 111",
    lat: 43.233452,
    lng: 76.956589,
    keywords: ["достык", "плаза", "dostyk", "plaza", "самал", "трц"],
  },
  {
    id: "almaty_mega_rozybakieva",
    name: "MEGA Center Alma-Ata",
    address: "ул. Розыбакиева, 247А",
    lat: 43.201675,
    lng: 76.892684,
    keywords: ["мега", "mega", "розыбакиева", "трц"],
  },
  {
    id: "almaty_mega_park",
    name: "MEGA Park",
    address: "ул. Макатаева, 127/1",
    lat: 43.264312,
    lng: 76.929354,
    keywords: ["мега парк", "mega park", "макатаева", "сейфуллина"],
  },
  {
    id: "almaty_esentai_mall",
    name: "Esentai Mall",
    address: "пр. аль-Фараби, 77/8",
    lat: 43.218394,
    lng: 76.927789,
    keywords: ["есентай", "esentai", "аль-фараби", "фараби"],
  },
  {
    id: "almaty_arbat",
    name: "Арбат",
    address: "ул. Жибек Жолы, 100",
    lat: 43.261529,
    lng: 76.941208,
    keywords: ["арбат", "arbat", "жибек жолы", "цум", "центр"],
  },
  {
    id: "almaty_kbtu",
    name: "КБТУ",
    address: "ул. Толе би, 59",
    lat: 43.255459,
    lng: 76.943214,
    keywords: ["кбту", "kbtu", "толе би", "астана", "универ"],
  },
  {
    id: "almaty_kaznu",
    name: "КазНУ им. аль-Фараби",
    address: "пр. аль-Фараби, 71",
    lat: 43.222015,
    lng: 76.922526,
    keywords: ["казну", "kaznu", "тимирязева", "фараби", "универ"],
  },
  {
    id: "almaty_satbayev",
    name: "Satbayev University",
    address: "ул. Сатпаева, 22",
    lat: 43.236781,
    lng: 76.931792,
    keywords: ["политех", "сатпаев", "satbayev", "байтурсынова", "универ"],
  },
  {
    id: "almaty_green_bazaar",
    name: "Зелёный базар",
    address: "ул. Жибек Жолы, 53",
    lat: 43.263844,
    lng: 76.956202,
    keywords: ["зеленый", "зелёный", "базар", "кок базар", "жибек"],
  },
  {
    id: "almaty_atakent",
    name: "Атакент",
    address: "ул. Тимирязева, 42",
    lat: 43.227193,
    lng: 76.906834,
    keywords: ["атакент", "atakent", "тимирязева", "выставка"],
  },
  {
    id: "almaty_nurly_tau",
    name: "БЦ Нурлы Тау",
    address: "пр. аль-Фараби, 19",
    lat: 43.229492,
    lng: 76.945718,
    keywords: ["нурлы тау", "nurly tau", "бц", "офис", "желтоксан"],
  },
  {
    id: "almaty_first_president_park",
    name: "Парк Первого Президента",
    address: "пр. Дулати / пр. аль-Фараби",
    lat: 43.194127,
    lng: 76.885732,
    keywords: ["парк", "президента", "дулати", "навои", "фараби"],
  },
  {
    id: "almaty_forum",
    name: "ТРЦ Forum",
    address: "пр. Сейфуллина, 617",
    lat: 43.233708,
    lng: 76.935604,
    keywords: ["форум", "forum", "сейфуллина", "тимирязева", "трц"],
  },
  {
    id: "almaty_almaty2",
    name: "Вокзал Алматы-2",
    address: "пр. Абылай хана, 1",
    lat: 43.273585,
    lng: 76.939652,
    keywords: ["вокзал", "алматы-2", "алматы 2", "абылай", "поезд"],
  },
  {
    id: "almaty_airport",
    name: "Аэропорт Алматы",
    address: "ул. Майлина, 2",
    lat: 43.352072,
    lng: 77.040508,
    keywords: ["аэропорт", "airport", "майлина", "вылет"],
  },
  {
    id: "almaty_koktobe",
    name: "Кок-Тобе (канатная дорога)",
    address: "пр. Достык, 104Б",
    lat: 43.243519,
    lng: 76.959221,
    keywords: ["кок тобе", "кок-тобе", "koktobe", "дворец республики", "достык"],
  },
];

export function searchMockAlmatyPlaces(query: string): PlaceItem[] {
  const q = query.trim().toLowerCase();
  if (q.length < 2) return [];

  const matched = ALMATY_MOCK_PLACES.filter((place) => {
    return (
      place.name.toLowerCase().includes(q) ||
      place.address.toLowerCase().includes(q) ||
      place.keywords.some((kw) => kw.includes(q) || q.includes(kw))
    );
  });

  if (matched.length > 0) {
    return matched.slice(0, 5).map(({ id, name, address, lat, lng }) => ({
      id,
      name,
      address,
      lat,
      lng,
    }));
  }

  // Если введён произвольный алматинский адрес в демо-режиме — возвращаем аккуратную точку в центре Алматы
  return [
    {
      id: `demo_custom_${encodeURIComponent(q)}`,
      name: query.trim(),
      address: "Алматы (демо-геокодинг)",
      lat: 43.2412,
      lng: 76.9286,
    },
  ];
}

interface DemoRouteBlueprint {
  id: string;
  busNumbers: string[];
  totalMinutes: number;
  walkToFirstStopMin: number;
  walkEndMin: number;
  walkTotalMin: number;
  transfers: number;
  trafficRatio: number;
  firstStopName: string;
  firstStopLat: number;
  firstStopLng: number;
  modeHints: Record<JolMode, string>;
  modeWhys: Record<JolMode, string>;
  buildSteps: (destName: string, tone: RouteStep["tone"]) => RouteStep[];
}

const DEMO_BLUEPRINTS: DemoRouteBlueprint[] = [
  {
    id: "demo_route_79",
    busNumbers: ["79"],
    totalMinutes: 23,
    walkToFirstStopMin: 2,
    walkEndMin: 3,
    walkTotalMin: 5,
    transfers: 0,
    trafficRatio: 1.07,
    firstStopName: "пр. Абая / ул. Гагарина",
    firstStopLat: 43.239812,
    firstStopLng: 76.892415,
    modeHints: {
      no_walk: "Пройти 2 мин через переход — зато прямой без пересадок",
      no_traffic: "Перейди дорогу (2 мин) — выделенная полоса без заторов",
      less_crowd: "Едет быстро по чистой полосе, но в салоне бывает тесновато",
    },
    modeWhys: {
      no_walk:
        "Всего на минуту дальше ближайшей остановки, зато 0 пересадок и стабильный график по пр. Абая.",
      no_traffic:
        "Переход на южную сторону пр. Абая занимает 2 минуты, но экономит до 10 минут за счёт выделенной автобусной полосы.",
      less_crowd:
        "№79 — самый быстрый вариант по трафику, но на участке Абая часто собирает плотный салон.",
    },
    buildSteps: (destName, tone) => [
      {
        type: "walk",
        title: "Дойди до ост. пр. Абая / ул. Гагарина",
        meta: "160 м • 2 мин пешком (через переход)",
        minutes: 2,
      },
      {
        type: "bus",
        busNumber: "79",
        title: "Автобус №79 от «пр. Абая / ул. Гагарина»",
        meta: `В пути ~18 мин • Выход: рядом с «${destName}»`,
        tone,
        minutes: 18,
      },
      {
        type: "exit",
        title: `Дойди до «${destName}»`,
        meta: "230 м • 3 мин пешком",
        minutes: 3,
      },
    ],
  },
  {
    id: "demo_route_63_12",
    busNumbers: ["63", "12"],
    totalMinutes: 29,
    walkToFirstStopMin: 1,
    walkEndMin: 2,
    walkTotalMin: 5,
    transfers: 1,
    trafficRatio: 1.24,
    firstStopName: "Абая / Розыбакиева",
    firstStopLat: 43.238949,
    firstStopLng: 76.889709,
    modeHints: {
      no_walk: "Остановка прямо у выхода (1 мин) — сразу уезжаешь",
      no_traffic: "Посадка за 1 мин, но на участке Сейфуллина сейчас плотно",
      less_crowd: "Удобно садиться сразу, однако №12 часто идёт плотным салоном",
    },
    modeWhys: {
      no_walk:
        "Не нужно идти 5–6 минут пешком до дальней магистрали: садишься на №63 за 1 минуту прямо здесь, дальше короткая пересадка на №12.",
      no_traffic:
        "Минимальная ходьба на старте, но из-за 1 пересадки и плотного участка перед центром выйдет на 6 минут дольше №79.",
      less_crowd:
        "Хорош для короткой ходьбы, но связка №63 → №12 популярна в деловом центре и редко бывает совсем свободной.",
    },
    buildSteps: (destName, tone) => [
      {
        type: "walk",
        title: "Дойди до ост. Абая / Розыбакиева",
        meta: "75 м • 1 мин пешком",
        minutes: 1,
      },
      {
        type: "bus",
        busNumber: "63",
        title: "Автобус №63 от «Абая / Розыбакиева»",
        meta: "В пути ~11 мин • Выход: пр. Сейфуллина",
        tone,
        minutes: 11,
      },
      {
        type: "transfer",
        title: "Пересадка на ост. пр. Сейфуллина",
        meta: "120 м • 2 мин пешком",
        minutes: 2,
      },
      {
        type: "bus",
        busNumber: "12",
        title: "Автобус №12 от «пр. Сейфуллина»",
        meta: `В пути ~13 мин • Выход: рядом с «${destName}»`,
        tone,
        minutes: 13,
      },
      {
        type: "exit",
        title: `Дойди до «${destName}»`,
        meta: "160 м • 2 мин пешком",
        minutes: 2,
      },
    ],
  },
  {
    id: "demo_route_120",
    busNumbers: ["120"],
    totalMinutes: 27,
    walkToFirstStopMin: 3,
    walkEndMin: 3,
    walkTotalMin: 6,
    transfers: 0,
    trafficRatio: 1.14,
    firstStopName: "ул. Сатпаева / Розыбакиева",
    firstStopLat: 43.23561,
    firstStopLng: 76.89021,
    modeHints: {
      no_walk: "3 мин до Сатпаева — без пересадок и спокойный салон",
      no_traffic: "Свободный ход по Сатпаева + самая низкая загрузка салона",
      less_crowd: "Обычно заметно свободнее других — часто есть сидячие места",
    },
    modeWhys: {
      no_walk:
        "Придётся пройти 3 минуты вниз до ул. Сатпаева, зато прямой маршрут с редкой давкой и без лишних пересадок.",
      no_traffic:
        "Идёт по параллельной ул. Сатпаева с ровным движением — хорошая альтернатива, если на Абая затор.",
      less_crowd:
        "По базе Алматы маршрут №120 загружен заметно слабее №79 и №118 — оптимальный выбор, если хочется ехать спокойно.",
    },
    buildSteps: (destName, tone) => [
      {
        type: "walk",
        title: "Дойди до ост. ул. Сатпаева / Розыбакиева",
        meta: "240 м • 3 мин пешком",
        minutes: 3,
      },
      {
        type: "bus",
        busNumber: "120",
        title: "Автобус №120 от «ул. Сатпаева / Розыбакиева»",
        meta: `В пути ~21 мин • Выход: рядом с «${destName}»`,
        tone,
        minutes: 21,
      },
      {
        type: "exit",
        title: `Дойди до «${destName}»`,
        meta: "220 м • 3 мин пешком",
        minutes: 3,
      },
    ],
  },
  {
    id: "demo_route_118",
    busNumbers: ["118"],
    totalMinutes: 34,
    walkToFirstStopMin: 6,
    walkEndMin: 2,
    walkTotalMin: 8,
    transfers: 0,
    trafficRatio: 1.56,
    firstStopName: "ТРЦ ADK / ул. Сатпаева",
    firstStopLat: 43.233105,
    firstStopLng: 76.882412,
    modeHints: {
      no_walk: "6 мин идти до остановки — 2GIS любит его, но далеко идти",
      no_traffic: "Стоит на загруженном участке магистрали (+10 мин пробки)",
      less_crowd: "Хронически плотный маршрут + долгий подход до остановки",
    },
    modeWhys: {
      no_walk:
        "Классический вариант из 2GIS ради 0 пересадок, но JOL понизил его из-за 6 минут ходьбы до первой остановки.",
      no_traffic:
        "На этом направлении сейчас плотная пробка: даже без пересадок потеряешь около 10 минут в потоке.",
      less_crowd:
        "№118 регулярно приходит переполненным, к тому же до посадки идти 6 минут.",
    },
    buildSteps: (destName, tone) => [
      {
        type: "walk",
        title: "Дойди до ост. ТРЦ ADK / ул. Сатпаева",
        meta: "490 м • 6 мин пешком",
        minutes: 6,
      },
      {
        type: "bus",
        busNumber: "118",
        title: "Автобус №118 от «ТРЦ ADK / ул. Сатпаева»",
        meta: `В пути ~26 мин • Выход: рядом с «${destName}»`,
        tone,
        minutes: 26,
      },
      {
        type: "exit",
        title: `Дойди до «${destName}»`,
        meta: "170 м • 2 мин пешком",
        minutes: 2,
      },
    ],
  },
];

export function getDemoBannerAdvice(
  mode: JolMode,
  destName: string,
  topRoute?: RouteCandidate
): string {
  if (mode === "no_walk") {
    if (topRoute && topRoute.busNumbers[0] === "63") {
      return `Не топай 6 мин до ADK: садись прямо здесь на №63 → №12 (1 мин пешком) и спокойно доедешь до «${destName}».`;
    }
    return `Минимум ходьбы: ближайшая посадка на №${topRoute?.busNumbers.join(" → №") ?? "63"} всего в ${topRoute?.walkToFirstStopMin ?? 1} мин от тебя.`;
  }
  if (mode === "no_traffic") {
    return `Перейди дорогу за 2 мин на №79: идёт по чистой полосе без пробок и привезёт в «${destName}» за 23 мин.`;
  }
  return `Выбирай №120 — по базе Алматы салон заметно свободнее, чем в №79 и №118, а идти всего 3 мин.`;
}

export function getDemoRoutes(
  destinationName: string,
  mode: JolMode,
  userCrowdOverrides: Record<string, CrowdStatus> = {}
): {
  routes: RouteCandidate[];
  allRoutes: RouteCandidate[];
  bannerAdvice: string;
} {
  const destLabel = destinationName.trim() || "Dostyk Plaza";

  const built: RouteCandidate[] = DEMO_BLUEPRINTS.map((bp) => {
    const rideMin = Math.max(3, bp.totalMinutes - bp.walkTotalMin);
    const trafficMeta = getTrafficMeta(bp.trafficRatio, rideMin);
    const crowdLevel = estimateCrowdLevel(bp.busNumbers, userCrowdOverrides);
    const hasOverride = bp.busNumbers.some((b) =>
      Boolean(userCrowdOverrides[normalizeBusNumber(b)])
    );
    const crowdMeta = getCrowdMeta(crowdLevel, hasOverride);
    const scoresByMode = computeModeScores({
      walkToFirstStopMin: bp.walkToFirstStopMin,
      walkTotalMin: bp.walkTotalMin,
      trafficRatio: bp.trafficRatio,
      crowdLevel,
      totalMinutes: bp.totalMinutes,
    });
    const badgeInfo = pickContextBadge({
      walkToFirstStopMin: bp.walkToFirstStopMin,
      trafficTone: trafficMeta.tone,
      crowdStatus: crowdMeta.status,
    });

    return {
      id: bp.id,
      busNumbers: bp.busNumbers,
      badge: badgeInfo.badge,
      badgeTone: badgeInfo.badgeTone,
      totalMinutes: bp.totalMinutes,
      walkToFirstStopMin: bp.walkToFirstStopMin,
      walkEndMin: bp.walkEndMin,
      walkTotalMin: bp.walkTotalMin,
      transfers: bp.transfers,
      trafficRatio: bp.trafficRatio,
      trafficTone: trafficMeta.tone,
      trafficLabel: trafficMeta.label,
      crowdLevel,
      crowdStatus: crowdMeta.status,
      crowdLabel: crowdMeta.label,
      firstStopName: bp.firstStopName,
      firstStopLat: bp.firstStopLat,
      firstStopLng: bp.firstStopLng,
      twoGisUrl: build2GisStopUrl(
        bp.firstStopLat,
        bp.firstStopLng,
        bp.firstStopName
      ),
      score: scoresByMode[mode],
      scoresByMode,
      tags: [badgeInfo.badge, trafficMeta.label, crowdMeta.label],
      hint: bp.modeHints[mode],
      why: bp.modeWhys[mode],
      modeHints: bp.modeHints,
      modeWhys: bp.modeWhys,
      steps: bp.buildSteps(destLabel, trafficMeta.tone),
    };
  });

  const sorted = sortRoutesByMode(built, mode);
  const top3 = sorted.slice(0, 3);

  return {
    routes: top3,
    allRoutes: sorted,
    bannerAdvice: getDemoBannerAdvice(mode, destLabel, top3[0]),
  };
}
