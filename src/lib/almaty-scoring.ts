import {
  CrowdStatus,
  CrowdVoteStore,
  JolMode,
  RouteCandidate,
  TrafficTone,
} from "./types";

// Базовая репутация загруженности популярных маршрутов Алматы (0..100)
const ALMATY_CROWD_BASE: Record<string, number> = {
  "12": 82,
  "29": 78,
  "32": 88,
  "34": 80,
  "37": 85,
  "38": 92,
  "45": 84,
  "63": 80,
  "65": 92,
  "79": 84,
  "86": 80,
  "92": 89,
  "98": 78,
  "118": 88,
  "120": 58,
  "121": 89,
  "128": 82,
  "201": 86,
  "205": 85,
};

export function normalizeBusNumber(num: string): string {
  return num.replace(/[^\dА-Яа-яA-Za-z]/g, "");
}

export function getAlmatyHour(date = new Date()): number {
  // Алматы — UTC+5 круглый год
  return (date.getUTCHours() + 5) % 24;
}

export function formatAlmatyHourRange(hour = getAlmatyHour()): string {
  const start = String(hour).padStart(2, "0");
  const end = String((hour + 1) % 24).padStart(2, "0");
  return `${start}:00–${end}:00`;
}

export function isAlmatyPeakHour(date = new Date()): boolean {
  const almatyHour = getAlmatyHour(date);
  const almatyDay = new Date(date.getTime() + 5 * 60 * 60 * 1000).getUTCDay();
  if (almatyDay === 0 || almatyDay === 6) return false;
  return (
    (almatyHour >= 7 && almatyHour <= 9) ||
    (almatyHour >= 17 && almatyHour <= 19)
  );
}

export function extractActiveCrowdOverrides(
  store: CrowdVoteStore,
  date = new Date()
): Record<string, CrowdStatus> {
  const currentHour = getAlmatyHour(date);
  const active: Record<string, CrowdStatus> = {};
  for (const [busKey, entry] of Object.entries(store)) {
    if (entry && entry.hour === currentHour) {
      active[normalizeBusNumber(busKey)] = entry.status;
    }
  }
  return active;
}

export function estimateCrowdLevel(
  busNumbers: string[],
  userOverrides: Record<string, CrowdStatus> = {},
  date = new Date()
): number {
  if (busNumbers.length === 0) return 30;
  const peakBonus = isAlmatyPeakHour(date) ? 14 : -12;

  const overrideMap: Record<CrowdStatus, number> = {
    free: 25,
    norm: 58,
    packed: 92,
  };

  const scores = busNumbers.map((num) => {
    const clean = normalizeBusNumber(num);
    if (userOverrides[clean]) return overrideMap[userOverrides[clean]];
    const base = ALMATY_CROWD_BASE[clean] ?? 55;
    return Math.max(15, Math.min(98, base + peakBonus));
  });

  return Math.max(...scores);
}

export function getCrowdMeta(
  crowdLevel: number,
  isUserOverride = false
): { status: CrowdStatus; label: string } {
  const suffix = isUserOverride ? " (твоя отм.)" : "";
  if (crowdLevel <= 45) return { status: "free", label: `Свободнее${suffix}` };
  if (crowdLevel <= 75) return { status: "norm", label: `Обычно норм${suffix}` };
  return { status: "packed", label: `Обычно битком${suffix}` };
}

export function getTrafficMeta(
  trafficRatio: number,
  rideMin: number
): { tone: TrafficTone; label: string } {
  if (trafficRatio <= 1.18) {
    return { tone: "emerald", label: "Чистая полоса" };
  }
  const extraMin = Math.max(2, Math.round(rideMin * (1 - 1 / trafficRatio)));
  if (trafficRatio <= 1.42) {
    return { tone: "amber", label: `Плотно +${extraMin} мин` };
  }
  return { tone: "red", label: `Пробка +${extraMin} мин` };
}

export function build2GisStopUrl(
  lat: number,
  lng: number,
  stopName: string
): string {
  const query = encodeURIComponent(stopName || "Остановка");
  return `https://2gis.kz/almaty/search/${query}?m=${lng.toFixed(6)}%2C${lat.toFixed(6)}%2F17`;
}

export function computeModeScores(params: {
  walkToFirstStopMin: number;
  walkTotalMin: number;
  trafficRatio: number;
  crowdLevel: number;
  totalMinutes: number;
}): Record<JolMode, number> {
  const walkScore = Math.max(
    0,
    100 -
      params.walkToFirstStopMin * 16 -
      Math.max(0, params.walkTotalMin - 8) * 3
  );
  const trafficScore = Math.max(
    0,
    Math.min(100, Math.round(100 - (params.trafficRatio - 1) * 95))
  );
  const crowdScore = Math.max(0, 100 - params.crowdLevel);
  const timeScore = Math.max(
    0,
    100 - Math.max(0, params.totalMinutes - 15) * 1.5
  );

  const calc = (
    wWalk: number,
    wTraffic: number,
    wCrowd: number,
    wTime: number,
    strictWalk = false
  ) => {
    let s = Math.round(
      walkScore * wWalk +
        trafficScore * wTraffic +
        crowdScore * wCrowd +
        timeScore * wTime
    );
    // Жёсткое правило под боль №1: в режиме «Без ходьбы» режем всё, где идти > 3 мин
    if (strictWalk && params.walkToFirstStopMin > 3) {
      s = Math.max(5, s - 28);
    }
    return s;
  };

  return {
    no_walk: calc(0.55, 0.2, 0.1, 0.15, true),
    no_traffic: calc(0.15, 0.55, 0.15, 0.15, false),
    less_crowd: calc(0.15, 0.25, 0.45, 0.15, false),
  };
}

