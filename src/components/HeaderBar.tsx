"use client";

import { ChevronDown, Loader2, Moon, Sun } from "lucide-react";
import { GpsLocationStatus, ThemeMode } from "@/lib/types";

interface HeaderBarProps {
  originLabel: string;
  isLocating: boolean;
  locationStatus: GpsLocationStatus;
  isDemo: boolean;
  theme: ThemeMode;
  onOpenOriginPicker: () => void;
  onToggleTheme: () => void;
}

export function HeaderBar({
  originLabel,
  isLocating,
  locationStatus,
  isDemo,
  theme,
  onOpenOriginPicker,
  onToggleTheme,
}: HeaderBarProps) {
  const isLiveGps = locationStatus === "gps_ok";
  const isWarning =
    locationStatus === "outside_almaty" ||
    locationStatus === "denied" ||
    locationStatus === "unavailable";

  const statusTag =
    locationStatus === "gps_ok"
      ? "GPS"
      : locationStatus === "manual"
        ? "Старт"
        : locationStatus === "outside_almaty"
          ? "За городом"
          : "Выбрать";

  return (
    <header className="flex items-center justify-between gap-2 pt-1">
      <button
        type="button"
        onClick={onOpenOriginPicker}
        aria-label="Выбрать точку старта в Алматы"
        className="group flex min-w-0 flex-1 items-center gap-2 rounded-full py-1 pl-0.5 pr-1 text-left transition-transform active:scale-[0.985]"
      >
        <span className="relative flex h-2.5 w-2.5 shrink-0 items-center justify-center">
          {isLocating ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-500" />
          ) : isLiveGps ? (
            <>
              <span className="animate-gps-ping absolute inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500/75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
            </>
          ) : isWarning ? (
            <span className="relative inline-flex h-2 w-2 rounded-full bg-amber-500" />
          ) : (
            <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
          )}
        </span>

        <div className="flex min-w-0 items-center gap-1">
          <span className="truncate text-[13px] font-medium tracking-[-0.01em] text-[var(--text-primary)]">
            {originLabel}
          </span>
          <span className="hidden shrink-0 text-[11px] text-[var(--text-tertiary)] min-[360px]:inline">
            • {statusTag}
          </span>
          <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[var(--text-tertiary)] transition-transform group-hover:translate-y-0.5" />
        </div>
      </button>

      <div className="flex shrink-0 items-center gap-1.5">
        {isDemo && (
          <span
            title="Демо-данные Алматы (добавьте GOOGLE_MAPS_API_KEY в .env.local)"
            className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface)] px-1.5 py-0.5 text-[9.5px] font-semibold tracking-[0.03em] text-[var(--text-tertiary)] uppercase"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
            Demo
          </span>
        )}

        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={
            theme === "dark"
              ? "Переключить на светлую тему"
              : "Переключить на тёмную тему"
          }
          className="flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)] text-[var(--text-secondary)] transition-transform hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] active:scale-[0.94]"
        >
          {theme === "dark" ? (
            <Sun className="h-3.5 w-3.5" strokeWidth={1.9} />
          ) : (
            <Moon className="h-3.5 w-3.5" strokeWidth={1.9} />
          )}
        </button>
      </div>
    </header>
  );
}
