"use client";

import { useEffect, useState } from "react";
import {
  AlertTriangle,
  Loader2,
  LocateFixed,
  MapPin,
  Search,
  X,
} from "lucide-react";
import { ALMATY_START_HUBS } from "@/lib/mock-data";
import {
  GpsLocationStatus,
  PlaceItem,
  PlacesApiResponse,
  SavedPlace,
} from "@/lib/types";
import { triggerHaptic } from "@/lib/telegram";

interface OriginPickerSheetProps {
  isOpen: boolean;
  currentLabel: string;
  locationStatus: GpsLocationStatus;
  isLocating: boolean;
  savedPlaces: SavedPlace[];
  onClose: () => void;
  onSelectOrigin: (place: PlaceItem) => void;
  onUseGps: () => void;
}

export function OriginPickerSheet({
  isOpen,
  currentLabel,
  locationStatus,
  isLocating,
  savedPlaces,
  onClose,
  onSelectOrigin,
  onUseGps,
}: OriginPickerSheetProps) {
  if (!isOpen) return null;
  return (
    <OriginPickerSheetContent
      currentLabel={currentLabel}
      locationStatus={locationStatus}
      isLocating={isLocating}
      savedPlaces={savedPlaces}
      onClose={onClose}
      onSelectOrigin={onSelectOrigin}
      onUseGps={onUseGps}
    />
  );
}

