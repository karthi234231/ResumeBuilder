"use client";
import { useState, useMemo } from "react";
import { CheckCircle2, AlertTriangle, XCircle, ChevronDown, ChevronUp, Heart, Filter } from "lucide-react";
import { checkResumeHealth, type HealthItem, type HealthResult } from "@/lib/resumeHealth";

interface Props {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  resume: Record<string, any>;
  onJumpToStep?: (step: number) => void;
}

const STATUS_ICON = {
  ok: <CheckCircle2 className="w-4 h-4 text-emerald-500 flex-shrink-0" />,
  warn: <AlertTriangle className="w-4 h-4 text-amber-500 flex-shrink-0" />,
  error: <XCircle className="w-4 h-4 text-red-500 flex-shrink-0" />,
};

const GRADE_COLORS: Record<string, string> = {
  A: "text-emerald-600 dark:text-emerald-400",
  B: "text-blue-600 dark:text-blue-400",
  C: "text-amber-600 dark:text-amber-400",
  D: "text-orange-600 dark:text-orange-400",
  F: "text-red-600 dark:text-red-400",
};

const GRADE_BG: Record<string, string> = {
  A: "bg-emerald-50 dark:bg-emerald-900/20 border-emerald-200 dark:border-emerald-800",
  B: "bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800",
  C: "bg-amber-50 dark:bg-amber-900/20 border-amber-200 dark:border-amber-800",
  D: "bg-orange-50 dark:bg-orange-900/20 border-orange-200 dark:border-orange-800",
  F: "bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800",
};

type FilterTab = "all" | "error" | "warn" | "ok";

function ScoreArc({ score }: { score: number }) {
  const r = 40;
  const circ = 2 * Math.PI * r;
  const dash = (score / 100) * circ;
  const gap = circ - dash;
  return (
    <svg width="100" height="100" viewBox="0 0 100 100" className="rotate-[-90deg]">
      <circle cx="50" cy="50" r={r} fill="none" stroke="currentColor" className="text-slate-200 dark:text-slate-700" strokeWidth="10" />
      <circle
        cx="50" cy="50" r={r} fill="none"
        stroke={score >= 75 ? "#10b981" : score >= 50 ? "#f59e0b" : "#ef4444"}
        strokeWidth="10"
        strokeDasharray={`${dash} ${gap}`}
        strokeLinecap="round"
      />
    </svg>
  );
}

export default function ResumeHealthPanel({ resume, onJumpToStep }: Props) {
  const [expanded, setExpanded] = useState(true);
  const [filter, setFilter] = useState<FilterTab>("all");

  const result: HealthResult = useMemo(() => checkResumeHealth(resume), [resume]);

  const filtered: HealthItem[] = useMemo(
    () => filter === "all" ? result.items : result.items.filter((i) => i.status === filter),
    [result, filter]
  );

  const counts = useMemo(() => ({
    error: result.items.filter((i) => i.status === "error").length,
    warn: result.items.filter((i) => i.status === "warn").length,
    ok: result.items.filter((i) => i.status === "ok").length,
  }), [result]);

  return (
    <div className={`rounded-2xl border shadow-sm overflow-hidden ${GRADE_BG[result.grade]}`}>
      {/* Header toggle */}
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center justify-between px-5 py-4 hover:bg-black/5 dark:hover:bg-white/5 transition-colors"
      >
        <div className="flex items-center gap-3">
          <Heart className="w-5 h-5 text-rose-500" />
          <div className="text-left">
            <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">Resume Health</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {counts.error > 0 ? `${counts.error} error${counts.error > 1 ? "s" : ""} · ` : ""}
              {counts.warn > 0 ? `${counts.warn} warning${counts.warn > 1 ? "s" : ""} · ` : ""}
              {counts.ok} passed
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <div className="text-right">
            <span className={`text-2xl font-black ${GRADE_COLORS[result.grade]}`}>{result.grade}</span>
            <p className="text-xs text-slate-500">{result.score}/100</p>
          </div>
          {expanded ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
        </div>
      </button>

      {expanded && (
        <div className="px-5 pb-5 space-y-4 border-t border-slate-200/50 dark:border-slate-700/50 pt-4">
          {/* Score ring + summary */}
          <div className="flex items-center gap-4">
            <div className="relative flex-shrink-0">
              <ScoreArc score={result.score} />
              <div className="absolute inset-0 flex items-center justify-center">
                <span className="text-lg font-bold text-slate-800 dark:text-slate-200">{result.score}</span>
              </div>
            </div>
            <div>
              <p className={`text-2xl font-black ${GRADE_COLORS[result.grade]}`}>Grade {result.grade}</p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {result.score >= 90 ? "Excellent — ready to send!" :
                  result.score >= 75 ? "Good — minor improvements possible." :
                  result.score >= 60 ? "Decent — fix warnings to stand out." :
                  result.score >= 45 ? "Needs work — address errors first." :
                  "Significant gaps — complete the required sections."}
              </p>
            </div>
          </div>

          {/* Filter tabs */}
          <div className="flex gap-1 p-1 bg-black/5 dark:bg-white/5 rounded-lg">
            {(["all", "error", "warn", "ok"] as FilterTab[]).map((tab) => (
              <button
                key={tab}
                onClick={() => setFilter(tab)}
                className={`flex items-center gap-1 flex-1 justify-center py-1.5 text-xs font-medium rounded-md transition-all ${
                  filter === tab
                    ? "bg-white dark:bg-slate-700 shadow-sm text-slate-800 dark:text-slate-200"
                    : "text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
                }`}
              >
                <Filter className="w-3 h-3" />
                {tab === "all" ? `All (${result.items.length})` :
                  tab === "error" ? `Errors (${counts.error})` :
                  tab === "warn" ? `Warnings (${counts.warn})` :
                  `Passed (${counts.ok})`}
              </button>
            ))}
          </div>

          {/* Items list */}
          <div className="space-y-2">
            {filtered.map((item) => (
              <div
                key={item.id}
                className={`flex items-start gap-3 p-3 rounded-xl bg-white/60 dark:bg-black/20 border border-slate-200/60 dark:border-slate-600/40 ${
                  item.step !== undefined && onJumpToStep ? "cursor-pointer hover:bg-white/80 dark:hover:bg-black/30 transition-colors" : ""
                }`}
                onClick={() => item.step !== undefined && onJumpToStep?.(item.step)}
              >
                <div className="mt-0.5">{STATUS_ICON[item.status]}</div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">{item.label}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{item.detail}</p>
                </div>
                {item.cta && item.step !== undefined && onJumpToStep && (
                  <button className="flex-shrink-0 text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline whitespace-nowrap">
                    {item.cta} →
                  </button>
                )}
              </div>
            ))}
            {filtered.length === 0 && (
              <p className="text-center text-xs text-slate-400 py-4">No items in this category.</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
