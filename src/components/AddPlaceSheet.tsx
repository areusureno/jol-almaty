"use client";

import { useEffect, useState } from "react";
import { Check, Loader2, MapPin, Search, Trash2, X } from "lucide-react";
import { PlaceItem, PlacesApiResponse, SavedPlace } from "@/lib/types";
import { triggerHaptic } from "@/lib/telegram";

interface AddPlaceSheetProps {
  isOpen: boolean;
  savedPlaces: SavedPlace[];
  onClose: () => void;
  onSavePlace: (place: SavedPlace) => void;
  onDeletePlace: (id: string) => void;
}

const EMOJI_OPTIONS = ["🏠", "🎓", "💼", "☕️", "🏋️", "🛍", "📍", "⚡️"];

export function AddPlaceSheet({
  isOpen,
  savedPlaces,
  onClose,
  onSavePlace,
  onDeletePlace,
}: AddPlaceSheetProps) {
  if (!isOpen) return null;
  return (
    <AddPlaceSheetContent
      savedPlaces={savedPlaces}
      onClose={onClose}
      onSavePlace={onSavePlace}
      onDeletePlace={onDeletePlace}
    />
  );
}

function AddPlaceSheetContent({
  savedPlaces,
  onClose,
  onSavePlace,
  onDeletePlace,
}: Omit<AddPlaceSheetProps, "isOpen">) {
  const [icon, setIcon] = useState("📍");
  const [name, setName] = useState("");
  const [addressQuery, setAddressQuery] = useState("");
  const [selectedGeo, setSelectedGeo] = useState<PlaceItem | null>(null);
  const [suggestions, setSuggestions] = useState<PlaceItem[]>([]);
  const [isSearching, setIsSearching] = useState(false);

  const trimmedAddress = addressQuery.trim();
  const shouldSearch =
    trimmedAddress.length >= 2 &&
    !(
      selectedGeo &&
      (trimmedAddress === selectedGeo.name ||
        trimmedAddress === selectedGeo.address)
    );

  useEffect(() => {
    if (!shouldSearch) return;

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setIsSearching(true);
      try {
        const res = await fetch("/api/places", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ query: trimmedAddress }),
          signal: controller.signal,
        });
        if (!res.ok) {
          setSuggestions([]);
          return;
        }
        const data = (await res.json()) as PlacesApiResponse;
        setSuggestions(data.places ?? []);
      } catch (err: unknown) {
        if ((err as { name?: string })?.name !== "AbortError") {
          setSuggestions([]);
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
  }, [trimmedAddress, shouldSearch]);

  const visibleSuggestions = shouldSearch ? suggestions : [];
  const showSpinner = shouldSearch && isSearching;
  const canSave = name.trim().length > 0 && selectedGeo !== null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSave || !selectedGeo) return;
    triggerHaptic("medium");
    onSavePlace({
      id: `saved_${Date.now()}`,
      icon,
      name: name.trim().slice(0, 18),
      address: selectedGeo.address || selectedGeo.name,
      lat: selectedGeo.lat,
      lng: selectedGeo.lng,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center"
      role="dialog"
      aria-modal="true"
      aria-label="Добавить любимую точку"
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
        {/* Drag handle */}
        <div className="flex justify-center pt-2.5 pb-1">
          <div className="h-1 w-10 rounded-full bg-[var(--border-strong)]" />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between px-5 pb-3 pt-1">
          <div>
            <h2 className="text-[17px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
              Новая точка
            </h2>
            <p className="text-[12px] text-[var(--text-tertiary)]">
              Сохранится в облаке для выбора в 1 тап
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

        <div className="overflow-y-auto px-5 pb-6">
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Emoji picker */}
            <div>
              <label className="mb-2 block text-[11px] font-semibold tracking-[0.04em] text-[var(--text-tertiary)] uppercase">
                Иконка
              </label>
              <div className="grid grid-cols-8 gap-1.5">
                {EMOJI_OPTIONS.map((emoji) => {
                  const selected = emoji === icon;
                  return (
                    <button
                      key={emoji}
                      type="button"
                      onClick={() => {
                        triggerHaptic("selection");
                        setIcon(emoji);
                      }}
                      className="flex h-10 items-center justify-center rounded-xl text-[18px] transition-all active:scale-90"
                      style={{
                        backgroundColor: selected
                          ? "var(--pill-active-bg)"
                          : "var(--surface)",
                        border: selected
                          ? "1px solid transparent"
                          : "1px solid var(--border)",
                      }}
                    >
                      {emoji}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Name input */}
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label
                  htmlFor="jol-place-name"
                  className="text-[11px] font-semibold tracking-[0.04em] text-[var(--text-tertiary)] uppercase"
                >
                  Название заметки
                </label>
                <span className="tabular-nums text-[11px] text-[var(--text-tertiary)]">
                  {name.length}/18
                </span>
              </div>
              <input
                id="jol-place-name"
                type="text"
                maxLength={18}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Например: Офис, Зал, Дом"
                className="h-11 w-full rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-3.5 text-[14px] text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)] focus:border-[var(--border-active)] focus:outline-none"
              />
            </div>

            {/* Address search with geocoding */}
            <div>
              <label
                htmlFor="jol-place-address"
                className="mb-1.5 block text-[11px] font-semibold tracking-[0.04em] text-[var(--text-tertiary)] uppercase"
              >
                Адрес или заведение в Алматы
              </label>
              <div className="flex h-11 items-center gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-3.5 focus-within:border-[var(--border-active)]">
                <Search className="h-4 w-4 shrink-0 text-[var(--text-tertiary)]" />
                <input
                  id="jol-place-address"
                  type="text"
                  value={addressQuery}
                  onChange={(e) => {
                    setAddressQuery(e.target.value);
                    if (selectedGeo) setSelectedGeo(null);
                  }}
                  placeholder="Начни вводить: Dostyk Plaza, Абая 150..."
                  autoComplete="off"
                  className="w-full bg-transparent text-[14px] text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)] focus:outline-none"
                />
                {showSpinner && (
                  <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[var(--text-tertiary)]" />
                )}
              </div>

              {selectedGeo && (
                <div className="mt-2 flex items-center gap-2 rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-3 py-2 text-[12px] text-emerald-500">
                  <Check className="h-3.5 w-3.5 shrink-0" strokeWidth={2.5} />
                  <span className="truncate">
                    {selectedGeo.name}
                    {selectedGeo.address ? ` — ${selectedGeo.address}` : ""}
                  </span>
                </div>
              )}

              {visibleSuggestions.length > 0 && !selectedGeo && (
                <div className="mt-2 overflow-hidden rounded-2xl border border-[var(--border-strong)] bg-[var(--surface)] p-1">
                  {visibleSuggestions.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        triggerHaptic("selection");
                        setSelectedGeo(item);
                        setAddressQuery(item.name);
                        if (!name.trim()) {
                          setName(item.name.slice(0, 18));
                        }
                        setSuggestions([]);
                      }}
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

            <button
              type="submit"
              disabled={!canSave}
              className="h-12 w-full rounded-2xl text-[14px] font-semibold tracking-[-0.01em] transition-all active:scale-[0.985] disabled:cursor-not-allowed disabled:opacity-40"
              style={{
                backgroundColor: "var(--cta-bg)",
                color: "var(--cta-text)",
              }}
            >
              Сохранить точку
            </button>
          </form>

          {/* Управление сохранёнными точками */}
          {savedPlaces.length > 0 && (
            <div className="mt-6 border-t border-[var(--border)] pt-4 pb-safe">
              <div className="mb-2.5 text-[11px] font-semibold tracking-[0.04em] text-[var(--text-tertiary)] uppercase">
                Мои точки ({savedPlaces.length})
              </div>
              <div className="space-y-1.5">
                {savedPlaces.map((place) => (
                  <div
                    key={place.id}
                    className="flex items-center justify-between gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--surface-subtle)] text-[15px]">
                        {place.icon}
                      </span>
                      <div className="min-w-0">
                        <div className="truncate text-[13px] font-medium text-[var(--text-primary)]">
                          {place.name}
                        </div>
                        <div className="truncate text-[11px] text-[var(--text-tertiary)]">
                          {place.address}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic("light");
                        onDeletePlace(place.id);
                      }}
                      aria-label={`Удалить точку ${place.name}`}
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-[var(--text-tertiary)] transition-colors hover:bg-red-500/10 hover:text-red-500 active:scale-90"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
