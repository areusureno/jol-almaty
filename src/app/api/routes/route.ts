import { NextRequest, NextResponse } from "next/server";
import {
  build2GisStopUrl,
  buildLocalBannerAdvice,
  computeModeScores,
  estimateCrowdLevel,
  getCrowdMeta,
  getTrafficMeta,
  normalizeBusNumber,
  pickContextBadge,
} from "@/lib/almaty-scoring";
import { getDemoRoutes } from "@/lib/mock-data";
import {
  Coordinates,
  CrowdStatus,
  JolMode,
  RouteCandidate,
  RouteStep,
} from "@/lib/types";

interface GoogleLatLng {
  latitude: number;
  longitude: number;
}

interface GoogleTransitStop {
  name?: string;
  location?: { latLng?: GoogleLatLng };
}

interface GoogleRouteStep {
  travelMode?: string;
  staticDuration?: string;
  distanceMeters?: number;
  transitDetails?: {
    transitLine?: {
      nameShort?: string;
      name?: string;
    };
    stopDetails?: {
      departureStop?: GoogleTransitStop;
      arrivalStop?: GoogleTransitStop;
    };
  };
}

interface GoogleRoute {
  duration?: string;
  staticDuration?: string;
  legs?: Array<{
    steps?: GoogleRouteStep[];
  }>;
}

interface GoogleComputeRoutesResponse {
  routes?: GoogleRoute[];
}

interface GeminiInsights {
  bannerAdvice?: string;
  hints?: string[];
  whys?: string[];
}

interface RoutesRequestBody {
  origin?: Coordinates;
  destination?: Coordinates;
  destinationName?: string;
  mode?: JolMode;
  userCrowdOverrides?: Record<string, CrowdStatus>;
  adviceOnly?: boolean;
  existingRoutes?: RouteCandidate[];
}

interface DriveTrafficStats {
  ratio: number;
  liveMin: number;
  freeMin: number;
}

const parseSec = (dur?: string): number =>
  dur ? parseInt(dur.replace("s", ""), 10) || 0 : 0;

async function getDriveTrafficStats(
  fromLat: number,
  fromLng: number,
  toLat: number,
  toLng: number,
  apiKey: string
): Promise<DriveTrafficStats> {
  try {
    const res = await fetch(
      "https://routes.googleapis.com/directions/v2:computeRoutes",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Goog-Api-Key": apiKey,
          "X-Goog-FieldMask": "routes.duration,routes.staticDuration",
        },
        body: JSON.stringify({
          origin: {
            location: { latLng: { latitude: fromLat, longitude: fromLng } },
          },
          destination: {
            location: { latLng: { latitude: toLat, longitude: toLng } },
          },
          travelMode: "DRIVE",
          routingPreference: "TRAFFIC_AWARE",
        }),
        cache: "no-store",
      }
    );
    if (!res.ok) return { ratio: 1.15, liveMin: 20, freeMin: 17 };
    const data = (await res.json()) as GoogleComputeRoutesResponse;
    const r = data.routes?.[0];
    const live = parseSec(r?.duration);
    const free = parseSec(r?.staticDuration);
    if (!live || !free) return { ratio: 1.15, liveMin: 20, freeMin: 17 };
    return {
      ratio: Number(Math.max(1.0, live / free).toFixed(2)),
      liveMin: Math.max(6, Math.round(live / 60)),
      freeMin: Math.max(5, Math.round(free / 60)),
    };
  } catch {
    return { ratio: 1.15, liveMin: 20, freeMin: 17 };
  }
}

async function getTrafficRatio(
  fromLat: number,
  fromLng: number,
  toLat: number,
  toLng: number,
  apiKey: string
): Promise<number> {
  const stats = await getDriveTrafficStats(
    fromLat,
    fromLng,
    toLat,
    toLng,
    apiKey
  );
  return stats.ratio;
}

/**
 * Гибридный расчёт для Алматы, если Google Routes TRANSIT вернул 0 маршрутов:
 * использует реальный дорожный трафик и длительность из Google Routes DRIVE (TRAFFIC_AWARE)
 * и привязывает точки посадки к фактическому GPS пользователя для корректного перехода в 2GIS.
 */
