"use client";
import { useMemo } from "react";
import { useResumeStore } from "@/store/resumeStore";
import { ResumeData } from "@/types/resume";

function computeScore(resume: ResumeData): number {
  let score = 0;
  const max = 100;

  // Personal info (20pts)
  if (resume.personal.name?.trim())     score += 5;
  if (resume.personal.email?.trim())    score += 5;
  if (resume.personal.phone?.trim())    score += 5;
  if (resume.personal.location?.trim()) score += 5;

  // Summary (10pts)
  if ((resume.summary?.trim().length ?? 0) > 30) score += 10;

  // Experience (25pts)
  if (resume.experience.length >= 1) score += 10;
  if (resume.experience.length >= 2) score += 5;
  const hasGoodBullets = resume.experience.some(e => e.bullets?.some(b => b.trim().length > 30));
  if (hasGoodBullets) score += 10;

  // Education (10pts)
  if (resume.education.length >= 1) score += 10;

  // Skills (15pts)
  const totalSkills = Object.values(resume.skills ?? {}).flat().length;
  if (totalSkills >= 5)  score += 8;
  if (totalSkills >= 10) score += 7;

  // Projects (10pts)
  if ((resume.projects ?? []).length >= 1) score += 10;

  // Certifications (5pts)
  if ((resume.certifications ?? []).length >= 1) score += 5;

  // Achievements (5pts)
  if ((resume.achievements ?? []).length >= 1) score += 5;

  return Math.min(Math.round(score), max);
}

export default function ScoreBar() {
  const { resume } = useResumeStore();
  const score = useMemo(() => computeScore(resume), [resume]);

  const color =
    score >= 70 ? "bg-emerald-500"
    : score >= 40 ? "bg-amber-500"
    : "bg-red-500";

  const label =
    score >= 70 ? "text-emerald-600 dark:text-emerald-400"
    : score >= 40 ? "text-amber-600 dark:text-amber-400"
    : "text-red-600 dark:text-red-400";

  return (
    <div
      className="flex items-center gap-3 px-4 py-2 border-b border-slate-100 dark:border-slate-700 bg-white dark:bg-slate-800 shrink-0"
      role="progressbar"
      aria-valuenow={score}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label="Resume strength"
    >
      <span className="text-[11px] text-slate-500 dark:text-slate-400 shrink-0 font-medium">
        Strength
      </span>
      <div className="flex-1 h-1.5 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-500 ease-out ${color}`}
          style={{ width: `${score}%` }}
        />
      </div>
      <span className={`text-[11px] font-semibold shrink-0 tabular-nums ${label}`}>
        {score}%
      </span>
      <span aria-live="polite" className="sr-only">{score}% resume strength</span>
    </div>
  );
}
