"use client";

import { Footprints, Users, Zap } from "lucide-react";
import { JolMode } from "@/lib/types";
import { triggerHaptic } from "@/lib/telegram";

interface ModeSwitcherProps {
  mode: JolMode;
  onChange: (mode: JolMode) => void;
}

const MODES: Array<{
  id: JolMode;
  label: string;
  Icon: typeof Footprints;
}> = [
  { id: "no_walk", label: "Без ходьбы", Icon: Footprints },
  { id: "no_traffic", label: "Без пробок", Icon: Zap },
  { id: "less_crowd", label: "Посвободнее", Icon: Users },
];

export function ModeSwitcher({ mode, onChange }: ModeSwitcherProps) {
  return (
    <div
      role="tablist"
      aria-label="Режим подбора маршрута"
      className="grid grid-cols-3 gap-1 rounded-2xl border border-[var(--border)] bg-[var(--surface-subtle)] p-1"
    >
      {MODES.map(({ id, label, Icon }) => {
        const isActive = mode === id;
        return (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => {
              if (id === mode) return;
              triggerHaptic("light");
              onChange(id);
            }}
            className="flex flex-col items-center justify-center gap-1 rounded-[12px] px-1.5 py-2 text-[11px] leading-tight font-semibold tracking-[-0.01em] transition-transform active:scale-[0.97] min-[400px]:flex-row min-[400px]:gap-1.5 min-[400px]:py-2.5 min-[400px]:text-[12px]"
            style={{
              backgroundColor: isActive
                ? "var(--pill-active-bg)"
                : "transparent",
              color: isActive
                ? "var(--pill-active-text)"
                : "var(--text-secondary)",
              boxShadow: isActive ? "0 2px 8px rgba(0, 0, 0, 0.16)" : "none",
            }}
          >
            <Icon className="h-3.5 w-3.5 shrink-0" strokeWidth={2.2} />
            <span className="whitespace-nowrap">{label}</span>
          </button>
        );
      })}
    </div>
  );
}