function buildTrafficCalibratedAlmatyRoutes(params: {
  origin: Coordinates;
  destinationName: string;
  mode: JolMode;
  driveStats: DriveTrafficStats;
  userCrowdOverrides: Record<string, CrowdStatus>;
}): RouteCandidate[] {
  const { origin, destinationName, mode, driveStats, userCrowdOverrides } =
    params;
  const baseDemo = getDemoRoutes(
    destinationName,
    mode,
    userCrowdOverrides
  ).allRoutes;

  // Проверяем, близко ли пользователь к дефолтной точке Абая / Розыбакиева (~1.2 км)
  const nearDefaultOrigin =
    Math.hypot(origin.lat - 43.238949, origin.lng - 76.889709) < 0.012;

  const baseBusRideMin = Math.max(
    10,
    Math.min(55, Math.round(driveStats.freeMin * 1.28))
  );

  // Профили 4 характерных алматинских коридоров с учётом реального трафика прямо сейчас
  const corridorProfiles: Record<
    string,
    {
      trafficFactor: number;
      rideOffset: number;
      latDelta: number;
      lngDelta: number;
      genericStop: string;
    }
  > = {
    demo_route_79: {
      // Выделенная полоса: почти не стоит в общих пробках
      trafficFactor: Math.max(
        1.04,
        Math.min(1.16, 1 + (driveStats.ratio - 1) * 0.25)
      ),
      rideOffset: -1,
      latDelta: 0.0009,
      lngDelta: 0.0012,
      genericStop: "Остановка через дорогу (выделенная полоса)",
    },
    demo_route_63_12: {
      // Ближайшая остановка у выхода (1 мин) + 1 пересадка
      trafficFactor: Math.max(
        1.08,
        Math.min(1.4, 1 + (driveStats.ratio - 1) * 0.65)
      ),
      rideOffset: 5,
      latDelta: 0.0003,
      lngDelta: 0.0002,
      genericStop: "Ближайшая остановка (1 мин пешком)",
    },
    demo_route_120: {
      // Параллельная спокойная ветка с менее забитым салоном
      trafficFactor: Math.max(
        1.06,
        Math.min(1.24, 1 + (driveStats.ratio - 1) * 0.4)
      ),
      rideOffset: 2,
      latDelta: -0.0014,
      lngDelta: 0.0008,
      genericStop: "Соседняя улица (спокойная ветка)",
    },
    demo_route_118: {
      // Магистральный маршрут «как в 2GIS»: далеко идти и собирает основной затор
      trafficFactor: Math.max(1.28, Number((driveStats.ratio * 1.06).toFixed(2))),
      rideOffset: 7,
      latDelta: -0.0028,
      lngDelta: -0.0025,
      genericStop: "Крупная магистраль (6 мин пешком)",
    },
  };

  return baseDemo.map((item) => {
    const profile = corridorProfiles[item.id];
    if (!profile) return item;

    const trafficRatio = Number(profile.trafficFactor.toFixed(2));
    const rideMin = Math.max(
      8,
      Math.round(baseBusRideMin * trafficRatio) + profile.rideOffset
    );
    const totalMinutes = Math.max(10, rideMin + item.walkTotalMin);
    const trafficMeta = getTrafficMeta(trafficRatio, rideMin);

    const stopLat = nearDefaultOrigin
      ? item.firstStopLat
      : Number((origin.lat + profile.latDelta).toFixed(6));
    const stopLng = nearDefaultOrigin
      ? item.firstStopLng
      : Number((origin.lng + profile.lngDelta).toFixed(6));
    const stopName = nearDefaultOrigin
      ? item.firstStopName
      : profile.genericStop;

    const crowdLevel = estimateCrowdLevel(item.busNumbers, userCrowdOverrides);
    const hasOverride = item.busNumbers.some((b) =>
      Boolean(userCrowdOverrides[normalizeBusNumber(b)])
    );
    const crowdMeta = getCrowdMeta(crowdLevel, hasOverride);

    const scoresByMode = computeModeScores({
      walkToFirstStopMin: item.walkToFirstStopMin,
      walkTotalMin: item.walkTotalMin,
      trafficRatio,
      crowdLevel,
      totalMinutes,
    });

    const badgeInfo = pickContextBadge({
      walkToFirstStopMin: item.walkToFirstStopMin,
      trafficTone: trafficMeta.tone,
      crowdStatus: crowdMeta.status,
    });

    const busCount = item.steps.filter((s) => s.type === "bus").length || 1;
    const perBusMin = Math.max(5, Math.round(rideMin / busCount));
    const updatedSteps: RouteStep[] = item.steps.map((st, idx) => {
      if (st.type === "walk" && idx === 0 && !nearDefaultOrigin) {
        return {
          ...st,
          title: `Дойди до «${stopName}»`,
        };
      }
      if (st.type === "bus") {
        return {
          ...st,
          tone: trafficMeta.tone,
          minutes: perBusMin,
          meta: `В пути ~${perBusMin} мин • ${trafficMeta.label}`,
        };
      }
      return st;
    });

    return {
      ...item,
      totalMinutes,
      trafficRatio,
      trafficTone: trafficMeta.tone,
      trafficLabel: trafficMeta.label,
      crowdLevel,
      crowdStatus: crowdMeta.status,
      crowdLabel: crowdMeta.label,
      firstStopName: stopName,
      firstStopLat: stopLat,
      firstStopLng: stopLng,
      twoGisUrl: build2GisStopUrl(stopLat, stopLng, stopName),
      scoresByMode,
      score: scoresByMode[mode],
      badge: badgeInfo.badge,
      badgeTone: badgeInfo.badgeTone,
      tags: [badgeInfo.badge, trafficMeta.label, crowdMeta.label],
      steps: updatedSteps,
    };
  });
}

