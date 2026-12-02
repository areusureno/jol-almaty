"use client";

import { Sparkles } from "lucide-react";

interface AiAdviceBannerProps {
  advice: string;
  destinationName: string;
  isLoading: boolean;
  isRefreshingAdvice?: boolean;
}

export function AiAdviceBanner({
  advice,
  destinationName,
  isLoading,
  isRefreshingAdvice = false,
}: AiAdviceBannerProps) {
  return (
    <section
      aria-label="Совет ИИ"
      className="rounded-2xl px-3.5 py-3 transition-all"
      style={{
        background: "var(--ai-bg)",
        border: "1px solid var(--ai-border)",
      }}
    >
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1.5">
          <Sparkles
            className="h-3.5 w-3.5 shrink-0"
            style={{ color: "var(--ai-icon)" }}
            strokeWidth={2.1}
          />
          <span
            className="shrink-0 text-[11px] font-semibold tracking-[0.02em] uppercase"
            style={{ color: "var(--ai-icon)" }}
          >
            Совет ИИ
          </span>
          {destinationName && (
            <span className="truncate text-[11px] font-medium text-[var(--text-secondary)]">
              • до {destinationName}
            </span>
          )}
        </div>

        {isRefreshingAdvice && !isLoading && (
          <span className="h-1.5 w-1.5 shrink-0 animate-pulse rounded-full bg-violet-400" />
        )}
      </div>

      {isLoading ? (
        <div className="space-y-1.5 pt-0.5">
          <div className="jol-skeleton h-3.5 w-11/12 rounded-md" />
          <div className="jol-skeleton h-3.5 w-3/4 rounded-md" />
        </div>
      ) : (
        <p className="text-[13px] leading-[1.45] font-normal text-[var(--text-primary)]">
          {advice}
        </p>
      )}
    </section>
  );
}
