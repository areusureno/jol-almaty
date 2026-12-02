"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertCircle, RefreshCw } from "lucide-react";
import { AddPlaceSheet } from "@/components/AddPlaceSheet";
import { AiAdviceBanner } from "@/components/AiAdviceBanner";
import { HeaderBar } from "@/components/HeaderBar";
import { ModeSwitcher } from "@/components/ModeSwitcher";
import { OriginPickerSheet } from "@/components/OriginPickerSheet";
import { RouteCard, RouteCardSkeleton } from "@/components/RouteCard";
import { RouteDetailSheet } from "@/components/RouteDetailSheet";
import { SavedPlacesStrip } from "@/components/SavedPlacesStrip";
import { SearchBox } from "@/components/SearchBox";
import {
  buildLocalBannerAdvice,
  extractActiveCrowdOverrides,
  formatAlmatyHourRange,
  getAlmatyHour,
  normalizeBusNumber,
  rescoreRouteWithCrowd,
  sortRoutesByMode,
} from "@/lib/almaty-scoring";
import {
  ALMATY_MOCK_PLACES,
  DEFAULT_SAVED_PLACES,
  getDemoBannerAdvice,
} from "@/lib/mock-data";
import {
  ALMATY_DEFAULT_COORDS,
  getTelegramWebApp,
  getUserLocation,
  initTelegramApp,
  storageGet,
  storageSet,
  syncTelegramTheme,
  triggerHaptic,
} from "@/lib/telegram";
import {
  Coordinates,
  CrowdStatus,
  CrowdVoteStore,
  GeocodeApiResponse,
  GpsLocationStatus,
  JolMode,
  PlaceItem,
  RouteCandidate,
  RoutesApiResponse,
  SavedPlace,
  ThemeMode,
} from "@/lib/types";

const INITIAL_DESTINATION: PlaceItem = {
  id: ALMATY_MOCK_PLACES[0].id,
  name: ALMATY_MOCK_PLACES[0].name,
  address: ALMATY_MOCK_PLACES[0].address,
  lat: ALMATY_MOCK_PLACES[0].lat,
  lng: ALMATY_MOCK_PLACES[0].lng,
};

const STORAGE_KEYS = {
  theme: "theme_v1",
  savedPlaces: "saved_places_v1",
  crowdVotes: "crowd_votes_v1",
  lastMode: "mode_v1",
  manualOrigin: "manual_origin_v1",
} as const;

