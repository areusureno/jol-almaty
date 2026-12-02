"use client";

import { ChevronRight, Footprints, Star } from "lucide-react";
import { formatEtaAlmaty } from "@/lib/almaty-scoring";
import { CrowdStatus, RouteCandidate, TrafficTone } from "@/lib/types";
import { triggerHaptic } from "@/lib/telegram";

interface RouteCardProps {
  route: RouteCandidate;
  isTop: boolean;
  nowMs: number | null;
  onSelect: (route: RouteCandidate) => void;
}

const TRAFFIC_COLOR: Record<TrafficTone, string> = {
  emerald: "#10B981",
  amber: "#F59E0B",
  red: "#EF4444",
};

const CROWD_COLOR: Record<CrowdStatus, string> = {
  free: "#10B981",
  norm: "#F59E0B",
  packed: "#EF4444",
};

function formatBusLabel(bus: string): string {
  return bus === "Пешком" ? bus : `№${bus}`;
}

export function RouteCard({ route, isTop, nowMs, onSelect }: RouteCardProps) {
  const eta = nowMs ? formatEtaAlmaty(route.totalMinutes, new Date(nowMs)) : null;

  // Вычисляем пропорциональные веса сегментов для визуального таймлайна
  const busSteps = route.steps.filter((s) => s.type === "bus");
  const totalBusMin = Math.max(4, route.totalMinutes - route.walkTotalMin);
  const busLegWeights =
    busSteps.length >= 2
      ? busSteps.map((s) => Math.max(4, s.minutes ?? Math.round(totalBusMin / busSteps.length)))
      : [totalBusMin];

  const walkStartWeight =
    route.walkToFirstStopMin > 0 ? Math.max(3, route.walkToFirstStopMin * 1.4) : 0;
  const walkEndWeight =
    route.walkEndMin > 0 ? Math.max(2.5, route.walkEndMin * 1.3) : 0;

  const badgeStyle =
    route.badgeTone === "emerald"
      ? {
          backgroundColor: "rgba(16, 185, 129, 0.12)",
          color: "#10B981",
          border: "1px solid rgba(16, 185, 129, 0.24)",
        }
      : route.badgeTone === "amber"
        ? {
            backgroundColor: "rgba(245, 158, 11, 0.12)",
            color: "#F59E0B",
            border: "1px solid rgba(245, 158, 11, 0.24)",
          }
        : {
            backgroundColor: "var(--surface-subtle)",
            color: "var(--text-secondary)",
            border: "1px solid var(--border)",
          };

  return (
    <button
      type="button"
      onClick={() => {
        triggerHaptic("light");
        onSelect(route);
      }}
      className="group w-full rounded-[20px] p-4 text-left transition-all duration-150 hover:bg-[var(--surface-hover)] active:scale-[0.985]"
      style={{
        backgroundColor: "var(--surface)",
        border: isTop
          ? "1px solid var(--border-active)"
          : "1px solid var(--border)",
      }}
    >
      {/* Верхняя строка: номера автобусов + контекстный бейдж + время/ETA */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
          {route.busNumbers.map((bus, idx) => (
            <span key={`${bus}_${idx}`} className="inline-flex items-center gap-1.5">
              {idx > 0 && (
                <span className="text-[12px] font-medium text-[var(--text-tertiary)]">
                  →
                </span>
              )}
              <span
                className="tabular-nums inline-flex items-center rounded-lg px-2.5 py-0.5 text-[13px] font-semibold tracking-[-0.01em]"
                style={{
                  backgroundColor:
                    idx === 0
                      ? "var(--bus-badge-bg)"
                      : "var(--bus-badge-sec-bg)",
                  color:
                    idx === 0
                      ? "var(--bus-badge-text)"
                      : "var(--bus-badge-sec-text)",
                }}
              >
                {formatBusLabel(bus)}
              </span>
            </span>
          ))}

          {isTop && (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-500">
              <Star className="h-2.5 w-2.5 fill-emerald-500 text-emerald-500" />
              Топ
            </span>
          )}

          <span
            className="inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium"
            style={badgeStyle}
          >
            {route.badge}
          </span>
        </div>

        <div className="shrink-0 text-right">
          <div className="tabular-nums text-[19px] leading-none font-semibold tracking-[-0.025em] text-[var(--text-primary)]">
            {route.totalMinutes}{" "}
            <span className="text-[13px] font-medium text-[var(--text-secondary)]">
              мин
            </span>
          </div>
          <div className="tabular-nums mt-1 text-[11px] text-[var(--text-tertiary)]">
            {eta ? `до ${eta}` : "сейчас"}
          </div>
        </div>
      </div>

      {/* Пропорциональная полоска-таймлайн */}
      <div className="mt-3.5 flex items-center gap-1.5">
        {route.walkToFirstStopMin > 0 && (
          <div
            className="flex min-w-[44px] items-center gap-1"
            style={{ flexGrow: walkStartWeight, flexBasis: 0 }}
          >
            <span className="tabular-nums shrink-0 text-[11px] font-medium text-[var(--text-tertiary)]">
              {route.walkToFirstStopMin}м
            </span>
            <div className="walk-dots flex-1" />
          </div>
        )}

        {busLegWeights.map((weight, idx) => (
          <div
            key={idx}
            className="flex items-center gap-1.5"
            style={{ flexGrow: weight, flexBasis: 0 }}
          >
            {idx > 0 && (
              <span
                title="Пересадка"
                className="h-2.5 w-2.5 shrink-0 rounded-full border-2 border-[var(--text-primary)] bg-[var(--surface)]"
              />
            )}
            <div
              className="h-[6px] w-full rounded-full transition-colors"
              style={{
                backgroundColor: TRAFFIC_COLOR[route.trafficTone],
              }}
            />
          </div>
        ))}

        {route.walkEndMin > 0 && (
          <div
            className="flex min-w-[38px] items-center gap-1"
            style={{ flexGrow: walkEndWeight, flexBasis: 0 }}
          >
            <div className="walk-dots flex-1" />
            <span className="tabular-nums shrink-0 text-[11px] font-medium text-[var(--text-tertiary)]">
              {route.walkEndMin}м
            </span>
          </div>
        )}
      </div>

      {/* 3 компактных статус-чипа */}
      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        <span className="tabular-nums inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface-subtle)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-secondary)]">
          <Footprints className="h-3 w-3 shrink-0 text-[var(--text-tertiary)]" />
          Пешком {route.walkToFirstStopMin} мин
        </span>

        <span className="tabular-nums inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface-subtle)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-secondary)]">
          <span
            className="h-1.5 w-1.5 shrink-0 rounded-full"
            style={{ backgroundColor: TRAFFIC_COLOR[route.trafficTone] }}
          />
          {route.trafficLabel}
        </span>

        <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface-subtle)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-secondary)]">
          <span
            className="h-1.5 w-1.5 shrink-0 rounded-full"
            style={{ backgroundColor: CROWD_COLOR[route.crowdStatus] }}
          />
          {route.crowdLabel}
        </span>
      </div>

      {/* Нижняя строка-подсказка */}
      <div className="mt-3 flex items-center justify-between gap-2 border-t border-[var(--border)] pt-2.5">
        <span className="line-clamp-2 text-[12px] leading-snug text-[var(--text-secondary)]">
          {route.hint}
        </span>
        <ChevronRight className="h-4 w-4 shrink-0 text-[var(--text-tertiary)] transition-transform group-hover:translate-x-0.5" />
      </div>
    </button>
  );
}

export function RouteCardSkeleton() {
  return (
    <div
      className="w-full rounded-[20px] p-4"
      style={{
        backgroundColor: "var(--surface)",
        border: "1px solid var(--border)",
      }}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2">
          <div className="jol-skeleton h-6 w-12 rounded-lg" />
          <div className="jol-skeleton h-5 w-24 rounded-full" />
        </div>
        <div className="flex flex-col items-end gap-1.5">
          <div className="jol-skeleton h-5 w-16 rounded-md" />
          <div className="jol-skeleton h-3 w-12 rounded-md" />
        </div>
      </div>

      <div className="jol-skeleton mt-4 h-2 w-full rounded-full" />

      <div className="mt-3.5 flex items-center gap-2">
        <div className="jol-skeleton h-6 w-24 rounded-full" />
        <div className="jol-skeleton h-6 w-28 rounded-full" />
        <div className="jol-skeleton h-6 w-24 rounded-full" />
      </div>

      <div className="mt-3 flex items-center justify-between border-t border-[var(--border)] pt-2.5">
        <div className="jol-skeleton h-3.5 w-3/4 rounded-md" />
        <div className="jol-skeleton h-4 w-4 rounded-full" />
      </div>
    </div>
  );
}
