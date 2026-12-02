"use client";

import { Plus } from "lucide-react";
import { SavedPlace } from "@/lib/types";
import { triggerHaptic } from "@/lib/telegram";

interface SavedPlacesStripProps {
  places: SavedPlace[];
  activePlaceId: string | null;
  onSelectPlace: (place: SavedPlace) => void;
  onOpenAddSheet: () => void;
}

export function SavedPlacesStrip({
  places,
  activePlaceId,
  onSelectPlace,
  onOpenAddSheet,
}: SavedPlacesStripProps) {
  return (
    <div
      aria-label="Любимые точки"
      className="no-scrollbar -mx-4 flex items-center gap-2 overflow-x-auto px-4 py-0.5"
    >
      {places.map((place) => {
        const isActive = place.id === activePlaceId;
        return (
          <button
            key={place.id}
            type="button"
            onClick={() => {
              triggerHaptic("selection");
              onSelectPlace(place);
            }}
            className="flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-2 text-[13px] font-medium tracking-[-0.01em] transition-all active:scale-[0.96]"
            style={{
              backgroundColor: isActive
                ? "var(--pill-active-bg)"
                : "var(--surface)",
              color: isActive
                ? "var(--pill-active-text)"
                : "var(--text-primary)",
              border: isActive
                ? "1px solid transparent"
                : "1px solid var(--border)",
            }}
          >
            <span className="text-[14px] leading-none">{place.icon}</span>
            <span>{place.name}</span>
          </button>
        );
      })}

      <button
        type="button"
        onClick={() => {
          triggerHaptic("light");
          onOpenAddSheet();
        }}
        className="flex shrink-0 items-center gap-1 rounded-full border border-dashed border-[var(--border-strong)] bg-transparent px-3.5 py-2 text-[13px] font-medium text-[var(--text-secondary)] transition-all hover:border-[var(--border-active)] hover:text-[var(--text-primary)] active:scale-[0.96]"
      >
        <Plus className="h-3.5 w-3.5" strokeWidth={2.2} />
        <span>Точка</span>
      </button>
    </div>
  );
}
