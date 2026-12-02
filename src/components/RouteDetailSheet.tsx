"use client";

import {
  ArrowLeftRight,
  Bus,
  ExternalLink,
  Footprints,
  MapPin,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import {
  formatAlmatyHourRange,
  formatEtaAlmaty,
  getAlmatyHour,
  isAlmatyPeakHour,
  normalizeBusNumber,
} from "@/lib/almaty-scoring";
import {
  CrowdStatus,
  RouteCandidate,
  TrafficTone,
} from "@/lib/types";
import { openExternalLink, triggerHaptic } from "@/lib/telegram";

interface RouteDetailSheetProps {
  route: RouteCandidate | null;
  nowMs: number | null;
  activeCrowdOverrides: Record<string, CrowdStatus>;
  onClose: () => void;
  onVoteCrowd: (busNumbers: string[], status: CrowdStatus) => void;
}

const TRAFFIC_COLOR: Record<TrafficTone, string> = {
  emerald: "#10B981",
  amber: "#F59E0B",
  red: "#EF4444",
};

const VOTE_OPTIONS: Array<{
  status: CrowdStatus;
  dot: string;
  label: string;
}> = [
  { status: "free", dot: "#10B981", label: "Свободно" },
  { status: "norm", dot: "#F59E0B", label: "Норм" },
  { status: "packed", dot: "#EF4444", label: "Битком" },
];

function formatBusLabel(bus: string): string {
  return bus === "Пешком" ? bus : `№${bus}`;
}

export function RouteDetailSheet({
  route,
  nowMs,
  activeCrowdOverrides,
  onClose,
  onVoteCrowd,
}: RouteDetailSheetProps) {
  if (!route) return null;

  const nowDate = nowMs ? new Date(nowMs) : null;
  const eta = nowDate ? formatEtaAlmaty(route.totalMinutes, nowDate) : null;
  const peak = nowDate ? isAlmatyPeakHour(nowDate) : false;
  const hourRange = nowDate
    ? formatAlmatyHourRange(getAlmatyHour(nowDate))
    : "сейчас";

  const primaryBus = route.busNumbers[0];
  const currentVote = primaryBus
    ? activeCrowdOverrides[normalizeBusNumber(primaryBus)]
    : undefined;

  const busListText = route.busNumbers
    .filter((b) => b !== "Пешком")
    .map((b) => `№${b}`)
    .join(" / ");

  const handleOpen2Gis = () => {
    triggerHaptic("medium");
    openExternalLink(route.twoGisUrl);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center"
      role="dialog"
      aria-modal="true"
      aria-label="Детали маршрута"
    >
      <div
        onClick={onClose}
        className="animate-backdrop-in fixed inset-0 backdrop-blur-[2px]"
        style={{ backgroundColor: "var(--backdrop)" }}
      />

      <div
        className="animate-sheet-up relative z-10 flex max-h-[90dvh] w-full max-w-[460px] flex-col rounded-t-[26px] border-t border-[var(--border-strong)]"
        style={{ backgroundColor: "var(--sheet-bg)" }}
      >
        {/* Drag handle */}
        <div className="flex justify-center pt-2.5 pb-1">
          <div className="h-1 w-10 rounded-full bg-[var(--border-strong)]" />
        </div>

        {/* Sticky Header */}
        <div className="border-b border-[var(--border)] px-5 pb-4 pt-1">
          <div className="flex items-start justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {route.busNumbers.map((bus, idx) => (
                <span
                  key={`${bus}_${idx}`}
                  className="inline-flex items-center gap-1.5"
                >
                  {idx > 0 && (
                    <span className="text-[13px] text-[var(--text-tertiary)]">
                      →
                    </span>
                  )}
                  <span
                    className="tabular-nums inline-flex items-center rounded-lg px-2.5 py-1 text-[14px] font-semibold"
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
              <span className="rounded-full border border-[var(--border)] bg-[var(--surface-subtle)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--text-secondary)]">
                {route.badge}
              </span>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Закрыть детали маршрута"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--surface-subtle)] text-[var(--text-secondary)] transition-transform active:scale-90"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-3.5 grid grid-cols-3 gap-1.5">
            <div className="min-w-0 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-2.5 py-2">
              <div className="text-[9px] font-semibold tracking-[0.02em] text-[var(--text-tertiary)] uppercase">
                В пути
              </div>
              <div className="tabular-nums mt-0.5 text-[14px] font-semibold text-[var(--text-primary)]">
                {route.totalMinutes} мин
              </div>
              <div className="tabular-nums truncate text-[10px] text-[var(--text-tertiary)]">
                {eta ? `до ${eta}` : "сейчас"}
              </div>
            </div>

            <div className="min-w-0 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-2.5 py-2">
              <div className="text-[9px] font-semibold tracking-[0.02em] text-[var(--text-tertiary)] uppercase">
                Пешком
              </div>
              <div className="tabular-nums mt-0.5 text-[14px] font-semibold text-[var(--text-primary)]">
                {route.walkTotalMin} мин
              </div>
              <div className="tabular-nums truncate text-[10px] text-[var(--text-tertiary)]">
                старт {route.walkToFirstStopMin}м
              </div>
            </div>

            <div className="min-w-0 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-2.5 py-2">
              <div className="text-[9px] font-semibold tracking-[0.02em] text-[var(--text-tertiary)] uppercase">
                Стыковки
              </div>
              <div className="tabular-nums mt-0.5 text-[14px] font-semibold text-[var(--text-primary)]">
                {route.transfers === 0 ? "Прямой" : `${route.transfers} перес.`}
              </div>
              <div className="truncate text-[10px] text-[var(--text-tertiary)]">
                {route.trafficTone === "emerald"
                  ? "Чисто"
                  : route.trafficTone === "amber"
                    ? "Плотно"
                    : "Пробка"}
              </div>
            </div>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          {/* Пошаговый таймлайн */}
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
            <div className="mb-3 text-[11px] font-semibold tracking-[0.04em] text-[var(--text-tertiary)] uppercase">
              Маршрут по шагам
            </div>

            <div className="space-y-0">
              {route.steps.map((step, index) => {
                const isLast = index === route.steps.length - 1;
                const busToneColor = step.tone
                  ? TRAFFIC_COLOR[step.tone]
                  : "#10B981";

                return (
                  <div key={index} className="relative flex gap-3">
                    {/* Вертикальный коннектор */}
                    <div className="flex flex-col items-center">
                      {step.type === "bus" ? (
                        <div
                          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-white"
                          style={{ backgroundColor: busToneColor }}
                        >
                          <Bus className="h-3.5 w-3.5" strokeWidth={2.2} />
                        </div>
                      ) : step.type === "transfer" ? (
                        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-amber-500/40 bg-amber-500/12 text-amber-500">
                          <ArrowLeftRight
                            className="h-3.5 w-3.5"
                            strokeWidth={2.2}
                          />
                        </div>
                      ) : step.type === "exit" ? (
                        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[var(--border-strong)] bg-[var(--surface-subtle)] text-[var(--text-primary)]">
                          <MapPin className="h-3.5 w-3.5" strokeWidth={2.1} />
                        </div>
                      ) : (
                        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[var(--border-strong)] bg-[var(--surface-subtle)] text-[var(--text-secondary)]">
                          <Footprints
                            className="h-3.5 w-3.5"
                            strokeWidth={2.1}
                          />
                        </div>
                      )}

                      {!isLast && (
                        <div
                          className="my-1 w-[2px] flex-1 rounded-full"
                          style={{
                            minHeight: "22px",
                            backgroundColor:
                              step.type === "bus"
                                ? busToneColor
                                : "var(--border-strong)",
                            opacity: step.type === "bus" ? 0.5 : 1,
                          }}
                        />
                      )}
                    </div>

                    <div className={isLast ? "pb-0.5 pt-0.5" : "pb-4 pt-0.5"}>
                      <div className="text-[13px] font-medium leading-snug text-[var(--text-primary)]">
                        {step.title}
                      </div>
                      <div className="tabular-nums mt-0.5 text-[12px] text-[var(--text-secondary)]">
                        {step.meta}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Карточка «Почему этот вариант» */}
          <div
            className="rounded-2xl p-3.5"
            style={{
              background: "var(--ai-bg)",
              border: "1px solid var(--ai-border)",
            }}
          >
            <div className="mb-1.5 flex items-center gap-1.5">
              <Sparkles
                className="h-3.5 w-3.5"
                style={{ color: "var(--ai-icon)" }}
              />
              <span
                className="text-[11px] font-semibold tracking-[0.03em] uppercase"
                style={{ color: "var(--ai-icon)" }}
              >
                Почему этот вариант
              </span>
            </div>
            <p className="text-[13px] leading-[1.45] text-[var(--text-primary)]">
              {route.why}
            </p>
          </div>

          {/* Оценка салона по базе Алматы + личная память */}
          {busListText && (
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-[13px] font-semibold text-[var(--text-primary)]">
                  <Users className="h-3.5 w-3.5 shrink-0 text-[var(--text-secondary)]" />
                  <span>Загрузка салона</span>
                </div>
                <span className="shrink-0 rounded-full border border-[var(--border)] bg-[var(--surface-subtle)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--text-secondary)]">
                  {route.crowdLabel}
                </span>
              </div>
              <p className="tabular-nums mt-1 text-[11px] text-[var(--text-tertiary)]">
                База Алматы • ~{route.crowdLevel}% •{" "}
                {peak ? "час пик" : "спокойный час"} ({hourRange})
              </p>

              <div className="mt-3 text-[12px] text-[var(--text-secondary)]">
                Едешь на {busListText}? Запомнить загрузку на этот час:
              </div>

              <div className="mt-2.5 grid grid-cols-3 gap-1.5">
                {VOTE_OPTIONS.map((opt) => {
                  const isSelected = currentVote === opt.status;
                  return (
                    <button
                      key={opt.status}
                      type="button"
                      onClick={() => {
                        triggerHaptic("selection");
                        onVoteCrowd(route.busNumbers, opt.status);
                      }}
                      className="flex items-center justify-center gap-1 rounded-xl px-1.5 py-2.5 text-[11px] font-semibold whitespace-nowrap transition-transform active:scale-[0.96]"
                      style={{
                        backgroundColor: isSelected
                          ? "var(--pill-active-bg)"
                          : "var(--surface-subtle)",
                        color: isSelected
                          ? "var(--pill-active-text)"
                          : "var(--text-primary)",
                        border: isSelected
                          ? "1px solid transparent"
                          : "1px solid var(--border)",
                      }}
                    >
                      <span
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{ backgroundColor: opt.dot }}
                      />
                      <span>{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Липкая нижняя кнопка 2GIS */}
        <div
          className="border-t border-[var(--border)] px-5 pt-3 pb-safe"
          style={{ backgroundColor: "var(--sheet-bg)" }}
        >
          <div className="mb-2 flex items-center justify-between text-[11px] text-[var(--text-tertiary)]">
            <span className="truncate">Посадка: ост. {route.firstStopName}</span>
            <span className="tabular-nums shrink-0 pl-2">
              {route.walkToFirstStopMin} мин пешком
            </span>
          </div>
          <button
            type="button"
            onClick={handleOpen2Gis}
            className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl text-[14px] font-semibold tracking-[-0.01em] transition-transform active:scale-[0.985]"
            style={{
              backgroundColor: "var(--cta-bg)",
              color: "var(--cta-text)",
            }}
          >
            <span>Открыть остановку в 2GIS</span>
            <ExternalLink className="h-4 w-4" strokeWidth={2.2} />
          </button>
        </div>
      </div>
    </div>
  );
}
