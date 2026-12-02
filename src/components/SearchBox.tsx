"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Loader2, MapPin, Search, X } from "lucide-react";
import { PlaceItem, PlacesApiResponse, SavedPlace } from "@/lib/types";
import { triggerHaptic } from "@/lib/telegram";

interface SearchBoxProps {
  selectedDestination: PlaceItem | null;
  savedPlaces: SavedPlace[];
  onSelectPlace: (place: PlaceItem) => void;
  onDemoDetected?: (isDemo: boolean) => void;
}

export function SearchBox({
  selectedDestination,
  savedPlaces,
  onSelectPlace,
  onDemoDetected,
}: SearchBoxProps) {
  const [query, setQuery] = useState(selectedDestination?.name ?? "");
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [apiResults, setApiResults] = useState<PlaceItem[]>([]);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const lastExternalIdRef = useRef<string | null>(
    selectedDestination?.id ?? null
  );

  useEffect(() => {
    if (
      selectedDestination &&
      selectedDestination.id !== lastExternalIdRef.current
    ) {
      lastExternalIdRef.current = selectedDestination.id;
      setQuery(selectedDestination.name);
      setIsOpen(false);
    }
  }, [selectedDestination]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const matchedSaved = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return savedPlaces;
    return savedPlaces.filter(
      (p) =>
        p.name.toLowerCase().includes(q) || p.address.toLowerCase().includes(q)
    );
  }, [query, savedPlaces]);

  const trimmedQuery = query.trim();
  const shouldFetchPlaces = isOpen && trimmedQuery.length >= 2;

  useEffect(() => {
    if (!shouldFetchPlaces) return;

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setIsLoading(true);
      try {
        const res = await fetch("/api/places", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ query: trimmedQuery }),
          signal: controller.signal,
        });
        if (!res.ok) {
          setApiResults([]);
          return;
        }
        const data = (await res.json()) as PlacesApiResponse;
        if (typeof data.isDemo === "boolean") {
          onDemoDetected?.(data.isDemo);
        }
        setApiResults(data.places ?? []);
      } catch (err: unknown) {
        if ((err as { name?: string })?.name !== "AbortError") {
          setApiResults([]);
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    }, 300);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [trimmedQuery, shouldFetchPlaces, onDemoDetected]);

  // Убираем дубли, которые уже есть в matchedSaved
  const dedupedApiResults = useMemo(() => {
    if (!shouldFetchPlaces) return [];
    const savedNames = new Set(
      matchedSaved.map((s) => s.name.trim().toLowerCase())
    );
    return apiResults.filter(
      (p) => !savedNames.has(p.name.trim().toLowerCase())
    );
  }, [apiResults, matchedSaved, shouldFetchPlaces]);

  const showSpinner = shouldFetchPlaces && isLoading;

  const handleSelect = (place: PlaceItem) => {
    triggerHaptic("selection");
    lastExternalIdRef.current = place.id;
    setQuery(place.name);
    setIsOpen(false);
    inputRef.current?.blur();
    onSelectPlace(place);
  };

  const handleClear = () => {
    triggerHaptic("light");
    setQuery("");
    setApiResults([]);
    setIsOpen(true);
    inputRef.current?.focus();
  };

  const showDropdown =
    isOpen &&
    (matchedSaved.length > 0 ||
      dedupedApiResults.length > 0 ||
      showSpinner ||
      trimmedQuery.length >= 2);

  return (
    <div ref={containerRef} className="relative z-30">
      <div className="flex h-11 items-center gap-2.5 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-3.5 transition-colors focus-within:border-[var(--border-active)]">
        <Search
          className="h-4 w-4 shrink-0 text-[var(--text-tertiary)]"
          strokeWidth={2}
        />
        <input
          ref={inputRef}
          type="text"
          value={query}
          onFocus={() => setIsOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            if (!isOpen) setIsOpen(true);
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              setIsOpen(false);
              inputRef.current?.blur();
            } else if (e.key === "Enter") {
              const first = matchedSaved[0] ?? dedupedApiResults[0];
              if (first) handleSelect(first);
            }
          }}
          placeholder="Куда едем? Адрес или место в Алматы"
          autoComplete="off"
          spellCheck={false}
          className="w-full bg-transparent text-[14px] font-medium text-[var(--text-primary)] placeholder:font-normal placeholder:text-[var(--text-tertiary)] focus:outline-none"
        />

        {showSpinner ? (
          <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[var(--text-tertiary)]" />
        ) : query.length > 0 ? (
          <button
            type="button"
            onClick={handleClear}
            aria-label="Очистить поиск"
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--surface-subtle)] text-[var(--text-secondary)] transition-transform active:scale-90"
          >
            <X className="h-3.5 w-3.5" strokeWidth={2.2} />
          </button>
        ) : null}
      </div>

      {showDropdown && (
        <div
          role="listbox"
          className="absolute left-0 right-0 top-[calc(100%+6px)] max-h-72 overflow-y-auto rounded-2xl border border-[var(--border-strong)] bg-[var(--surface-elevated)] p-1.5 shadow-[0_16px_40px_rgba(0,0,0,0.32)]"
        >
          {matchedSaved.length > 0 && (
            <div className="mb-1">
              <div className="px-2.5 py-1 text-[10px] font-semibold tracking-[0.06em] text-[var(--text-tertiary)] uppercase">
                Мои точки
              </div>
              {matchedSaved.map((place) => (
                <button
                  key={place.id}
                  type="button"
                  onClick={() => handleSelect(place)}
                  className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition-colors hover:bg-[var(--surface-hover)] active:scale-[0.99]"
                >
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--surface-subtle)] text-[15px]">
                    {place.icon}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[13px] font-medium text-[var(--text-primary)]">
                      {place.name}
                    </div>
                    <div className="truncate text-[11px] text-[var(--text-tertiary)]">
                      {place.address}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}

          {dedupedApiResults.length > 0 && (
            <div>
              <div className="px-2.5 py-1 text-[10px] font-semibold tracking-[0.06em] text-[var(--text-tertiary)] uppercase">
                Алматы
              </div>
              {dedupedApiResults.map((place) => (
                <button
                  key={place.id}
                  type="button"
                  onClick={() => handleSelect(place)}
                  className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition-colors hover:bg-[var(--surface-hover)] active:scale-[0.99]"
                >
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--surface-subtle)] text-[var(--text-secondary)]">
                    <MapPin className="h-3.5 w-3.5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[13px] font-medium text-[var(--text-primary)]">
                      {place.name}
                    </div>
                    <div className="truncate text-[11px] text-[var(--text-tertiary)]">
                      {place.address}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}

          {!showSpinner &&
            matchedSaved.length === 0 &&
            dedupedApiResults.length === 0 &&
            trimmedQuery.length >= 2 && (
              <div className="px-3 py-4 text-center text-[12px] text-[var(--text-tertiary)]">
                Ничего не нашлось по Алматы — попробуй уточнить улицу
              </div>
            )}
        </div>
      )}
    </div>
  );
}
