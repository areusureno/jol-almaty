import { Coordinates, GpsLocationStatus, ThemeMode } from "./types";

interface TelegramHapticFeedback {
  impactOccurred: (
    style: "light" | "medium" | "heavy" | "rigid" | "soft"
  ) => void;
  notificationOccurred: (type: "error" | "success" | "warning") => void;
  selectionChanged: () => void;
}

interface TelegramCloudStorage {
  getItem: (
    key: string,
    callback: (err: Error | string | null, value?: string) => void
  ) => void;
  setItem: (
    key: string,
    value: string,
    callback?: (err: Error | string | null, stored?: boolean) => void
  ) => void;
}

interface TelegramBackButton {
  show: () => void;
  hide: () => void;
  onClick: (cb: () => void) => void;
  offClick: (cb: () => void) => void;
}

export interface TelegramWebApp {
  ready: () => void;
  expand: () => void;
  initData?: string;
  colorScheme?: "dark" | "light";
  isVersionAtLeast?: (version: string) => boolean;
  setHeaderColor?: (color: string) => void;
  setBackgroundColor?: (color: string) => void;
  setBottomBarColor?: (color: string) => void;
  openLink?: (url: string, options?: { try_instant_view?: boolean }) => void;
  HapticFeedback?: TelegramHapticFeedback;
  CloudStorage?: TelegramCloudStorage;
  BackButton?: TelegramBackButton;
}

declare global {
  interface Window {
    Telegram?: {
      WebApp?: TelegramWebApp;
    };
  }
}

// Дефолтная точка (центр Алматы: Абая / Розыбакиева) на случай отказа GPS или теста на ПК
export const ALMATY_DEFAULT_COORDS: Coordinates = {
  lat: 43.238949,
  lng: 76.889709,
};

// Границы города Алматы (строго внутри города, без пригородов)
export const ALMATY_CITY_BOUNDS = {
  south: 43.13,
  north: 43.38,
  west: 76.76,
  east: 77.08,
} as const;

export function isInsideAlmaty(coords: Coordinates): boolean {
  return (
    coords.lat >= ALMATY_CITY_BOUNDS.south &&
    coords.lat <= ALMATY_CITY_BOUNDS.north &&
    coords.lng >= ALMATY_CITY_BOUNDS.west &&
    coords.lng <= ALMATY_CITY_BOUNDS.east
  );
}

export function getTelegramWebApp(): TelegramWebApp | null {
  if (typeof window === "undefined") return null;
  return window.Telegram?.WebApp ?? null;
}

export function initTelegramApp(theme: ThemeMode = "dark"): void {
  const tg = getTelegramWebApp();
  if (!tg) return;
  try {
    tg.ready();
    tg.expand();
    const bg = theme === "dark" ? "#09090B" : "#F5F5F7";
    tg.setHeaderColor?.(bg);
    tg.setBackgroundColor?.(bg);
    tg.setBottomBarColor?.(bg);
  } catch {
    // ignore outside TMA
  }
}

export function syncTelegramTheme(theme: ThemeMode): void {
  const tg = getTelegramWebApp();
  if (!tg) return;
  try {
    const bg = theme === "dark" ? "#09090B" : "#F5F5F7";
    tg.setHeaderColor?.(bg);
    tg.setBackgroundColor?.(bg);
    tg.setBottomBarColor?.(bg);
  } catch {
    // ignore outside TMA
  }
}

export function triggerHaptic(
  style: "light" | "medium" | "selection" = "light"
): void {
  const tg = getTelegramWebApp();
  if (!tg?.HapticFeedback) return;
  try {
    if (style === "selection") {
      tg.HapticFeedback.selectionChanged();
    } else {
      tg.HapticFeedback.impactOccurred(style);
    }
  } catch {
    // ignore
  }
}

export function openExternalLink(url: string): void {
  const tg = getTelegramWebApp();
  if (tg?.openLink) {
    tg.openLink(url);
  } else if (typeof window !== "undefined") {
    window.open(url, "_blank", "noopener,noreferrer");
  }
}

export async function storageGet<T>(key: string, fallback: T): Promise<T> {
  const tg = getTelegramWebApp();
  if (tg?.CloudStorage && tg.isVersionAtLeast?.("6.9")) {
    return new Promise((resolve) => {
      try {
        tg.CloudStorage!.getItem(key, (err, value) => {
          if (err || !value) return resolve(fallback);
          try {
            resolve(JSON.parse(value) as T);
          } catch {
            resolve(fallback);
          }
        });
      } catch {
        resolve(fallback);
      }
    });
  }
  if (typeof window !== "undefined") {
    try {
      const raw = window.localStorage.getItem(`jol_${key}`);
      return raw ? (JSON.parse(raw) as T) : fallback;
    } catch {
      return fallback;
    }
  }
  return fallback;
}

export async function storageSet<T>(key: string, value: T): Promise<void> {
  const serialized = JSON.stringify(value);
  const tg = getTelegramWebApp();
  if (tg?.CloudStorage && tg.isVersionAtLeast?.("6.9")) {
    return new Promise((resolve) => {
      try {
        tg.CloudStorage!.setItem(key, serialized, () => resolve());
      } catch {
        resolve();
      }
    });
  }
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(`jol_${key}`, serialized);
    } catch {
      // ignore quota
    }
  }
}

/**
 * Надёжное получение GPS строго внутри Алматы:
 * проверяет границы города и возвращает честный статус (gps_ok / outside_almaty / denied / unavailable).
 */
export async function getUserLocation(fresh = false): Promise<{
  coords: Coordinates;
  isFallback: boolean;
  status: Exclude<GpsLocationStatus, "manual">;
}> {
  if (typeof window === "undefined" || !navigator.geolocation) {
    return {
      coords: ALMATY_DEFAULT_COORDS,
      isFallback: true,
      status: "unavailable",
    };
  }

  const result = await new Promise<
    | { ok: true; coords: Coordinates }
    | { ok: false; reason: "denied" | "unavailable" }
  >((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (pos) =>
        resolve({
          ok: true,
          coords: { lat: pos.coords.latitude, lng: pos.coords.longitude },
        }),
      (err) =>
        resolve({
          ok: false,
          reason: err.code === 1 ? "denied" : "unavailable",
        }),
      {
        enableHighAccuracy: true,
        timeout: 9000,
        maximumAge: fresh ? 0 : 15000,
      }
    );
  });

  if (!result.ok) {
    return {
      coords: ALMATY_DEFAULT_COORDS,
      isFallback: true,
      status: result.reason,
    };
  }

  if (!isInsideAlmaty(result.coords)) {
    return {
      coords: ALMATY_DEFAULT_COORDS,
      isFallback: true,
      status: "outside_almaty",
    };
  }

  return {
    coords: result.coords,
    isFallback: false,
    status: "gps_ok",
  };
}
