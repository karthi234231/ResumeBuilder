"use client";
import { useMemo } from "react";
import { useResumeStore } from "@/store/resumeStore";
import { runAllRules, resumeToText, computeWeightedScore } from "@/lib/atsRules";

interface Props {
  pageCount?: number; // passed from LivePreview overflow detection
}

export default function StatusBar({ pageCount = 1 }: Props) {
  const resume     = useResumeStore((s) => s.resume);
  const targetRole = useResumeStore((s) => s.targetRole);

  const resumeText = useMemo(() => resumeToText(resume), [resume]);
  const categories = useMemo(() => runAllRules(resume), [resume]);
  const weighted   = useMemo(
    () => computeWeightedScore(categories, resume, targetRole),
    [categories, resume, targetRole]
  );
  const score = weighted.overall;

  const wordCount = useMemo(
    () => resumeText.split(/\s+/).filter(Boolean).length,
    [resumeText]
  );

  const scoreColor =
    score >= 80 ? "#10b981" :
    score >= 60 ? "#f59e0b" : "#ef4444";

  return (
    <div className="fixed bottom-0 left-0 right-0 z-30 h-7 flex items-center gap-0
                    bg-slate-900 dark:bg-slate-950
                    border-t border-slate-700 dark:border-slate-800
                    text-[11px] font-mono select-none">

      {/* ATS Score — colored background pill on left */}
      <div
        className="h-full flex items-center px-3 gap-1.5 shrink-0"
        style={{ backgroundColor: scoreColor + "22", borderRight: `1px solid ${scoreColor}44` }}
        title="ATS Score"
      >
        <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: scoreColor }} />
        <span style={{ color: scoreColor }} className="font-bold">ATS {score}</span>
      </div>

      {/* Page count */}
      <div className="h-full flex items-center px-3 gap-1 shrink-0 border-r border-slate-700 text-slate-400">
        <span>{pageCount} {pageCount === 1 ? "pg" : "pgs"}</span>
      </div>

      {/* Word count */}
      <div className="h-full flex items-center px-3 gap-1 shrink-0 border-r border-slate-700 text-slate-400">
        <span>{wordCount} words</span>
      </div>

      {/* Keyboard hint — hidden on small screens */}
      <div className="hidden xl:flex h-full items-center px-3 gap-1 shrink-0 border-r border-slate-700 text-slate-500">
        <span>Ctrl+Z undo · Ctrl+B bold · Tab next field</span>
      </div>

      {/* Spacer */}
      <div className="flex-1" />

      {/* Auto-save — right side */}
      <div className="h-full flex items-center px-3 gap-1.5 shrink-0 border-l border-slate-700 text-slate-400">
        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />
        <span>Auto-saved</span>
      </div>
    </div>
  );
}