function OriginPickerSheetContent({
  currentLabel,
  locationStatus,
  isLocating,
  savedPlaces,
  onClose,
  onSelectOrigin,
  onUseGps,
}: Omit<OriginPickerSheetProps, "isOpen">) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<PlaceItem[]>([]);
  const [isSearching, setIsSearching] = useState(false);

  const trimmed = query.trim();
  const shouldSearch = trimmed.length >= 2;

  useEffect(() => {
    if (!shouldSearch) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setIsSearching(true);
      try {
        const res = await fetch("/api/places", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ query: trimmed }),
          signal: controller.signal,
        });
        if (!res.ok) {
          setResults([]);
          return;
        }
        const data = (await res.json()) as PlacesApiResponse;
        setResults(data.places ?? []);
      } catch (err: unknown) {
        if ((err as { name?: string })?.name !== "AbortError") {
          setResults([]);
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsSearching(false);
        }
      }
    }, 300);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [trimmed, shouldSearch]);

  const visibleResults = shouldSearch ? results : [];
  const showSpinner = shouldSearch && isSearching;

  const handlePick = (place: PlaceItem) => {
    triggerHaptic("selection");
    onSelectOrigin(place);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center"
      role="dialog"
      aria-modal="true"
      aria-label="Выбрать точку старта в Алматы"
    >
      <div
        onClick={onClose}
        className="animate-backdrop-in fixed inset-0 backdrop-blur-[2px]"
        style={{ backgroundColor: "var(--backdrop)" }}
      />

      <div
        className="animate-sheet-up relative z-10 flex max-h-[88dvh] w-full max-w-[460px] flex-col rounded-t-[26px] border-t border-[var(--border-strong)]"
        style={{ backgroundColor: "var(--sheet-bg)" }}
      >
        <div className="flex justify-center pt-2.5 pb-1">
          <div className="h-1 w-10 rounded-full bg-[var(--border-strong)]" />
        </div>

        <div className="flex items-center justify-between px-5 pb-3 pt-1">
          <div>
            <h2 className="text-[17px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
              Откуда едем?
            </h2>
            <p className="text-[12px] text-[var(--text-tertiary)]">
              Маршруты работают строго внутри Алматы
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--surface-subtle)] text-[var(--text-secondary)] transition-transform active:scale-90"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto px-5 pb-6 pb-safe">
          {/* Предупреждение если пользователь за городом или без GPS */}
          {(locationStatus === "outside_almaty" ||
            locationStatus === "denied" ||
            locationStatus === "unavailable") && (
            <div className="flex items-start gap-2.5 rounded-2xl border border-amber-500/25 bg-amber-500/10 px-3.5 py-2.5 text-[12px] leading-snug text-amber-500">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                {locationStatus === "outside_almaty"
                  ? "GPS определил тебя за пределами Алматы. Выбери точку старта внутри города ниже."
                  : locationStatus === "denied"
                    ? "Доступ к GPS отключён — разреши геолокацию в браузере/Telegram или выбери старт в городе."
                    : "Не удалось точно поймать GPS — выбери удобную точку старта в Алматы."}
              </span>
            </div>
          )}

          {/* Поиск точки старта внутри Алматы */}
          <div>
            <div className="flex h-11 items-center gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-3.5 focus-within:border-[var(--border-active)]">
              <Search className="h-4 w-4 shrink-0 text-[var(--text-tertiary)]" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Улица, перекрёсток или район в Алматы..."
                autoComplete="off"
                className="w-full bg-transparent text-[14px] text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)] focus:outline-none"
              />
              {showSpinner && (
                <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[var(--text-tertiary)]" />
              )}
            </div>

            {visibleResults.length > 0 && (
              <div className="mt-2 overflow-hidden rounded-2xl border border-[var(--border-strong)] bg-[var(--surface)] p-1">
                {visibleResults.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handlePick(item)}
                    className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition-colors hover:bg-[var(--surface-hover)]"
                  >
                    <MapPin className="h-3.5 w-3.5 shrink-0 text-[var(--text-tertiary)]" />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[13px] font-medium text-[var(--text-primary)]">
                        {item.name}
                      </div>
                      <div className="truncate text-[11px] text-[var(--text-tertiary)]">
                        {item.address}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Кнопка «Определить по GPS» */}
          <button
            type="button"
            disabled={isLocating}
            onClick={() => {
              triggerHaptic("medium");
              onUseGps();
              onClose();
            }}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-2xl border border-[var(--border-strong)] bg-[var(--surface)] text-[13px] font-semibold text-[var(--text-primary)] transition-transform active:scale-[0.985] disabled:opacity-50"
          >
            {isLocating ? (
              <Loader2 className="h-4 w-4 animate-spin text-emerald-500" />
            ) : (
              <LocateFixed className="h-4 w-4 text-emerald-500" />
            )}
            <span>Определить мою локацию по GPS</span>
          </button>

          {/* Мои сохранённые точки как старт */}
          {savedPlaces.length > 0 && (
            <div>
              <div className="mb-2 text-[11px] font-semibold tracking-[0.04em] text-[var(--text-tertiary)] uppercase">
                Мои точки
              </div>
              <div className="flex flex-wrap gap-1.5">
                {savedPlaces.map((place) => (
                  <button
                    key={place.id}
                    type="button"
                    onClick={() => handlePick(place)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-[12px] font-medium text-[var(--text-primary)] transition-transform active:scale-95"
                  >
                    <span>{place.icon}</span>
                    <span>{place.name}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Популярные узлы Алматы */}
          <div>
            <div className="mb-2 text-[11px] font-semibold tracking-[0.04em] text-[var(--text-tertiary)] uppercase">
              Популярные точки в Алматы
            </div>
            <div className="grid grid-cols-2 gap-2">
              {ALMATY_START_HUBS.map((hub) => {
                const isCurrent =
                  hub.name.toLowerCase() === currentLabel.toLowerCase();
                return (
                  <button
                    key={hub.id}
                    type="button"
                    onClick={() => handlePick(hub)}
                    className="rounded-2xl p-2.5 text-left transition-transform active:scale-[0.97]"
                    style={{
                      backgroundColor: isCurrent
                        ? "var(--pill-active-bg)"
                        : "var(--surface)",
                      color: isCurrent
                        ? "var(--pill-active-text)"
                        : "var(--text-primary)",
                      border: isCurrent
                        ? "1px solid transparent"
                        : "1px solid var(--border)",
                    }}
                  >
                    <div className="truncate text-[12.5px] font-semibold">
                      {hub.name}
                    </div>
                    <div
                      className="mt-0.5 truncate text-[10.5px]"
                      style={{
                        color: isCurrent
                          ? "var(--pill-active-text)"
                          : "var(--text-tertiary)",
                        opacity: isCurrent ? 0.72 : 1,
                      }}
                    >
                      {hub.address}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
