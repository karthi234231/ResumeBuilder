"use client";
import { useState, useMemo } from "react";
import { BarChart2, CheckCircle2, XCircle, ChevronDown, ChevronUp, BookOpen, ExternalLink } from "lucide-react";
import { ROLE_PROFILES, analyzeSkillGap, type GapAnalysis } from "@/lib/roleSkillMap";

interface Props {
  userSkills: string[];
}

function ReadinessArc({ score }: { score: number }) {
  const r = 36;
  const circ = 2 * Math.PI * r;
  const dash = (score / 100) * circ;
  const color = score >= 75 ? "#10b981" : score >= 50 ? "#f59e0b" : "#ef4444";
  return (
    <div className="relative w-20 h-20">
      <svg width="80" height="80" viewBox="0 0 80 80" className="rotate-[-90deg]">
        <circle cx="40" cy="40" r={r} fill="none" stroke="currentColor" className="text-slate-200 dark:text-slate-700" strokeWidth="8" />
        <circle cx="40" cy="40" r={r} fill="none" stroke={color} strokeWidth="8"
          strokeDasharray={`${dash} ${circ - dash}`} strokeLinecap="round" />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-base font-black text-slate-800 dark:text-slate-200">{score}%</span>
        <span className="text-[8px] text-slate-500 uppercase tracking-wider">ready</span>
      </div>
    </div>
  );
}

export default function SkillsGapAnalyzer({ userSkills }: Props) {
  const [expanded, setExpanded] = useState(false);
  const [selectedRole, setSelectedRole] = useState(ROLE_PROFILES[0].id);
  const [showAll, setShowAll] = useState(false);

  const analysis: GapAnalysis = useMemo(
    () => analyzeSkillGap(userSkills, selectedRole),
    [userSkills, selectedRole]
  );

  const role = ROLE_PROFILES.find((r) => r.id === selectedRole) ?? ROLE_PROFILES[0];

  return (
    <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm overflow-hidden">
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center justify-between px-5 py-4 hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-colors"
      >
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-violet-100 dark:bg-violet-900/40 flex items-center justify-center">
            <BarChart2 className="w-4 h-4 text-violet-600 dark:text-violet-400" />
          </div>
          <div className="text-left">
            <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">Skills Gap Analyzer</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {analysis.readinessScore}% readiness for {analysis.roleTitle}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className={`text-sm font-bold ${
            analysis.readinessScore >= 75 ? "text-emerald-600" :
            analysis.readinessScore >= 50 ? "text-amber-600" : "text-red-600"
          }`}>
            {analysis.readinessScore}%
          </span>
          {expanded ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
        </div>
      </button>

      {expanded && (
        <div className="px-5 pb-5 space-y-4 border-t border-slate-100 dark:border-slate-700 pt-4">
          {/* Role selector */}
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-slate-500 dark:text-slate-400 mb-2">
              Target Role
            </p>
            <div className="grid grid-cols-2 gap-1.5">
              {ROLE_PROFILES.map((role) => (
                <button
                  key={role.id}
                  onClick={() => setSelectedRole(role.id)}
                  className={`flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium border-2 transition-all text-left ${
                    selectedRole === role.id
                      ? "border-violet-500 bg-violet-50 dark:bg-violet-950/30 text-violet-700 dark:text-violet-300"
                      : "border-slate-200 dark:border-slate-600 text-slate-600 dark:text-slate-400 hover:border-slate-300"
                  }`}
                >
                  <span>{role.icon}</span>
                  <span className="truncate">{role.title}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Readiness score */}
          <div className="flex items-center gap-4 p-4 bg-slate-50 dark:bg-slate-900 rounded-xl">
            <ReadinessArc score={analysis.readinessScore} />
            <div>
              <p className="text-sm font-bold text-slate-800 dark:text-slate-200">
                {analysis.readinessScore >= 80 ? "Highly ready!" :
                 analysis.readinessScore >= 60 ? "Good foundation" :
                 analysis.readinessScore >= 40 ? "Building up" : "Getting started"}
              </p>
              <p className="text-xs text-slate-500 mt-0.5">
                {analysis.matched.length}/{role.required.length} required skills matched
              </p>
              {analysis.missingRequired.length > 0 && (
                <p className="text-xs text-red-500 mt-1">
                  Missing: <strong>{analysis.missingRequired.slice(0, 2).join(", ")}</strong>
                  {analysis.missingRequired.length > 2 ? ` +${analysis.missingRequired.length - 2} more` : ""}
                </p>
              )}
            </div>
          </div>

          {/* Matched skills */}
          {analysis.matched.length > 0 && (
            <div>
              <p className="text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-2">
                You have ({analysis.matched.length})
              </p>
              <div className="flex flex-wrap gap-1.5">
                {analysis.matched.map((s) => (
                  <span key={s} className="inline-flex items-center gap-1 bg-emerald-50 dark:bg-emerald-900/30 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-400 text-xs px-2 py-0.5 rounded-full">
                    <CheckCircle2 className="w-2.5 h-2.5" /> {s}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Missing required */}
          {analysis.missingRequired.length > 0 && (
            <div>
              <p className="text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-2">
                Required — missing ({analysis.missingRequired.length})
              </p>
              <div className="flex flex-wrap gap-1.5">
                {analysis.missingRequired.map((s) => (
                  <span key={s} className="inline-flex items-center gap-1 bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-400 text-xs px-2 py-0.5 rounded-full">
                    <XCircle className="w-2.5 h-2.5" /> {s}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Nice to have */}
          {analysis.missingNiceToHave.length > 0 && (
            <div>
              <div className="flex items-center justify-between mb-2">
                <p className="text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider">
                  Nice-to-have — missing
                </p>
                <button
                  onClick={() => setShowAll(!showAll)}
                  className="text-xs text-indigo-600 dark:text-indigo-400 hover:underline"
                >
                  {showAll ? "Show less" : `Show all (${analysis.missingNiceToHave.length})`}
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(showAll ? analysis.missingNiceToHave : analysis.missingNiceToHave.slice(0, 5)).map((s) => (
                  <span key={s} className="bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-400 text-xs px-2 py-0.5 rounded-full border border-slate-200 dark:border-slate-600">
                    {s}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Resources */}
          {role.resources.length > 0 && (
            <div className="bg-indigo-50 dark:bg-indigo-950/30 border border-indigo-100 dark:border-indigo-900 rounded-xl p-3">
              <div className="flex items-center gap-1.5 mb-2">
                <BookOpen className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                <p className="text-xs font-semibold text-indigo-700 dark:text-indigo-300">Learning Resources</p>
              </div>
              <div className="space-y-1.5">
                {role.resources.map((r) => (
                  <a
                    key={r.url}
                    href={r.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-1.5 text-xs text-indigo-600 dark:text-indigo-400 hover:underline"
                  >
                    <ExternalLink className="w-3 h-3 flex-shrink-0" />
                    {r.label}
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
