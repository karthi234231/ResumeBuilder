"use client";
import { useMemo } from "react";
import { useResumeStore } from "@/store/resumeStore";
import { runAllRules, resumeToText, computeWeightedScore } from "@/lib/atsRules";
import { getScoreThreshold } from "@/lib/atsRules";
import { ShieldCheck, ChevronRight, AlertTriangle, XCircle } from "lucide-react";

interface Props {
  onOpenFull?: () => void; // callback to open/scroll to full ATS panel
}

export default function ATSMiniWidget({ onOpenFull }: Props) {
  const resume     = useResumeStore((s) => s.resume);
  const targetRole = useResumeStore((s) => s.targetRole);

  const categories = useMemo(() => runAllRules(resume), [resume]);
  const weighted   = useMemo(
    () => computeWeightedScore(categories, resume, targetRole),
    [categories, resume, targetRole]
  );

  const score     = weighted.overall;
  const threshold = useMemo(() => getScoreThreshold(score), [score]);

  // Top 3 failing rules, critical first
  const issues = useMemo(() => {
    const sev = { critical: 3, important: 2, minor: 1 } as const;
    return categories
      .flatMap((c) => c.rules)
      .filter((r) => !r.passed)
      .sort((a, b) => sev[b.severity] - sev[a.severity])
      .slice(0, 3);
  }, [categories]);

  const color =
    score >= 80 ? "#10b981" :
    score >= 60 ? "#f59e0b" : "#ef4444";

  // Mini score ring
  const r    = 20;
  const circ = 2 * Math.PI * r;
  const dash = (score / 100) * circ;

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 overflow-hidden">
      {/* Header row */}
      <div className="flex items-center gap-3 p-3 border-b border-slate-100 dark:border-slate-700">
        {/* Mini ring */}
        <div className="relative shrink-0">
          <svg width={52} height={52} viewBox="0 0 52 52">
            <circle cx={26} cy={26} r={r} fill="none" stroke="var(--ring-track)" strokeWidth={6} />
            <circle cx={26} cy={26} r={r} fill="none" stroke={color} strokeWidth={6}
              strokeDasharray={`${dash} ${circ}`} strokeLinecap="round"
              transform="rotate(-90 26 26)"
              style={{ transition: "stroke-dasharray 0.6s ease" }} />
            <text x={26} y={30} textAnchor="middle" fontSize={13} fontWeight={800} fill={color}>{score}</text>
          </svg>
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" style={{ color }} />
            <span className="text-xs font-bold text-slate-900 dark:text-slate-100">ATS Score</span>
          </div>
          <p className="text-[11px] font-semibold mt-0.5" style={{ color }}>
            {threshold.label}
          </p>
          <p className="text-[10px] text-slate-400 mt-0.5 leading-tight">{threshold.context}</p>
        </div>
      </div>

      {/* Issues list */}
      {issues.length > 0 ? (
        <div className="divide-y divide-slate-50 dark:divide-slate-700/50">
          {issues.map((issue) => (
            <div key={issue.id} className="flex items-start gap-2 px-3 py-2">
              {issue.severity === "critical"
                ? <XCircle className="w-3.5 h-3.5 text-red-500 shrink-0 mt-px" />
                : <AlertTriangle className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-px" />}
              <span className="text-[11px] text-slate-600 dark:text-slate-400 leading-snug line-clamp-2">
                {issue.tip ?? issue.message}
              </span>
            </div>
          ))}
        </div>
      ) : (
        <div className="px-3 py-2.5">
          <p className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">
            ✓ No critical issues found
          </p>
        </div>
      )}

      {/* Full report link */}
      <button
        onClick={onOpenFull}
        className="w-full flex items-center justify-between px-3 py-2 text-[11px] font-semibold text-indigo-600 dark:text-indigo-400
                   bg-indigo-50 dark:bg-indigo-900/20 hover:bg-indigo-100 dark:hover:bg-indigo-900/30
                   border-t border-slate-100 dark:border-slate-700 transition-colors"
      >
        Full ATS Report
        <ChevronRight className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}