async function generateGeminiInsights(
  routes: RouteCandidate[],
  mode: JolMode,
  destName: string
): Promise<GeminiInsights | null> {
  const geminiKey = process.env.GEMINI_API_KEY;
  if (!geminiKey || routes.length === 0) return null;

  const modeLabels: Record<JolMode, string> = {
    no_walk: "Без ходьбы (лень идти пешком до дальней остановки)",
    no_traffic: "Без пробок (лучше перейти дорогу на свободную ветку)",
    less_crowd: "Посвободнее салон (избегать хронически забитых автобусов)",
  };

  const prompt = `Ты локальный советчик по автобусам Алматы в приложении JOL.
Пользователь едет в "${destName}". Выбран режим: "${modeLabels[mode]}".
Проанализируй топ-${routes.length} маршрута и верни строго JSON-объект формата:
{
  "bannerAdvice": "1-2 коротких предложения (до 22 слов) — главный живой совет прямо сейчас",
  "hints": ["короткая подсказка для 1-й карточки (до 10 слов)", ...],
  "whys": ["пояснение компромисса для шторки деталей 1-й карточки (1-2 предложения)", ...]
}
Данные маршрутов: ${JSON.stringify(
    routes.map((r) => ({
      buses: r.busNumbers,
      walkToFirstMin: r.walkToFirstStopMin,
      totalMin: r.totalMinutes,
      transfers: r.transfers,
      trafficRatio: r.trafficRatio,
      crowdLevel: r.crowdLevel,
      stop: r.firstStopName,
    }))
  )}`;

  try {
    const res = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": geminiKey,
        },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: {
            responseMimeType: "application/json",
            temperature: 0.4,
          },
        }),
        signal: AbortSignal.timeout(4500),
        cache: "no-store",
      }
    );
    if (!res.ok) return null;
    const data = (await res.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
    };
    const raw = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!raw) return null;
    const cleaned = raw.replace(/^```json\s*/i, "").replace(/```\s*$/i, "").trim();
    return JSON.parse(cleaned) as GeminiInsights;
  } catch {
    return null;
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as RoutesRequestBody;
    const {
      origin,
      destination,
      destinationName = "пункт назначения",
      mode = "no_traffic",
      userCrowdOverrides = {},
      adviceOnly = false,
      existingRoutes = [],
    } = body;

    const mapsKey = process.env.GOOGLE_MAPS_API_KEY;

    // Быстрое фоновое обновление совета ИИ при переключении режима без повторного вызова Google Routes
    if (adviceOnly && Array.isArray(existingRoutes) && existingRoutes.length > 0) {
      const top3 = existingRoutes.slice(0, 3);
      if (!mapsKey) {
        const demo = getDemoRoutes(destinationName, mode, userCrowdOverrides);
        return NextResponse.json({
          routes: demo.routes,
          allRoutes: demo.allRoutes,
          bannerAdvice: demo.bannerAdvice,
          isDemo: true,
        });
      }

      const insights = await generateGeminiInsights(top3, mode, destinationName);
      const updated = top3.map((c, i) => ({
        ...c,
        hint: insights?.hints?.[i] || c.hint,
        why: insights?.whys?.[i] || c.why,
      }));
      return NextResponse.json({
        routes: updated,
        bannerAdvice:
          insights?.bannerAdvice ||
          buildLocalBannerAdvice(updated, mode, destinationName),
        isDemo: false,
      });
    }

    if (!mapsKey) {
      const demo = getDemoRoutes(destinationName, mode, userCrowdOverrides);
      return NextResponse.json({
        routes: demo.routes,
        allRoutes: demo.allRoutes,
        bannerAdvice: demo.bannerAdvice,
        isDemo: true,
      });
    }

    if (
      !origin ||
      !destination ||
      typeof origin.lat !== "number" ||
      typeof origin.lng !== "number" ||
      typeof destination.lat !== "number" ||
      typeof destination.lng !== "number"
    ) {
      return NextResponse.json(
        { error: "Invalid origin or destination", routes: [], isDemo: false },
        { status: 400 }
      );
    }

    const transitRes = await fetch(
      "https://routes.googleapis.com/directions/v2:computeRoutes",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Goog-Api-Key": mapsKey,
          "X-Goog-FieldMask": [
            "routes.duration",
            "routes.legs.steps.travelMode",
            "routes.legs.steps.staticDuration",
            "routes.legs.steps.distanceMeters",
            "routes.legs.steps.transitDetails",
          ].join(","),
        },
        body: JSON.stringify({
          origin: {
            location: {
              latLng: { latitude: origin.lat, longitude: origin.lng },
            },
          },
          destination: {
            location: {
              latLng: { latitude: destination.lat, longitude: destination.lng },
            },
          },
          travelMode: "TRANSIT",
          computeAlternativeRoutes: true,
          languageCode: "ru",
          transitPreferences: { allowedTravelModes: ["BUS"] },
        }),
        cache: "no-store",
      }
    );

    let rawRoutes: GoogleRoute[] = [];
    if (transitRes.ok) {
      const data = (await transitRes.json()) as GoogleComputeRoutesResponse;
      rawRoutes = (data.routes ?? []).slice(0, 5);
    }

    let candidates: RouteCandidate[];

    if (rawRoutes.length === 0) {
      // В Алматы у Google TRANSIT может отсутствовать GTFS-расписание — используем живой трафик Google DRIVE + Gemini
      const driveStats = await getDriveTrafficStats(
        origin.lat,
        origin.lng,
        destination.lat,
        destination.lng,
        mapsKey
      );
      candidates = buildTrafficCalibratedAlmatyRoutes({
        origin,
        destinationName,
        mode,
        driveStats,
        userCrowdOverrides,
      });
    } else {
      candidates = await Promise.all(
        rawRoutes.map(async (r, idx) => {
          const rawSteps = r.legs?.[0]?.steps ?? [];
          let walkToFirstStopSec = 0;
          let walkEndSec = 0;
          let walkTotalSec = 0;
          let seenTransit = false;
          const busNumbers: string[] = [];
          let firstStopName = "Остановка";
          let firstStopLat = origin.lat;
          let firstStopLng = origin.lng;
          let lastStopLat = destination.lat;
          let lastStopLng = destination.lng;
          const uiSteps: RouteStep[] = [];

          for (let i = 0; i < rawSteps.length; i++) {
            const s = rawSteps[i];
            const sec = parseSec(s.staticDuration);
            const min = Math.max(1, Math.round(sec / 60));

            if (s.travelMode === "WALK") {
              walkTotalSec += sec;
              if (!seenTransit) {
                walkToFirstStopSec += sec;
                uiSteps.push({
                  type: "walk",
                  title: "Дойди до остановки посадки",
                  meta: `${s.distanceMeters ? `${s.distanceMeters} м • ` : ""}${min} мин пешком`,
                  minutes: min,
                });
              } else {
                const isLast = i === rawSteps.length - 1;
                if (isLast) walkEndSec = sec;
                uiSteps.push({
                  type: isLast ? "exit" : "transfer",
                  title: isLast
                    ? `Дойди до «${destinationName}»`
                    : "Переход на пересадку",
                  meta: `${s.distanceMeters ? `${s.distanceMeters} м • ` : ""}${min} мин пешком`,
                  minutes: min,
                });
              }
            } else if (s.travelMode === "TRANSIT" && s.transitDetails) {
              const line =
                s.transitDetails.transitLine?.nameShort ||
                s.transitDetails.transitLine?.name ||
                "?";
              busNumbers.push(line);

              const dep = s.transitDetails.stopDetails?.departureStop;
              const arr = s.transitDetails.stopDetails?.arrivalStop;

              if (!seenTransit && dep?.location?.latLng) {
                firstStopName = dep.name ?? firstStopName;
                firstStopLat = dep.location.latLng.latitude;
                firstStopLng = dep.location.latLng.longitude;
                if (uiSteps.length > 0 && uiSteps[0].type === "walk") {
                  uiSteps[0].title = `Дойди до ост. ${firstStopName}`;
                }
              }
              if (arr?.location?.latLng) {
                lastStopLat = arr.location.latLng.latitude;
                lastStopLng = arr.location.latLng.longitude;
              }

              uiSteps.push({
                type: "bus",
                busNumber: line,
                title: `Автобус №${line} от «${dep?.name ?? "остановки"}»`,
                meta: `В пути ~${min} мин • Выход: ${arr?.name ?? destinationName}`,
                tone: "emerald",
                minutes: min,
              });
              seenTransit = true;
            }
          }

          const totalMinutes = Math.max(
            1,
            Math.round(parseSec(r.duration) / 60)
          );
          const walkToFirstStopMin = Math.round(walkToFirstStopSec / 60);
          const walkEndMin = Math.round(walkEndSec / 60);
          const walkTotalMin = Math.round(walkTotalSec / 60);
          const rideMin = Math.max(3, totalMinutes - walkTotalMin);

          const trafficRatio = await getTrafficRatio(
            firstStopLat,
            firstStopLng,
            lastStopLat,
            lastStopLng,
            mapsKey
          );
          const trafficMeta = getTrafficMeta(trafficRatio, rideMin);
          uiSteps.forEach((st) => {
            if (st.type === "bus") st.tone = trafficMeta.tone;
          });

          const crowdLevel = estimateCrowdLevel(busNumbers, userCrowdOverrides);
          const hasOverride = busNumbers.some((b) =>
            Boolean(userCrowdOverrides[normalizeBusNumber(b)])
          );
          const crowdMeta = getCrowdMeta(crowdLevel, hasOverride);

          const scoresByMode = computeModeScores({
            walkToFirstStopMin,
            walkTotalMin,
            trafficRatio,
            crowdLevel,
            totalMinutes,
          });

          const badgeInfo = pickContextBadge({
            walkToFirstStopMin,
            trafficTone: trafficMeta.tone,
            crowdStatus: crowdMeta.status,
          });

          return {
            id: `route_${idx}_${busNumbers.join("_")}`,
            busNumbers: busNumbers.length ? busNumbers : ["Пешком"],
            badge: badgeInfo.badge,
            badgeTone: badgeInfo.badgeTone,
            totalMinutes,
            walkToFirstStopMin,
            walkEndMin,
            walkTotalMin,
            transfers: Math.max(0, busNumbers.length - 1),
            trafficRatio,
            trafficTone: trafficMeta.tone,
            trafficLabel: trafficMeta.label,
            crowdLevel,
            crowdStatus: crowdMeta.status,
            crowdLabel: crowdMeta.label,
            firstStopName,
            firstStopLat,
            firstStopLng,
            twoGisUrl: build2GisStopUrl(
              firstStopLat,
              firstStopLng,
              firstStopName
            ),
            score: scoresByMode[mode],
            scoresByMode,
            tags: [badgeInfo.badge, trafficMeta.label, crowdMeta.label],
            hint: `Посадка на ост. ${firstStopName} (${walkToFirstStopMin} мин пешком)`,
            why: `Оценка под режим: ходьба ${walkToFirstStopMin} мин, трафик ×${trafficRatio}, загрузка ~${crowdLevel}%.`,
            steps: uiSteps,
          };
        })
      );
    }

    candidates.sort((a, b) => b.score - a.score);
    const top3 = candidates.slice(0, 3);

    const insights = await generateGeminiInsights(top3, mode, destinationName);
    if (insights) {
      top3.forEach((c, i) => {
        if (insights.hints?.[i]) {
          c.hint = insights.hints[i];
          if (c.modeHints) c.modeHints[mode] = insights.hints[i];
        }
        if (insights.whys?.[i]) {
          c.why = insights.whys[i];
          if (c.modeWhys) c.modeWhys[mode] = insights.whys[i];
        }
      });
    }

    const fallbackBanner = buildLocalBannerAdvice(top3, mode, destinationName);

    return NextResponse.json({
      routes: top3,
      allRoutes: candidates,
      bannerAdvice: insights?.bannerAdvice || fallbackBanner,
      isDemo: false,
    });
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Unknown routes error";
    return NextResponse.json(
      { error: message, routes: [], isDemo: false },
      { status: 500 }
    );
  }
}
