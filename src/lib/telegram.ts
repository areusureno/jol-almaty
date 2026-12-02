import { Coordinates, ThemeMode } from "./types";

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
 * Надёжное получение GPS: учитывает известный баг «залипания» LocationManager в TMA на Android,
 * используя стандартный navigator.geolocation с highAccuracy как приоритетный/страхующий канал.
 */
export async function getUserLocation(): Promise<{
  coords: Coordinates;
  isFallback: boolean;
}> {
  if (typeof window === "undefined") {
    return { coords: ALMATY_DEFAULT_COORDS, isFallback: true };
  }

  const fromBrowser = () =>
    new Promise<Coordinates | null>((resolve) => {
      if (!navigator.geolocation) return resolve(null);
      navigator.geolocation.getCurrentPosition(
        (pos) =>
          resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
        () => resolve(null),
        { enableHighAccuracy: true, timeout: 7000, maximumAge: 15000 }
      );
    });

  const browserCoords = await fromBrowser();
  if (browserCoords) {
    return { coords: browserCoords, isFallback: false };
  }

  return { coords: ALMATY_DEFAULT_COORDS, isFallback: true };
}