export function pickContextBadge(r: {
  walkToFirstStopMin: number;
  trafficTone: TrafficTone;
  crowdStatus: CrowdStatus;
}): { badge: string; badgeTone: "emerald" | "amber" | "neutral" } {
  if (r.walkToFirstStopMin <= 1) {
    return { badge: "Прямо здесь", badgeTone: "neutral" };
  }
  if (r.trafficTone === "emerald" && r.walkToFirstStopMin <= 3) {
    return { badge: "Чистая ветка", badgeTone: "emerald" };
  }
  if (r.crowdStatus === "free") {
    return { badge: "Свободный салон", badgeTone: "emerald" };
  }
  if (r.walkToFirstStopMin >= 5) {
    return { badge: "Как в 2GIS", badgeTone: "amber" };
  }
  return { badge: "Оптимальный", badgeTone: "neutral" };
}

export function rescoreRouteWithCrowd(
  route: RouteCandidate,
  userOverrides: Record<string, CrowdStatus>,
  activeMode: JolMode
): RouteCandidate {
  const crowdLevel = estimateCrowdLevel(route.busNumbers, userOverrides);
  const hasOverride = route.busNumbers.some((b) =>
    Boolean(userOverrides[normalizeBusNumber(b)])
  );
  const crowdMeta = getCrowdMeta(crowdLevel, hasOverride);
  const scoresByMode = computeModeScores({
    walkToFirstStopMin: route.walkToFirstStopMin,
    walkTotalMin: route.walkTotalMin,
    trafficRatio: route.trafficRatio,
    crowdLevel,
    totalMinutes: route.totalMinutes,
  });
  const badgeInfo = pickContextBadge({
    walkToFirstStopMin: route.walkToFirstStopMin,
    trafficTone: route.trafficTone,
    crowdStatus: crowdMeta.status,
  });

  return {
    ...route,
    crowdLevel,
    crowdStatus: crowdMeta.status,
    crowdLabel: crowdMeta.label,
    scoresByMode,
    score: scoresByMode[activeMode],
    badge: badgeInfo.badge,
    badgeTone: badgeInfo.badgeTone,
    tags: [badgeInfo.badge, route.trafficLabel, crowdMeta.label],
  };
}

export function sortRoutesByMode(
  routes: RouteCandidate[],
  mode: JolMode
): RouteCandidate[] {
  return [...routes]
    .map((r) => ({
      ...r,
      score: r.scoresByMode[mode],
      hint: r.modeHints?.[mode] ?? r.hint,
      why: r.modeWhys?.[mode] ?? r.why,
    }))
    .sort((a, b) => b.score - a.score);
}

export function formatEtaAlmaty(totalMinutes: number, now = new Date()): string {
  const arrival = new Date(now.getTime() + totalMinutes * 60 * 1000);
  try {
    return new Intl.DateTimeFormat("ru-RU", {
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "Asia/Almaty",
    }).format(arrival);
  } catch {
    const h = String((arrival.getUTCHours() + 5) % 24).padStart(2, "0");
    const m = String(arrival.getUTCMinutes()).padStart(2, "0");
    return `${h}:${m}`;
  }
}

export function buildLocalBannerAdvice(
  routes: RouteCandidate[],
  mode: JolMode,
  destName: string
): string {
  const best = routes[0];
  if (!best) {
    return `Подходящих автобусов до «${destName}» сейчас не нашлось.`;
  }
  const busTitle = `№${best.busNumbers.join(" → №")}`;
  if (mode === "no_walk") {
    return best.walkToFirstStopMin <= 2
      ? `Бери ${busTitle} — остановка в ${best.walkToFirstStopMin} мин пешком, не придётся топать до проспекта.`
      : `Ближайший старт на ${busTitle} (${best.walkToFirstStopMin} мин пешком, всего ${best.totalMinutes} мин).`;
  }
  if (mode === "no_traffic") {
    return best.trafficTone === "emerald"
      ? `Лучше пройти ${best.walkToFirstStopMin} мин до ${busTitle}: ветка идёт по чистой полосе (${best.totalMinutes} мин).`
      : `Сейчас самый ровный ход у ${busTitle} — ${best.trafficLabel.toLowerCase()}, в пути ${best.totalMinutes} мин.`;
  }
  return best.crowdStatus === "free"
    ? `На ${busTitle} сейчас заметно свободнее в салоне — комфортно доедешь за ${best.totalMinutes} мин.`
    : `${busTitle} — самый спокойный по загрузке вариант до «${destName}» (~${best.crowdLevel}% салона).`;
}
