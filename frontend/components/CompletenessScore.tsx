"use client";
import { useMemo } from "react";
import { useResumeStore } from "@/store/resumeStore";
import { ResumeData } from "@/types/resume";

interface Check {
  label: string;
  done: boolean;
  points: number;
  step: number;
}

function calcScore(resume: ResumeData): { score: number; checks: Check[] } {
  const hasBulletWithNumber = resume.experience.some((e) =>
    e.bullets.some((b) => /\d/.test(b))
  );
  const checks: Check[] = [
    {
      label: "Name, email & phone",
      done: !!(resume.personal.name && resume.personal.email && resume.personal.phone),
      points: 15,
      step: 1,
    },
    {
      label: "LinkedIn or GitHub",
      done: !!(resume.personal.linkedin || resume.personal.github),
      points: 5,
      step: 1,
    },
    {
      label: "Summary (50+ chars)",
      done: resume.summary.length >= 50,
      points: 10,
      step: 2,
    },
    {
      label: "At least 1 experience",
      done: resume.experience.length >= 1,
      points: 15,
      step: 3,
    },
    {
      label: "Bullets contain numbers",
      done: hasBulletWithNumber,
      points: 10,
      step: 3,
    },
    {
      label: "Education filled",
      done:
        resume.education.length > 0 &&
        !!(resume.education[0].degree || resume.education[0].institution),
      points: 10,
      step: 4,
    },
    {
      label: "3+ technical skills",
      done: Object.values(resume.skills).flat().length >= 3,
      points: 10,
      step: 5,
    },
    {
      label: "At least 1 project",
      done: resume.projects.length >= 1,
      points: 15,
      step: 6,
    },
    {
      label: "Project has highlights",
      // LOGIC-06: Guard against empty projects array — prevents score gaming by clicking
      // "Add Project" without filling anything in. Both conditions must be true.
      done: resume.projects.length > 0 && resume.projects.some((p) => p.bullets.filter(Boolean).length >= 1),
      points: 5,
      step: 6,
    },
    {
      label: "At least 1 certification",
      done: resume.certifications.length >= 1,
      points: 5,
      step: 7,
    },
  ];

  const score = checks.filter((c) => c.done).reduce((sum, c) => sum + c.points, 0);
  return { score, checks };
}

export default function CompletenessScore() {
  // PERF-01: Use granular selectors to avoid re-rendering on unrelated store changes
  const resume = useResumeStore((s) => s.resume);
  const setStep = useResumeStore((s) => s.setStep);
  // PERF-02: Memoize score calculation so it only re-runs when resume changes
  const { score, checks } = useMemo(() => calcScore(resume), [resume]);

  const color =
    score >= 70 ? "text-emerald-600" :
    score >= 40 ? "text-amber-500"   : "text-red-500";

  const barColor =
    score >= 70 ? "bg-emerald-500" :
    score >= 40 ? "bg-amber-400"   : "bg-red-400";

  const label =
    score >= 80 ? "Strong" :
    score >= 60 ? "Good"   :
    score >= 40 ? "Fair"   : "Weak";

  const failing = checks.filter((c) => !c.done).slice(0, 3);

  return (
    <div className="px-4 pt-3 pb-2 shrink-0 border-b border-slate-100 dark:border-slate-700">
      <div className="flex items-center justify-between mb-1.5">
        <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
          Completeness
        </span>
        <span className={`text-xs font-bold tabular-nums ${color}`}>
          {score}/100 · {label}
        </span>
      </div>

      {/* Progress bar */}
      <div className="h-1.5 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden mb-2">
        <div
          className={`h-full rounded-full transition-all duration-500 ${barColor}`}
          style={{ width: `${score}%` }}
        />
      </div>

      {/* Failing checks — quick jump */}
      {failing.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {failing.map((c) => (
            <button
              key={c.label}
              onClick={() => setStep(c.step)}
              className="text-[10px] px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-400
                         hover:bg-indigo-50 dark:hover:bg-indigo-900/40 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors"
              title={`Go to step ${c.step}`}
            >
              + {c.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