export default function JolAlmatyPage() {
  const [theme, setTheme] = useState<ThemeMode>("dark");
  const [origin, setOrigin] = useState<Coordinates>(ALMATY_DEFAULT_COORDS);
  const [originLabel, setOriginLabel] = useState("Абая / Розыбакиева");
  const [isLocating, setIsLocating] = useState(true);
  const [locationStatus, setLocationStatus] =
    useState<GpsLocationStatus>("unavailable");
  const [isOriginSheetOpen, setIsOriginSheetOpen] = useState(false);

  const [savedPlaces, setSavedPlaces] =
    useState<SavedPlace[]>(DEFAULT_SAVED_PLACES);
  const [destination, setDestination] =
    useState<PlaceItem>(INITIAL_DESTINATION);
  const [mode, setMode] = useState<JolMode>("no_traffic");

  const [allRoutes, setAllRoutes] = useState<RouteCandidate[]>([]);
  const [bannerAdvice, setBannerAdvice] = useState("");
  const [isLoadingRoutes, setIsLoadingRoutes] = useState(true);
  const [isRefreshingAdvice, setIsRefreshingAdvice] = useState(false);
  const [routesError, setRoutesError] = useState<string | null>(null);
  const [isDemo, setIsDemo] = useState(false);

  const [crowdVotes, setCrowdVotes] = useState<CrowdVoteStore>({});
  const [selectedRouteId, setSelectedRouteId] = useState<string | null>(null);
  const [isAddSheetOpen, setIsAddSheetOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState<number | null>(null);
  const [isHydrated, setIsHydrated] = useState(false);

  const toastTimerRef = useRef<number | null>(null);
  const routeAbortRef = useRef<AbortController | null>(null);
  const adviceAbortRef = useRef<AbortController | null>(null);
  const adviceCacheRef = useRef<
    Map<
      string,
      {
        bannerAdvice: string;
        hints: Record<string, string>;
        whys: Record<string, string>;
      }
    >
  >(new Map());

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 2600);
  }, []);

  // Обновляем часы на клиенте (без SSR hydration mismatch)
  useEffect(() => {
    const initialTick = window.setTimeout(() => setNowMs(Date.now()), 0);
    const interval = window.setInterval(() => setNowMs(Date.now()), 30000);
    return () => {
      window.clearTimeout(initialTick);
      window.clearInterval(interval);
    };
  }, []);

  const activeCrowdOverrides = useMemo(
    () =>
      nowMs ? extractActiveCrowdOverrides(crowdVotes, new Date(nowMs)) : {},
    [crowdVotes, nowMs]
  );

  // Все маршруты отсортированы под активный режим (с актуальными hint/why)
  const sortedRoutes = useMemo(
    () => sortRoutesByMode(allRoutes, mode),
    [allRoutes, mode]
  );

  // Топ-3 маршрута с учётом активного режима
  const top3Routes = useMemo(() => sortedRoutes.slice(0, 3), [sortedRoutes]);

  const selectedRoute = useMemo(
    () =>
      selectedRouteId
        ? sortedRoutes.find((r) => r.id === selectedRouteId) ?? null
        : null,
    [sortedRoutes, selectedRouteId]
  );

  // Применяем тему к <html> и Telegram WebApp header/bg
  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    syncTelegramTheme(theme);
  }, [theme]);

  // Загрузка геолокации и обратный геокодинг (строго внутри Алматы)
  const refreshLocation = useCallback(
    async (silent = false, fallbackSavedOrigin: PlaceItem | null = null) => {
      setIsLocating(true);
      try {
        const loc = await getUserLocation(!silent);
        setLocationStatus(loc.status);

        if (loc.status === "gps_ok") {
          setOrigin(loc.coords);
          const res = await fetch("/api/geocode", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(loc.coords),
          });
          if (res.ok) {
            const data = (await res.json()) as GeocodeApiResponse;
            if (data.label) setOriginLabel(data.label);
            if (typeof data.isDemo === "boolean") setIsDemo(data.isDemo);
          }
          if (!silent) {
            showToast("Локация в Алматы обновлена по GPS");
          }
          return;
        }

        // Если GPS не внутри Алматы или отключён — сохраняем ручную точку старта (если была) или центр Алматы
        if (fallbackSavedOrigin) {
          setOrigin({
            lat: fallbackSavedOrigin.lat,
            lng: fallbackSavedOrigin.lng,
          });
          setOriginLabel(fallbackSavedOrigin.name);
          setLocationStatus(
            loc.status === "outside_almaty" ? "outside_almaty" : "manual"
          );
        } else {
          setOrigin(ALMATY_DEFAULT_COORDS);
          setOriginLabel("Абая / Розыбакиева");
        }

        if (loc.status === "outside_almaty") {
          showToast("Ты за городом — выбери точку старта внутри Алматы");
        } else if (!silent) {
          showToast(
            loc.status === "denied"
              ? "Нет доступа к GPS — выбери старт вручную сверху"
              : "GPS не определился — выбери старт в Алматы"
          );
        }
      } catch {
        if (!silent) showToast("Не удалось обновить геолокацию");
      } finally {
        setIsLocating(false);
      }
    },
    [showToast]
  );

  // Первичная инициализация из Telegram CloudStorage / localStorage
  useEffect(() => {
    let active = true;
    async function bootstrap() {
      const tg = getTelegramWebApp();
      const isInsideTelegram = Boolean(tg?.initData);
      const defaultTheme: ThemeMode =
        isInsideTelegram && tg?.colorScheme === "light" ? "light" : "dark";

      const [storedTheme, storedPlaces, storedVotes, storedMode, storedOrigin] =
        await Promise.all([
          storageGet<ThemeMode>(STORAGE_KEYS.theme, defaultTheme),
          storageGet<SavedPlace[]>(
            STORAGE_KEYS.savedPlaces,
            DEFAULT_SAVED_PLACES
          ),
          storageGet<CrowdVoteStore>(STORAGE_KEYS.crowdVotes, {}),
          storageGet<JolMode>(STORAGE_KEYS.lastMode, "no_traffic"),
          storageGet<PlaceItem | null>(STORAGE_KEYS.manualOrigin, null),
        ]);

      if (!active) return;

      setTheme(storedTheme);
      initTelegramApp(storedTheme);

      if (Array.isArray(storedPlaces) && storedPlaces.length > 0) {
        setSavedPlaces(storedPlaces);
      }
      if (storedVotes && typeof storedVotes === "object") {
        setCrowdVotes(storedVotes);
      }
      if (
        storedMode === "no_walk" ||
        storedMode === "no_traffic" ||
        storedMode === "less_crowd"
      ) {
        setMode(storedMode);
      }
      setIsHydrated(true);
      await refreshLocation(true, storedOrigin);
    }

    bootstrap();
    return () => {
      active = false;
    };
  }, [refreshLocation]);

  // Запрос маршрутов при изменении origin или destination
  const fetchRoutes = useCallback(
    async (
      currentOrigin: Coordinates,
      currentDest: PlaceItem,
      currentMode: JolMode,
      overrides: Record<string, CrowdStatus>
    ) => {
      routeAbortRef.current?.abort();
      adviceAbortRef.current?.abort();
      const controller = new AbortController();
      routeAbortRef.current = controller;

      setIsLoadingRoutes(true);
      setRoutesError(null);
      adviceCacheRef.current.clear();

      try {
        const res = await fetch("/api/routes", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            origin: currentOrigin,
            destination: { lat: currentDest.lat, lng: currentDest.lng },
            destinationName: currentDest.name,
            mode: currentMode,
            userCrowdOverrides: overrides,
          }),
          signal: controller.signal,
        });

        const data = (await res.json()) as RoutesApiResponse;
        if (!res.ok) {
          throw new Error(data.error || "Ошибка расчёта маршрутов");
        }

        const fullList =
          data.allRoutes && data.allRoutes.length > 0
            ? data.allRoutes
            : data.routes ?? [];

        setAllRoutes(fullList);
        setIsDemo(Boolean(data.isDemo));
        const resolvedAdvice =
          data.bannerAdvice ||
          buildLocalBannerAdvice(fullList, currentMode, currentDest.name);
        setBannerAdvice(resolvedAdvice);

        // Кэшируем совет для текущего режима
        const hints: Record<string, string> = {};
        const whys: Record<string, string> = {};
        for (const r of data.routes ?? []) {
          hints[r.id] = r.hint;
          whys[r.id] = r.why;
        }
        adviceCacheRef.current.set(`${currentDest.id}:${currentMode}`, {
          bannerAdvice: resolvedAdvice,
          hints,
          whys,
        });
      } catch (err: unknown) {
        if ((err as { name?: string })?.name === "AbortError") return;
        setRoutesError(
          "Не удалось построить маршруты. Проверь сеть и попробуй ещё раз."
        );
      } finally {
        if (!controller.signal.aborted) {
          setIsLoadingRoutes(false);
        }
      }
    },
    []
  );

  // Реф на актуальные mode и overrides, чтобы смена режима не перезапускала полный fetchRoutes
  const modeRef = useRef(mode);
  const overridesRef = useRef(activeCrowdOverrides);

  useEffect(() => {
    modeRef.current = mode;
    overridesRef.current = activeCrowdOverrides;
  }, [mode, activeCrowdOverrides]);

  useEffect(() => {
    if (!isHydrated || isLocating) return;
    fetchRoutes(origin, destination, modeRef.current, overridesRef.current);
  }, [isHydrated, isLocating, origin, destination, fetchRoutes]);

  // Мгновенное переключение режимов без лагов + фоновое обновление совета ИИ
  const handleModeChange = useCallback(
    (nextMode: JolMode) => {
      setMode(nextMode);
      void storageSet(STORAGE_KEYS.lastMode, nextMode);

      if (allRoutes.length === 0) return;

      const sorted = sortRoutesByMode(allRoutes, nextMode);
      const top3 = sorted.slice(0, 3);

      // В демо-режиме мгновенно отдаём готовый совет под выбранный режим
      if (isDemo) {
        setBannerAdvice(
          getDemoBannerAdvice(nextMode, destination.name, top3[0])
        );
        return;
      }

      const cacheKey = `${destination.id}:${nextMode}`;
      const cached = adviceCacheRef.current.get(cacheKey);
      if (cached) {
        setBannerAdvice(cached.bannerAdvice);
        setAllRoutes((prev) =>
          prev.map((r) => ({
            ...r,
            hint: cached.hints[r.id] ?? r.hint,
            why: cached.whys[r.id] ?? r.why,
          }))
        );
        return;
      }

      // Мгновенный локальный совет, пока Gemini 2.5 Flash отвечает в фоне
      setBannerAdvice(buildLocalBannerAdvice(top3, nextMode, destination.name));

      adviceAbortRef.current?.abort();
      const controller = new AbortController();
      adviceAbortRef.current = controller;
      setIsRefreshingAdvice(true);

      fetch("/api/routes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          adviceOnly: true,
          existingRoutes: top3,
          destinationName: destination.name,
          mode: nextMode,
        }),
        signal: controller.signal,
      })
        .then((res) => (res.ok ? (res.json() as Promise<RoutesApiResponse>) : null))
        .then((data) => {
          if (!data || controller.signal.aborted) return;
          if (data.bannerAdvice) {
            setBannerAdvice(data.bannerAdvice);
          }
          const hints: Record<string, string> = {};
          const whys: Record<string, string> = {};
          for (const r of data.routes ?? []) {
            hints[r.id] = r.hint;
            whys[r.id] = r.why;
          }
          adviceCacheRef.current.set(cacheKey, {
            bannerAdvice:
              data.bannerAdvice ||
              buildLocalBannerAdvice(top3, nextMode, destination.name),
            hints,
            whys,
          });
          setAllRoutes((prev) =>
            prev.map((r) => ({
              ...r,
              hint: hints[r.id] ?? r.hint,
              why: whys[r.id] ?? r.why,
            }))
          );
        })
        .catch(() => {
          // Оставляем мгновенный локальный совет
        })
        .finally(() => {
          if (!controller.signal.aborted) {
            setIsRefreshingAdvice(false);
          }
        });
    },
    [allRoutes, destination.id, destination.name, isDemo]
  );

  // Голосование за заполненность салона в 1 тап
  const handleVoteCrowd = useCallback(
    (busNumbers: string[], status: CrowdStatus) => {
      const hour = getAlmatyHour();
      const nextStore: CrowdVoteStore = { ...crowdVotes };
      const validBuses = busNumbers.filter((b) => b !== "Пешком");

      for (const bus of validBuses) {
        const clean = normalizeBusNumber(bus);
        if (clean) {
          nextStore[clean] = { status, hour, updatedAt: Date.now() };
        }
      }

      setCrowdVotes(nextStore);
      void storageSet(STORAGE_KEYS.crowdVotes, nextStore);

      const nextOverrides = extractActiveCrowdOverrides(nextStore);
      setAllRoutes((prev) =>
        prev.map((r) => rescoreRouteWithCrowd(r, nextOverrides, mode))
      );

      const labelMap: Record<CrowdStatus, string> = {
        free: "Свободно",
        norm: "Норм",
        packed: "Битком",
      };
      const busLabel = validBuses.map((b) => `№${b}`).join(", ");
      showToast(
        `${busLabel}: «${labelMap[status]}» на ${formatAlmatyHourRange(hour)}`
      );
    },
    [crowdVotes, mode, showToast]
  );

  // Сохранение и удаление любимых точек
  const handleSavePlace = useCallback(
    (place: SavedPlace) => {
      const next = [...savedPlaces, place];
      setSavedPlaces(next);
      void storageSet(STORAGE_KEYS.savedPlaces, next);
      setDestination(place);
      showToast(`Точка «${place.icon} ${place.name}» сохранена`);
    },
    [savedPlaces, showToast]
  );

  const handleDeletePlace = useCallback(
    (id: string) => {
      const target = savedPlaces.find((p) => p.id === id);
      const next = savedPlaces.filter((p) => p.id !== id);
      setSavedPlaces(next);
      void storageSet(STORAGE_KEYS.savedPlaces, next);
      if (target) {
        showToast(`Точка «${target.name}» удалена`);
      }
    },
    [savedPlaces, showToast]
  );

  const handleToggleTheme = useCallback(() => {
    triggerHaptic("light");
    setTheme((prev) => {
      const next: ThemeMode = prev === "dark" ? "light" : "dark";
      void storageSet(STORAGE_KEYS.theme, next);
      return next;
    });
  }, []);

  const handleSelectManualOrigin = useCallback(
    (place: PlaceItem) => {
      setOrigin({ lat: place.lat, lng: place.lng });
      setOriginLabel(place.name);
      setLocationStatus("manual");
      void storageSet(STORAGE_KEYS.manualOrigin, place);
      showToast(`Старт: ${place.name}`);
    },
    [showToast]
  );

  // Поддержка Telegram BackButton и Escape для закрытия шторок
  useEffect(() => {
    const anySheetOpen =
      isOriginSheetOpen || isAddSheetOpen || selectedRouteId !== null;
    const handleCloseTopSheet = () => {
      if (selectedRouteId !== null) setSelectedRouteId(null);
      else if (isAddSheetOpen) setIsAddSheetOpen(false);
      else if (isOriginSheetOpen) setIsOriginSheetOpen(false);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && anySheetOpen) {
        handleCloseTopSheet();
      }
    };
    window.addEventListener("keydown", handleKeyDown);

    const tg = getTelegramWebApp();
    if (tg?.BackButton) {
      if (anySheetOpen) {
        tg.BackButton.show();
        tg.BackButton.onClick(handleCloseTopSheet);
      } else {
        tg.BackButton.hide();
      }
    }

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      if (tg?.BackButton) {
        tg.BackButton.offClick(handleCloseTopSheet);
      }
    };
  }, [isOriginSheetOpen, isAddSheetOpen, selectedRouteId]);

  const activeSavedId = savedPlaces.some((p) => p.id === destination.id)
    ? destination.id
    : null;

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[460px] flex-col gap-3.5 px-4 pt-3 pb-10">
      {/* 1. Top Bar: GPS / точка старта внутри Алматы + тема */}
      <HeaderBar
        originLabel={originLabel}
        isLocating={isLocating}
        locationStatus={locationStatus}
        isDemo={isDemo}
        theme={theme}
        onOpenOriginPicker={() => {
          triggerHaptic("light");
          setIsOriginSheetOpen(true);
        }}
        onToggleTheme={handleToggleTheme}
      />

      {/* 2. Поиск места назначения */}
      <SearchBox
        selectedDestination={destination}
        savedPlaces={savedPlaces}
        onSelectPlace={(place) => setDestination(place)}
        onDemoDetected={(demoFlag) => {
          if (demoFlag) setIsDemo(true);
        }}
      />

      {/* 3. Горизонтальная лента любимых точек */}
      <SavedPlacesStrip
        places={savedPlaces}
        activePlaceId={activeSavedId}
        onSelectPlace={(place) => setDestination(place)}
        onOpenAddSheet={() => setIsAddSheetOpen(true)}
      />

      {/* 4. Переключатель 3 режимов */}
      <ModeSwitcher mode={mode} onChange={handleModeChange} />

      {/* 5. Блок «Совет ИИ» */}
      <AiAdviceBanner
        advice={bannerAdvice}
        destinationName={destination.name}
        isLoading={isLoadingRoutes}
        isRefreshingAdvice={isRefreshingAdvice}
      />

      {/* 6. Топ-3 карточки маршрутов */}
      <section aria-label="Топ-3 маршрута" className="flex flex-col gap-2.5">
        <div className="flex items-center justify-between gap-2 px-1">
          <span className="shrink-0 whitespace-nowrap text-[11px] font-semibold tracking-[0.05em] text-[var(--text-tertiary)] uppercase">
            Топ-3 автобуса
          </span>
          <span className="truncate text-right text-[11px] text-[var(--text-tertiary)]">
            {mode === "no_walk"
              ? "Минимум ходьбы"
              : mode === "no_traffic"
                ? "Чистые полосы"
                : "Свободный салон"}
          </span>
        </div>

        {isLoadingRoutes ? (
          <>
            <RouteCardSkeleton />
            <RouteCardSkeleton />
            <RouteCardSkeleton />
          </>
        ) : routesError ? (
          <div className="flex flex-col items-center gap-3 rounded-[20px] border border-[var(--border)] bg-[var(--surface)] px-5 py-8 text-center">
            <AlertCircle className="h-6 w-6 text-amber-500" />
            <p className="text-[13px] text-[var(--text-secondary)]">
              {routesError}
            </p>
            <button
              type="button"
              onClick={() =>
                void fetchRoutes(origin, destination, mode, activeCrowdOverrides)
              }
              className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-[12px] font-semibold transition-transform active:scale-95"
              style={{
                backgroundColor: "var(--cta-bg)",
                color: "var(--cta-text)",
              }}
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Повторить
            </button>
          </div>
        ) : top3Routes.length === 0 ? (
          <div className="rounded-[20px] border border-[var(--border)] bg-[var(--surface)] px-5 py-8 text-center">
            <p className="text-[13px] font-medium text-[var(--text-primary)]">
              Автобусных маршрутов сейчас не найдено
            </p>
            <p className="mt-1 text-[12px] text-[var(--text-tertiary)]">
              Попробуй выбрать ближайший ориентир или перекрёсток Алматы
            </p>
          </div>
        ) : (
          top3Routes.map((route, idx) => (
            <RouteCard
              key={route.id}
              route={route}
              isTop={idx === 0}
              nowMs={nowMs}
              onSelect={(r) => setSelectedRouteId(r.id)}
            />
          ))
        )}
      </section>

      {/* Bottom Sheet #0: Выбор точки старта строго внутри Алматы */}
      <OriginPickerSheet
        isOpen={isOriginSheetOpen}
        currentLabel={originLabel}
        locationStatus={locationStatus}
        isLocating={isLocating}
        savedPlaces={savedPlaces}
        onClose={() => setIsOriginSheetOpen(false)}
        onSelectOrigin={handleSelectManualOrigin}
        onUseGps={() => void refreshLocation(false)}
      />

      {/* Bottom Sheet #1: Добавить / удалить любимую точку */}
      <AddPlaceSheet
        isOpen={isAddSheetOpen}
        savedPlaces={savedPlaces}
        onClose={() => setIsAddSheetOpen(false)}
        onSavePlace={handleSavePlace}
        onDeletePlace={handleDeletePlace}
      />

      {/* Bottom Sheet #2: Детали маршрута + голосование + 2GIS */}
      <RouteDetailSheet
        route={selectedRoute}
        nowMs={nowMs}
        activeCrowdOverrides={activeCrowdOverrides}
        onClose={() => setSelectedRouteId(null)}
        onVoteCrowd={handleVoteCrowd}
      />

      {/* Toast-уведомления */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="animate-toast-in fixed bottom-6 left-1/2 z-[60] w-max max-w-[calc(100vw-32px)] rounded-full border border-white/10 px-4 py-2 text-center text-[12px] font-medium shadow-[0_12px_32px_rgba(0,0,0,0.45)]"
          style={{
            backgroundColor: "var(--toast-bg)",
            color: "var(--toast-text)",
          }}
        >
          {toastMessage}
        </div>
      )}
    </main>
  );
}
