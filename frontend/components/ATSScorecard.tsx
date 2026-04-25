"use client";
import { useState, useMemo, useCallback, useEffect } from "react";
import { useResumeStore } from "@/store/resumeStore";
import {
  runAllRules, resumeToText,
  computeWeightedScore, getScoreThreshold,
  WeightedScoreBreakdown, ScoreThreshold,
  CategoryResult, RuleResult,
} from "@/lib/atsRules";
import { matchJD, JDMatchResult } from "@/lib/jdMatcher";
import { getMissingKeywords, getDetailedKeywordMatch, ROLE_LABELS, TargetRole } from "@/lib/ats/keywordDB";
import { scoreBullet } from "@/lib/ats/bulletScorer";
import { getBenchmarkText, getBenchmarkPct } from "@/lib/ats/benchmarks";
import { computeReadability } from "@/lib/ats/readability";
import { analyzeWritingQuality } from "@/lib/ats/passiveVoice";
import {
  Shield, ChevronDown, ChevronUp, CheckCircle2, XCircle,
  AlertCircle, Sparkles, X, FileText, TrendingUp,
  Zap, Target, BookOpen, PenLine, Building2,
} from "lucide-react";
import {
  simulateTaleo, simulateWorkday, simulateGreenhouse,
  TaleoResult, WorkdayResult, GreenhouseResult,
} from "@/lib/ats/platformSimulator";

// ─────────────────────────────────────────
// Score ring (SVG donut)
// ─────────────────────────────────────────
function ScoreRing({ score, size = 96 }: { score: number; size?: number }) {
  const r    = 38;
  const circ = 2 * Math.PI * r;
  const dash = (score / 100) * circ;
  const color =
    score >= 80 ? "#059669" :
    score >= 60 ? "#d97706" :
    score >= 40 ? "#ea580c" : "#dc2626";
  const label =
    score >= 80 ? "Excellent" :
    score >= 60 ? "Good"      :
    score >= 40 ? "Fair"      : "Needs Work";

  return (
    <div className="flex flex-col items-center gap-1">
      <svg width={size} height={size} viewBox="0 0 100 100" role="img" aria-label={`ATS score: ${score} out of 100 — ${label}`}>
        <title>{`ATS score: ${score}/100 — ${label}`}</title>
        <circle cx="50" cy="50" r={r} fill="none" stroke="var(--ring-track)" strokeWidth="9" />
        <circle cx="50" cy="50" r={r} fill="none" stroke={color} strokeWidth="9"
          strokeDasharray={`${dash} ${circ}`} strokeLinecap="round"
          transform="rotate(-90 50 50)"
          style={{ transition: "stroke-dasharray 0.7s ease" }} />
        <text x="50" y="44" textAnchor="middle" fontSize="19" fontWeight="800" fill={color}>{score}</text>
        <text x="50" y="58" textAnchor="middle" fontSize="9"  fill="#94a3b8">/100</text>
      </svg>
      <span className="text-xs font-semibold" style={{ color }}>{label}</span>
    </div>
  );
}

// ─────────────────────────────────────────
// Threshold badge — ATS filter tier label
// ─────────────────────────────────────────
function ThresholdBadge({ threshold }: { threshold: ScoreThreshold }) {
  const icon = threshold.passes ? "✓" : "✗";
  return (
    <div
      className="flex items-start gap-2 px-3 py-2 rounded-xl border text-xs"
      style={{
        borderColor: threshold.color + "44",
        backgroundColor: threshold.color + "12",
      }}
    >
      <span className="font-black shrink-0 mt-px" style={{ color: threshold.color }}>{icon}</span>
      <div className="min-w-0">
        <span className="font-bold" style={{ color: threshold.color }}>{threshold.label}</span>
        <p className="text-slate-500 dark:text-slate-400 mt-0.5 leading-tight">{threshold.context}</p>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────
// Score breakdown — 5-component formula bars
// ─────────────────────────────────────────
const BREAKDOWN_ITEMS: Array<{
  key: keyof WeightedScoreBreakdown;
  label: string;
  weight: number;
  tip: string;
}> = [
  { key: "keyword",      label: "Keywords",      weight: 45, tip: "Weighted 3:1 (critical:important) match against role keyword database + section placement bonus" },
  { key: "experience",   label: "Experience",    weight: 25, tip: "Completeness of work history — titles, companies, dates, bullets, and action verbs" },
  { key: "education",    label: "Education",     weight: 15, tip: "Degree, institution, graduation year, GPA, and honors fields" },
  { key: "completeness", label: "Completeness",  weight: 10, tip: "Presence of all major resume sections — summary, projects, certifications" },
  { key: "certification",label: "Certifications",weight:  5, tip: "Verified credentials add high-value keywords; required for some ATS filters" },
];

function ScoreBreakdown({ breakdown, sectionPlacementBonus }: {
  breakdown: WeightedScoreBreakdown;
  sectionPlacementBonus: number;
}) {
  return (
    <div className="space-y-2">
      <p className="text-[10px] font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
        Score Formula — ATS Research §2.5
      </p>
      {BREAKDOWN_ITEMS.map(({ key, label, weight, tip }) => {
        const val = breakdown[key];
        const barColor =
          val >= 80 ? "#059669" :
          val >= 60 ? "#d97706" :
          val >= 40 ? "#ea580c" : "#dc2626";
        return (
          <div key={key} className="group relative">
            <div className="flex items-center gap-2">
              <span className="text-[10px] text-slate-400 dark:text-slate-500 w-[76px] shrink-0 truncate">{label}</span>
              <span className="text-[9px] font-semibold text-slate-300 dark:text-slate-600 shrink-0 w-7 text-right">{weight}%</span>
              <div className="flex-1 h-1.5 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-700"
                  style={{ width: `${val}%`, backgroundColor: barColor }}
                />
              </div>
              <span
                className="text-[10px] font-bold tabular-nums shrink-0 w-7 text-right"
                style={{ color: barColor }}
              >
                {val}%
              </span>
            </div>
            {/* Tooltip on hover */}
            <div className="hidden group-hover:block absolute z-20 left-0 top-full mt-1 p-2 bg-slate-800 dark:bg-slate-900 text-white text-[10px] rounded-lg max-w-[230px] shadow-lg pointer-events-none leading-snug">
              {tip}
              {key === "keyword" && sectionPlacementBonus > 0 && (
                <span className="block mt-1 text-emerald-400">
                  +{sectionPlacementBonus}pt section-placement bonus applied
                </span>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ─────────────────────────────────────────
// Quick Wins — top 3 highest-impact issues
// ─────────────────────────────────────────
const SEV_W: Record<RuleResult["severity"], number> = { critical: 5, important: 3, minor: 1 };

function QuickWins({ categories }: { categories: CategoryResult[] }) {
  const wins = useMemo(
    () =>
      categories
        .flatMap((c) => c.rules)
        .filter((r) => !r.passed)
        .sort((a, b) => SEV_W[b.severity] - SEV_W[a.severity])
        .slice(0, 3),
    [categories]
  );

  if (wins.length === 0) {
    return (
      <div className="flex items-center gap-2 p-3 rounded-xl bg-emerald-50 dark:bg-emerald-900/30 border border-emerald-100 dark:border-emerald-800">
        <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
        <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">All checks passed — your resume is ATS-ready!</p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
        <Zap className="w-3.5 h-3.5 text-amber-500" />
        Quick Wins
      </p>
      {wins.map((w, i) => (
        <div
          key={w.id}
          className={[
            "flex items-start gap-2.5 p-3 rounded-xl border text-xs",
            w.severity === "critical"
              ? "bg-red-50 dark:bg-red-900/30 border-red-100 dark:border-red-800 text-red-700 dark:text-red-300"
              : w.severity === "important"
                ? "bg-amber-50 dark:bg-amber-900/30 border-amber-100 dark:border-amber-800 text-amber-700 dark:text-amber-300"
                : "bg-slate-50 dark:bg-slate-700 border-slate-100 dark:border-slate-600 text-slate-600 dark:text-slate-300",
          ].join(" ")}
        >
          <span className="font-bold shrink-0 mt-px">{i + 1}.</span>
          <div className="flex-1 min-w-0">
            <p className="font-semibold">{w.tip ?? w.label}</p>
            <p className="mt-0.5 opacity-80">{w.description}</p>
          </div>
          <span className="shrink-0 font-bold opacity-70">+{SEV_W[w.severity]}pts</span>
        </div>
      ))}
    </div>
  );
}

// ─────────────────────────────────────────
// Missing role-specific keywords
// ─────────────────────────────────────────
function MissingKeywords({
  resumeText, role, onAddSkill,
}: {
  resumeText: string;
  role: TargetRole;
  onAddSkill: (skill: string) => void;
}) {
  const detail = useMemo(
    () => getDetailedKeywordMatch(resumeText, role),
    [resumeText, role]
  );
  // Also get the capped display list (important capped at 8 for display)
  const { critical: missingCritDisplay, important: missingImpDisplay } = useMemo(
    () => getMissingKeywords(resumeText, role),
    [resumeText, role]
  );

  const allClear = detail.missingCritical.length === 0 && detail.missingImportant.length === 0;

  return (
    <div className="space-y-3">
      {/* Keyword tier summary bar */}
      <div className="grid grid-cols-3 gap-1.5">
        {[
          {
            label: "Critical",
            found: detail.criticalFound,
            total: detail.criticalTotal,
            foundColor: "#059669",
            missingColor: "#dc2626",
            bgCls: detail.criticalFound === detail.criticalTotal
              ? "bg-emerald-50 dark:bg-emerald-900/20 border-emerald-100 dark:border-emerald-800"
              : "bg-red-50 dark:bg-red-900/20 border-red-100 dark:border-red-800",
            textCls: detail.criticalFound === detail.criticalTotal
              ? "text-emerald-700 dark:text-emerald-400"
              : "text-red-700 dark:text-red-400",
            weight: "3× weight",
          },
          {
            label: "Important",
            found: detail.importantFound,
            total: detail.importantTotal,
            foundColor: "#059669",
            missingColor: "#d97706",
            bgCls: detail.importantFound === detail.importantTotal
              ? "bg-emerald-50 dark:bg-emerald-900/20 border-emerald-100 dark:border-emerald-800"
              : "bg-amber-50 dark:bg-amber-900/20 border-amber-100 dark:border-amber-800",
            textCls: detail.importantFound === detail.importantTotal
              ? "text-emerald-700 dark:text-emerald-400"
              : "text-amber-700 dark:text-amber-400",
            weight: "1× weight",
          },
          {
            label: "Bonus",
            found: detail.bonusFound,
            total: detail.bonusTotal,
            foundColor: "#059669",
            missingColor: "#94a3b8",
            bgCls: "bg-slate-50 dark:bg-slate-700 border-slate-100 dark:border-slate-600",
            textCls: "text-slate-600 dark:text-slate-300",
            weight: "0.5× weight",
          },
        ].map(({ label, found, total, bgCls, textCls, weight }) => (
          <div key={label} className={`rounded-lg p-2 text-center border ${bgCls}`}>
            <p className={`text-sm font-black tabular-nums ${textCls}`}>{found}<span className="text-[10px] font-medium opacity-60">/{total}</span></p>
            <p className="text-[9px] font-semibold text-slate-500 dark:text-slate-400">{label}</p>
            <p className="text-[9px] text-slate-400 dark:text-slate-500">{weight}</p>
          </div>
        ))}
      </div>

      {/* Weighted score bar */}
      <div className="flex items-center gap-2">
        <span className="text-[10px] text-slate-400 dark:text-slate-500 shrink-0">Keyword score</span>
        <div className="flex-1 h-1.5 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
          <div
            className="h-full rounded-full transition-all duration-700"
            style={{
              width: `${detail.weightedScore}%`,
              backgroundColor: detail.weightedScore >= 80 ? "#059669" : detail.weightedScore >= 60 ? "#d97706" : "#dc2626",
            }}
          />
        </div>
        <span className="text-[10px] font-bold tabular-nums shrink-0"
          style={{ color: detail.weightedScore >= 80 ? "#059669" : detail.weightedScore >= 60 ? "#d97706" : "#dc2626" }}>
          {detail.weightedScore}%
        </span>
      </div>

      {allClear ? (
        <div className="flex items-center gap-2 p-3 rounded-xl bg-emerald-50 dark:bg-emerald-900/30 border border-emerald-100 dark:border-emerald-800">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
            All role keywords present — excellent keyword coverage!
          </p>
        </div>
      ) : (
        <>
          {missingCritDisplay.length > 0 && (
            <div>
              <p className="text-[11px] font-semibold text-red-600 mb-1.5 flex items-center gap-1">
                <XCircle className="w-3.5 h-3.5" />
                Critical missing ({missingCritDisplay.length}) — 3× ATS weight
              </p>
              <div className="flex flex-wrap gap-1.5">
                {missingCritDisplay.map((kw) => (
                  <button
                    key={kw}
                    onClick={() => onAddSkill(kw)}
                    title="Click to add to Skills"
                    className="text-[11px] px-2.5 py-1 rounded-full bg-red-50 border border-red-200
                               text-red-700 font-medium hover:bg-red-100 transition-colors"
                  >
                    + {kw}
                  </button>
                ))}
              </div>
            </div>
          )}
          {missingImpDisplay.length > 0 && (
            <div>
              <p className="text-[11px] font-semibold text-amber-600 mb-1.5 flex items-center gap-1">
                <AlertCircle className="w-3.5 h-3.5" /> Important missing ({missingImpDisplay.length})
              </p>
              <div className="flex flex-wrap gap-1.5">
                {missingImpDisplay.map((kw) => (
                  <button
                    key={kw}
                    onClick={() => onAddSkill(kw)}
                    title="Click to add to Skills"
                    className="text-[11px] px-2.5 py-1 rounded-full bg-amber-50 border border-amber-200
                               text-amber-700 font-medium hover:bg-amber-100 transition-colors"
                  >
                    + {kw}
                  </button>
                ))}
              </div>
            </div>
          )}
          <p className="text-[10px] text-slate-400 dark:text-slate-500">Click a keyword to add it to your Skills section</p>
        </>
      )}
    </div>
  );
}

// ─────────────────────────────────────────
// Per-bullet impact scores
// ─────────────────────────────────────────
function BulletScoreList({ bullets, label }: { bullets: string[]; label: string }) {
  // PERF-04: memoize scored bullets to avoid re-running scoreBullet on every render
  const scoredBullets = useMemo(
    () => bullets.filter((b) => b.trim()).map((b) => ({ bullet: b, ...scoreBullet(b) })),
    [bullets]
  );

  if (scoredBullets.length === 0) return null;

  return (
    <div className="space-y-1.5">
      <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">{label}</p>
      {scoredBullets.map(({ bullet: b, score, color, tip }, i) => {
        const pct = score * 10;
        const short = b.length > 60 ? b.slice(0, 57) + "…" : b;
        return (
          <div key={i} className="relative flex items-center gap-2 group">
            <div className="flex-1 min-w-0">
              <p className="text-[11px] text-slate-600 dark:text-slate-300 truncate">{short}</p>
              <div className="h-1 bg-slate-100 dark:bg-slate-700 rounded-full mt-0.5 overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{ width: `${pct}%`, backgroundColor: color }}
                />
              </div>
            </div>
            <span
              className="text-[10px] font-bold tabular-nums shrink-0 w-8 text-right"
              style={{ color }}
            >
              {score}/10
            </span>
            {score < 6 && (
              <div className="hidden group-hover:block absolute z-10 top-full left-0 mt-1 p-2 bg-slate-800 text-white text-[10px] rounded-lg max-w-[200px] shadow-lg pointer-events-none">
                {tip}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

// ─────────────────────────────────────────
// Category bar (collapsible)
// ─────────────────────────────────────────
function CategoryBar({ cat, defaultOpen = false }: { cat: CategoryResult; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  const pct      = cat.maxScore === 0 ? 100 : Math.round((cat.score / cat.maxScore) * 100);
  const failed   = cat.rules.filter((r) => !r.passed);
  const barColor =
    pct >= 80 ? "bg-emerald-500" :
    pct >= 60 ? "bg-amber-500"   :
    pct >= 40 ? "bg-orange-500"  : "bg-red-500";

  return (
    <div className="card overflow-hidden">
      <button
        onClick={() => setOpen((o) => !o)}
        className="w-full px-4 py-3 flex items-center gap-3 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors text-left"
      >
        <span className="text-base shrink-0">{cat.icon}</span>
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between mb-1">
            <span className="text-sm font-semibold text-slate-800 dark:text-slate-200">{cat.name}</span>
            <span
              className="text-xs font-bold tabular-nums ml-2 shrink-0"
              style={{ color: pct >= 80 ? "#059669" : pct >= 60 ? "#d97706" : "#dc2626" }}
            >
              {pct}%
            </span>
          </div>
          <div className="h-1.5 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-500 ${barColor}`}
              style={{ width: `${pct}%` }}
            />
          </div>
          {failed.length > 0 && !open && (
            <p className="text-[10px] text-slate-400 dark:text-slate-500 mt-0.5">
              {failed.length} issue{failed.length > 1 ? "s" : ""} — expand to see fixes
            </p>
          )}
        </div>
        {open
          ? <ChevronUp className="w-4 h-4 text-slate-400 shrink-0" />
          : <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />}
      </button>

      {open && (
        <div className="border-t border-slate-100 dark:border-slate-700 divide-y divide-slate-50 dark:divide-slate-700">
          {cat.rules.map((rule) => <RuleRow key={rule.id} rule={rule} />)}
        </div>
      )}
    </div>
  );
}

function RuleRow({ rule }: { rule: RuleResult }) {
  const icon = rule.passed
    ? <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
    : rule.severity === "critical"
      ? <XCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
      : <AlertCircle className={`w-4 h-4 shrink-0 mt-0.5 ${rule.severity === "important" ? "text-amber-500" : "text-slate-400"}`} />;

  const badge = {
    critical:  "bg-red-100 dark:bg-red-900/40 text-red-700 dark:text-red-300",
    important: "bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300",
    minor:     "bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-400",
  }[rule.severity];

  return (
    <div className="px-4 py-2.5 flex items-start gap-3 bg-white dark:bg-slate-800">
      {icon}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <span className={`text-sm font-medium ${rule.passed ? "text-slate-700 dark:text-slate-300" : "text-slate-900 dark:text-slate-100"}`}>
            {rule.label}
          </span>
          <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full ${badge}`}>
            {rule.severity}
          </span>
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{rule.description}</p>
        {!rule.passed && rule.tip && (
          <p className="text-xs text-indigo-600 dark:text-indigo-400 mt-1 font-medium">→ {rule.tip}</p>
        )}
      </div>
    </div>
  );
}

// ─────────────────────────────────────────
// JD match panel (unchanged — already great)
// ─────────────────────────────────────────
function JDMatchPanel({ resume }: { resume: ReturnType<typeof useResumeStore.getState>["resume"] }) {
  const [jd, setJd]       = useState("");
  const [result, setResult] = useState<JDMatchResult | null>(null);

  const analyze = useCallback(() => {
    if (!jd.trim() || jd.length < 20) return;
    setResult(matchJD(jd, resume));
  }, [jd, resume]);

  const critical  = result?.keywords.filter((k) => k.importance === "critical") ?? [];
  const important = result?.keywords.filter((k) => k.importance === "important") ?? [];
  const critFound = critical.filter((k) => k.found).length;
  const impFound  = important.filter((k) => k.found).length;

  return (
    <div className="card p-5">
      <div className="flex items-center gap-2.5 mb-4">
        <div className="w-8 h-8 rounded-lg bg-indigo-50 dark:bg-indigo-900/40 flex items-center justify-center shrink-0">
          <FileText className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
        </div>
        <div>
          <h3 className="font-semibold text-slate-900 dark:text-slate-100 text-sm">Job Description Match</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">Paste a JD to check keyword overlap — instant, no API</p>
        </div>
        <span className="ml-auto text-[10px] font-semibold bg-indigo-100 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-300 px-2 py-0.5 rounded-full">
          Free
        </span>
      </div>

      {!result ? (
        <div className="space-y-3">
          <textarea
            rows={4}
            className="input-base resize-none text-xs leading-relaxed"
            placeholder="Paste the job description here…"
            value={jd}
            onChange={(e) => setJd(e.target.value)}
          />
          <div className="flex items-center justify-between">
            <p className="text-xs text-slate-400 dark:text-slate-500">{jd.length} chars · instant</p>
            <button
              onClick={analyze}
              disabled={jd.trim().length < 20}
              className="btn-primary text-xs py-2 px-4"
            >
              <Sparkles className="w-3.5 h-3.5" /> Analyse JD
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-4 animate-fade-in">
          <div className="flex items-center gap-4 p-3 rounded-xl bg-slate-50 dark:bg-slate-700 border border-slate-200 dark:border-slate-600">
            <ScoreRing score={result.matchScore} size={76} />
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mb-0.5">JD Match Score</p>
              <div className="flex gap-3 mt-1 text-xs">
                <span className={critFound === critical.length ? "text-emerald-600" : "text-amber-600"}>
                  <strong>{critFound}/{critical.length}</strong> critical
                </span>
                <span className="text-slate-400 dark:text-slate-500">·</span>
                <span className="text-slate-600 dark:text-slate-300">
                  <strong>{impFound}/{important.length}</strong> important
                </span>
              </div>
            </div>
            <button onClick={() => setResult(null)} aria-label="Close JD match results" className="ml-auto btn-ghost p-1.5 self-start">
              <X className="w-4 h-4" />
            </button>
          </div>

          {result.missingCritical.length > 0 && (
            <div>
              <p className="text-xs font-semibold text-red-700 mb-1.5 flex items-center gap-1">
                <XCircle className="w-3.5 h-3.5" /> Missing Critical Keywords
              </p>
              <div className="flex flex-wrap gap-1.5">
                {result.missingCritical.map((k) => (
                  <span key={k} className="text-xs px-2.5 py-1 rounded-full bg-red-50 border border-red-200 text-red-700 font-medium">
                    {k}
                  </span>
                ))}
              </div>
            </div>
          )}

          <div>
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">All Keywords from JD</p>
            <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto pr-1">
              {result.keywords.map((k) => (
                <span key={k.keyword} className={`text-xs px-2.5 py-1 rounded-full font-medium border ${
                  k.found
                    ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                    : k.importance === "critical"
                      ? "bg-red-50 border-red-200 text-red-600"
                      : k.importance === "important"
                        ? "bg-amber-50 border-amber-200 text-amber-600"
                        : "bg-slate-50 dark:bg-slate-700 border-slate-200 dark:border-slate-600 text-slate-500 dark:text-slate-400"
                }`}>
                  {k.found ? "✓ " : ""}{k.keyword}
                </span>
              ))}
            </div>
          </div>

          {result.recommendedToAdd.length > 0 && (
            <div>
              <p className="text-xs font-semibold text-indigo-700 mb-1.5 flex items-center gap-1.5">
                <TrendingUp className="w-3.5 h-3.5" /> Add these to boost score
              </p>
              <div className="flex flex-wrap gap-1.5">
                {result.recommendedToAdd.map((k) => (
                  <span key={k} className="text-xs px-2.5 py-1 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 font-medium">
                    + {k}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ─────────────────────────────────────────
// Platform Simulator panels
// ─────────────────────────────────────────

function TierDot({ tier }: { tier: "weak" | "moderate" | "strong" | "low" | "medium" | "high" }) {
  const good  = tier === "strong" || tier === "high";
  const mid   = tier === "moderate" || tier === "medium";
  const color = good ? "#059669" : mid ? "#d97706" : "#dc2626";
  const label = good ? "Strong" : mid ? "Moderate" : "Weak";
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-bold" style={{ color }}>
      <span className="w-2 h-2 rounded-full inline-block" style={{ backgroundColor: color }} />
      {label}
    </span>
  );
}

function PlatformScoreBar({ score, color }: { score: number; color: string }) {
  return (
    <div className="flex items-center gap-2">
      <div className="flex-1 h-2 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
        <div className="h-full rounded-full transition-all duration-700" style={{ width: `${score}%`, backgroundColor: color }} />
      </div>
      <span className="text-xs font-black tabular-nums w-8 text-right" style={{ color }}>{score}</span>
    </div>
  );
}

function TaleoPanel({ result }: { result: TaleoResult }) {
  const color = result.exactHits >= 15 ? "#059669" : result.exactHits >= 10 ? "#d97706" : "#dc2626";
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-bold text-slate-900 dark:text-slate-100">Taleo / Oracle HCM</p>
          <p className="text-[11px] text-slate-400 mt-0.5">Exact-substring keyword gate · used by ~30% of Fortune 500</p>
        </div>
        <TierDot tier={result.passTier} />
      </div>

      <PlatformScoreBar score={result.score} color={color} />

      <div className="grid grid-cols-2 gap-2 text-center">
        <div className="rounded-xl p-2.5 bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-100 dark:border-emerald-800">
          <p className="text-xl font-black text-emerald-600 dark:text-emerald-400">{result.exactHits}</p>
          <p className="text-[10px] text-slate-400">Exact hits</p>
        </div>
        <div className="rounded-xl p-2.5 bg-red-50 dark:bg-red-900/20 border border-red-100 dark:border-red-800">
          <p className="text-xl font-black text-red-500">{result.missedKeywords.length}</p>
          <p className="text-[10px] text-slate-400">Missed keywords</p>
        </div>
      </div>

      <div className="rounded-xl p-3 border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
        <span className="font-semibold text-slate-800 dark:text-slate-200 block mb-1">Recruiter insight</span>
        {result.tip}
      </div>

      {result.missedKeywords.length > 0 && (
        <div>
          <p className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">
            Add these verbatim (top {Math.min(8, result.missedKeywords.length)})
          </p>
          <div className="flex flex-wrap gap-1.5">
            {result.missedKeywords.slice(0, 8).map((kw) => (
              <span key={kw} className="text-[11px] px-2 py-0.5 rounded-full bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-700 text-red-600 dark:text-red-400 font-medium">
                {kw}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function WorkdayPanel({ result }: { result: WorkdayResult }) {
  const color = result.score >= 75 ? "#059669" : result.score >= 55 ? "#d97706" : "#dc2626";
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-bold text-slate-900 dark:text-slate-100">Workday / HiredScore AI</p>
          <p className="text-[11px] text-slate-400 mt-0.5">Skills ontology + semantic expansion · handles plurals & gerunds</p>
        </div>
        <TierDot tier={result.confidenceTier} />
      </div>

      <PlatformScoreBar score={result.score} color={color} />

      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-xl p-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
          <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Critical</p>
          <p className="text-sm font-black text-slate-900 dark:text-slate-100">
            {result.criticalMatched}<span className="text-slate-400 font-normal">/{result.criticalTotal}</span>
          </p>
        </div>
        <div className="rounded-xl p-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
          <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Important</p>
          <p className="text-sm font-black text-slate-900 dark:text-slate-100">
            {result.importantMatched}<span className="text-slate-400 font-normal">/{result.importantTotal}</span>
          </p>
        </div>
      </div>

      {result.variationMatches.length > 0 && (
        <div className="rounded-xl p-2.5 bg-indigo-50 dark:bg-indigo-900/20 border border-indigo-100 dark:border-indigo-800">
          <p className="text-[10px] font-semibold text-indigo-700 dark:text-indigo-300 mb-1">
            Workday matched via variation (would miss on Taleo)
          </p>
          <div className="flex flex-wrap gap-1">
            {result.variationMatches.map((kw) => (
              <span key={kw} className="text-[11px] px-2 py-0.5 rounded-full bg-indigo-100 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-300 font-medium">
                {kw}
              </span>
            ))}
          </div>
        </div>
      )}

      <div className="rounded-xl p-3 border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
        <span className="font-semibold text-slate-800 dark:text-slate-200 block mb-1">Recruiter insight</span>
        {result.tip}
      </div>
    </div>
  );
}

function GreenhousePanel({ result }: { result: GreenhouseResult }) {
  const color = result.score >= 75 ? "#059669" : result.score >= 55 ? "#d97706" : "#dc2626";
  const subBar = (label: string, val: number, weight: string) => {
    const c = val >= 75 ? "#059669" : val >= 55 ? "#d97706" : "#dc2626";
    return (
      <div key={label} className="flex items-center gap-2">
        <span className="text-[10px] text-slate-400 w-16 shrink-0">{label}</span>
        <span className="text-[9px] text-slate-300 dark:text-slate-600 w-7 text-right shrink-0">{weight}</span>
        <div className="flex-1 h-1.5 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
          <div className="h-full rounded-full transition-all duration-700" style={{ width: `${val}%`, backgroundColor: c }} />
        </div>
        <span className="text-[10px] font-bold tabular-nums w-7 text-right shrink-0" style={{ color: c }}>{val}%</span>
      </div>
    );
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-bold text-slate-900 dark:text-slate-100">Greenhouse</p>
          <p className="text-[11px] text-slate-400 mt-0.5">Human scorecard — no algorithmic filter · 6-second recruiter scan</p>
        </div>
        <TierDot tier={result.readabilityTier} />
      </div>

      <PlatformScoreBar score={result.score} color={color} />

      <div className="space-y-2">
        {subBar("Format",  result.formatScore,  "40%")}
        {subBar("Content", result.contentScore, "35%")}
        {subBar("Writing", result.writingScore, "25%")}
      </div>

      <div className="rounded-xl p-3 border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
        <span className="font-semibold text-slate-800 dark:text-slate-200 block mb-1">Recruiter insight</span>
        {result.tip}
      </div>

      {result.weakSignals.length > 0 && (
        <div className="space-y-1.5">
          <p className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Weak signals</p>
          {result.weakSignals.map((sig, i) => (
            <div key={i} className="flex items-start gap-2 text-[11px] text-amber-700 dark:text-amber-300">
              <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-px text-amber-500" />
              <span>{sig}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function PlatformSimPanel({ resumeText, role }: { resumeText: string; role: TargetRole }) {
  const [platform, setPlatform] = useState<"taleo" | "workday" | "greenhouse">("taleo");

  const taleo      = useMemo(() => simulateTaleo(resumeText, role),      [resumeText, role]);
  const workday    = useMemo(() => simulateWorkday(resumeText, role),     [resumeText, role]);
  const greenhouse = useMemo(() => simulateGreenhouse(resumeText, role),  [resumeText, role]);

  const scores = [
    { key: "taleo"      as const, label: "Taleo",      score: taleo.score,      color: taleo.score >= 70 ? "#059669" : taleo.score >= 50 ? "#d97706" : "#dc2626" },
    { key: "workday"    as const, label: "Workday",    score: workday.score,    color: workday.score >= 70 ? "#059669" : workday.score >= 50 ? "#d97706" : "#dc2626" },
    { key: "greenhouse" as const, label: "Greenhouse", score: greenhouse.score, color: greenhouse.score >= 70 ? "#059669" : greenhouse.score >= 50 ? "#d97706" : "#dc2626" },
  ];

  return (
    <div className="space-y-4">
      {/* Platform score overview */}
      <div className="card p-4 space-y-3">
        <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
          <Building2 className="w-3.5 h-3.5 text-indigo-500" />
          Platform Simulation — how 3 major ATS systems score your resume
        </p>
        <div className="grid grid-cols-3 gap-2">
          {scores.map(({ key, label, score, color }) => (
            <button
              key={key}
              onClick={() => setPlatform(key)}
              className={[
                "rounded-xl p-3 text-center border-2 transition-all",
                platform === key
                  ? "border-indigo-400 bg-indigo-50 dark:bg-indigo-900/30"
                  : "border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:border-slate-300",
              ].join(" ")}
            >
              <p className="text-lg font-black tabular-nums" style={{ color }}>{score}</p>
              <p className="text-[10px] text-slate-500 dark:text-slate-400 font-medium mt-0.5">{label}</p>
            </button>
          ))}
        </div>
        <p className="text-[10px] text-slate-400 dark:text-slate-500 leading-relaxed">
          Each platform evaluates resumes differently. Taleo uses exact-match only; Workday applies AI semantic expansion; Greenhouse goes directly to human reviewers.
        </p>
      </div>

      {/* Detail panel */}
      <div className="card p-4">
        {platform === "taleo"      && <TaleoPanel      result={taleo} />}
        {platform === "workday"    && <WorkdayPanel    result={workday} />}
        {platform === "greenhouse" && <GreenhousePanel result={greenhouse} />}
      </div>
    </div>
  );
}

// ─────────────────────────────────────────
// Debounce hook (PERF-03)
// ─────────────────────────────────────────
function useDebounce<T>(value: T, delay: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return debounced;
}

// ─────────────────────────────────────────
// Main ATSScorecard
// ─────────────────────────────────────────
export default function ATSScorecard() {
  // PERF-01: Use granular selectors to prevent re-renders on unrelated store changes
  const resume = useResumeStore((s) => s.resume);
  const targetRole = useResumeStore((s) => s.targetRole);
  const setTargetRole = useResumeStore((s) => s.setTargetRole);
  const setSkillCategory = useResumeStore((s) => s.setSkillCategory);
  const [show, setShow]     = useState(false);
  const [tab,  setTab]      = useState<"overview" | "bullets" | "jd" | "writing" | "platforms">("overview");

  // PERF-03: Debounce resume for expensive ATS computations
  const debouncedResume = useDebounce(resume, 400);

  const categories     = useMemo(() => runAllRules(debouncedResume), [debouncedResume]);
  const weightedResult = useMemo(
    () => computeWeightedScore(categories, debouncedResume, targetRole),
    [categories, debouncedResume, targetRole]
  );
  const overall        = weightedResult.overall;
  const threshold      = useMemo(() => getScoreThreshold(overall), [overall]);
  const resumeText     = useMemo(() => resumeToText(debouncedResume), [debouncedResume]);
  const readability    = useMemo(() => computeReadability(resumeText), [resumeText]);
  const writingQuality = useMemo(() => analyzeWritingQuality(resumeText), [resumeText]);

  const totalFailed = categories.flatMap((c) => c.rules).filter((r) => !r.passed).length;
  const critFailed  = categories.flatMap((c) => c.rules).filter((r) => !r.passed && r.severity === "critical").length;

  const benchText = getBenchmarkText(overall, targetRole);
  const benchPct  = getBenchmarkPct(overall, targetRole);

  // Sort categories — most issues first
  const sorted = useMemo(
    () => [...categories].sort((a, b) =>
      b.rules.filter((r) => !r.passed).length - a.rules.filter((r) => !r.passed).length
    ),
    [categories]
  );

  // Add missing keyword to skills (LOGIC-10: improved category guessing, default "tools" not "languages")
  const handleAddSkill = useCallback(
    (skill: string) => {
      const lower = skill.toLowerCase();
      // Check if skill already exists in any category
      const allCategories = ["languages", "frameworks", "tools", "databases", "cloud"] as const;
      for (const c of allCategories) {
        if (resume.skills[c].map((s) => s.toLowerCase()).includes(lower)) return;
      }
      // Also check frameworks first before guessing
      const inFrameworks = resume.skills.frameworks.map((s) => s.toLowerCase()).includes(lower);
      const cat: keyof typeof resume.skills =
        inFrameworks ? "frameworks" :
        /react|vue|angular|next(\.js)?|express|spring|django|fastapi|node|tailwind|svelte|nuxt|remix|nest/i.test(lower) ? "frameworks" :
        /\bjs\b|javascript|typescript|python|java\b|kotlin|swift|rust|golang|go\b|ruby|php|c\+\+|c#|scala|r\b/i.test(lower) ? "languages" :
        /db|sql|mongo|redis|postgres|mysql|oracle|sqlite|cassandra|dynamo|elastic/i.test(lower)                            ? "databases" :
        /aws|azure|gcp|docker|kubernetes|k8s|terraform|ci\/cd|jenkins|github actions|heroku|vercel|netlify/i.test(lower)  ? "cloud"     :
        "tools"; // LOGIC-10: default to "tools" instead of "languages" for REST API, Agile, Scrum etc.
      const current = resume.skills[cat];
      setSkillCategory(cat, [...current, skill]);
    },
    [resume.skills, setSkillCategory]
  );

  const scoreColor =
    overall >= 80 ? "#059669" :
    overall >= 60 ? "#d97706" : "#dc2626";

  return (
    <div>
      {/* ── Toggle button ── */}
      <button
        onClick={() => setShow((s) => !s)}
        className={[
          "w-full flex items-center justify-between px-4 py-3.5 rounded-2xl border-2 transition-all duration-200",
          show
            ? "border-indigo-600 bg-indigo-50 dark:bg-indigo-900/30"
            : overall >= 80
              ? "border-emerald-200 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-900/20 hover:border-emerald-300"
              : overall >= 60
                ? "border-amber-200 dark:border-amber-700 bg-amber-50 dark:bg-amber-900/20 hover:border-amber-300"
                : "border-red-200 dark:border-red-700 bg-red-50 dark:bg-red-900/20 hover:border-red-300",
        ].join(" ")}
      >
        <div className="flex items-center gap-3">
          <Shield className={`w-5 h-5 ${overall >= 80 ? "text-emerald-600" : overall >= 60 ? "text-amber-600" : "text-red-500"}`} />
          <div className="text-left">
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">ATS Compatibility Score</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {totalFailed === 0
                ? "All checks passed — excellent ATS compatibility!"
                : `${critFailed} critical · ${totalFailed} total issues`}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-2xl font-black tabular-nums" style={{ color: scoreColor }}>
            {overall}
          </span>
          {show
            ? <ChevronUp className="w-4 h-4 text-slate-400" />
            : <ChevronDown className="w-4 h-4 text-slate-400" />}
        </div>
      </button>

      {show && (
        <div className="mt-4 space-y-4 animate-fade-in">

          {/* ── Summary card ── */}
          <div className="card p-4 space-y-4">
            {/* Top row: ring + role selector + benchmark */}
            <div className="flex items-start gap-4">
              <ScoreRing score={overall} size={88} />
              <div className="flex-1 min-w-0">
                {/* Role selector */}
                <div className="flex items-center gap-2 mb-2">
                  <Target className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                  <label className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Target Role</label>
                </div>
                <select
                  value={targetRole}
                  onChange={(e) => setTargetRole(e.target.value as TargetRole)}
                  className="w-full text-xs rounded-lg border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-700 px-2.5 py-1.5
                             text-slate-700 dark:text-slate-200 font-medium outline-none focus:ring-2 focus:ring-indigo-400/30
                             focus:border-indigo-400 transition-all mb-3"
                >
                  {(Object.keys(ROLE_LABELS) as TargetRole[]).map((r) => (
                    <option key={r} value={r}>{ROLE_LABELS[r]}</option>
                  ))}
                </select>

                {/* Benchmark percentile */}
                <div className="flex items-center gap-2 mb-1">
                  <div className="h-1.5 flex-1 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-700"
                      style={{ width: `${benchPct}%`, backgroundColor: scoreColor }}
                    />
                  </div>
                  <span className="text-[10px] font-semibold tabular-nums text-slate-500 dark:text-slate-400 shrink-0">{benchPct}%ile</span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">{benchText}</p>
              </div>
            </div>

            {/* ATS threshold badge */}
            <ThresholdBadge threshold={threshold} />

            {/* Score formula breakdown */}
            <ScoreBreakdown
              breakdown={weightedResult.breakdown}
              sectionPlacementBonus={weightedResult.sectionPlacementBonus}
            />

            {/* Issue breakdown pills */}
            <div className="grid grid-cols-3 gap-1.5">
              {[
                { label: "Critical",  count: critFailed,
                  bgCls: "bg-red-50 dark:bg-red-900/20",    textCls: "text-red-600 dark:text-red-400"    },
                { label: "Important", count: categories.flatMap((c) => c.rules).filter((r) => !r.passed && r.severity === "important").length,
                  bgCls: "bg-amber-50 dark:bg-amber-900/20", textCls: "text-amber-600 dark:text-amber-400" },
                { label: "Minor",     count: categories.flatMap((c) => c.rules).filter((r) => !r.passed && r.severity === "minor").length,
                  bgCls: "bg-slate-50 dark:bg-slate-700",   textCls: "text-slate-500 dark:text-slate-400" },
              ].map((item) => (
                <div key={item.label} className={`rounded-lg p-2 text-center ${item.bgCls}`}>
                  <p className={`text-base font-black ${item.textCls}`}>{item.count}</p>
                  <p className="text-[10px] text-slate-400 dark:text-slate-500">{item.label}</p>
                </div>
              ))}
            </div>
          </div>

          {/* ── Quick Wins ── */}
          <QuickWins categories={categories} />

          {/* ── Tabs ── (A11Y-04: tablist + tab + tabpanel roles) */}
          <div role="tablist" aria-label="ATS analysis sections" className="flex rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-1 gap-1">
            {(["overview", "bullets", "jd", "writing", "platforms"] as const).map((t) => {
              const labels = { overview: "Scores", bullets: "Bullets", jd: "JD Match", writing: "Writing", platforms: "Platforms" };
              const icons  = { overview: <BookOpen className="w-3.5 h-3.5" />, bullets: <Zap className="w-3.5 h-3.5" />, jd: <FileText className="w-3.5 h-3.5" />, writing: <PenLine className="w-3.5 h-3.5" />, platforms: <Building2 className="w-3.5 h-3.5" /> };
              return (
                <button
                  key={t}
                  role="tab"
                  id={`ats-tab-${t}`}
                  aria-selected={tab === t}
                  aria-controls={`ats-tabpanel-${t}`}
                  onClick={() => setTab(t)}
                  className={[
                    "flex-1 flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-xs font-semibold transition-all",
                    tab === t
                      ? "bg-white dark:bg-slate-700 text-indigo-700 dark:text-indigo-400 shadow-sm border border-slate-200 dark:border-slate-600"
                      : "text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200",
                  ].join(" ")}
                >
                  {icons[t]}
                  <span className="hidden sm:inline">{labels[t]}</span>
                </button>
              );
            })}
          </div>

          {/* ── Tab content ── */}
          {tab === "overview" && (
            <div role="tabpanel" id="ats-tabpanel-overview" aria-labelledby="ats-tab-overview" className="space-y-3">
              {/* Role-specific missing keywords */}
              <div className="card p-4">
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-3 flex items-center gap-1.5">
                  <Target className="w-3.5 h-3.5 text-indigo-500" />
                  Role Keywords — {ROLE_LABELS[targetRole]}
                </p>
                <MissingKeywords
                  resumeText={resumeText}
                  role={targetRole}
                  onAddSkill={handleAddSkill}
                />
              </div>

              {/* Category breakdowns */}
              {sorted.map((cat, i) => (
                <CategoryBar
                  key={cat.name}
                  cat={cat}
                  defaultOpen={i === 0 && cat.rules.filter((r) => !r.passed).length > 0}
                />
              ))}
            </div>
          )}

          {tab === "bullets" && (
            <div role="tabpanel" id="ats-tabpanel-bullets" aria-labelledby="ats-tab-bullets" className="card p-4 space-y-4">
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                <Zap className="w-3.5 h-3.5 text-indigo-500" />
                Bullet Impact Scores
                <span className="text-slate-400 font-normal">(hover a bullet to see fix tip)</span>
              </p>
              {debouncedResume.experience.length === 0 && debouncedResume.projects.length === 0 && (
                <p className="text-sm text-slate-400 dark:text-slate-500 text-center py-4">
                  Add experience and project bullets to see impact scores.
                </p>
              )}
              {debouncedResume.experience.map((exp) =>
                exp.bullets.filter((b) => b.trim()).length > 0 ? (
                  <BulletScoreList
                    key={exp.id}
                    label={`${exp.title || "Experience"} @ ${exp.company || "Company"}`}
                    bullets={exp.bullets}
                  />
                ) : null
              )}
              {debouncedResume.projects.map((proj) =>
                proj.bullets.filter((b) => b.trim()).length > 0 ? (
                  <BulletScoreList
                    key={proj.id}
                    label={`Project: ${proj.name || "Untitled"}`}
                    bullets={proj.bullets}
                  />
                ) : null
              )}
            </div>
          )}

          {tab === "jd" && (
            <div role="tabpanel" id="ats-tabpanel-jd" aria-labelledby="ats-tab-jd">
              <JDMatchPanel resume={resume} />
            </div>
          )}

          {tab === "platforms" && (
            <div role="tabpanel" id="ats-tabpanel-platforms" aria-labelledby="ats-tab-platforms" className="animate-fade-in">
              <PlatformSimPanel resumeText={resumeText} role={targetRole} />
            </div>
          )}

          {tab === "writing" && (
            <div role="tabpanel" id="ats-tabpanel-writing" aria-labelledby="ats-tab-writing" className="space-y-4 animate-fade-in">

              {/* Readability */}
              <div className="card p-4">
                <div className="flex items-center gap-4">
                  <ScoreRing score={readability.score} size={76} />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">Readability Score</p>
                    <p className="text-xs font-medium mt-0.5"
                      style={{ color: readability.score >= 70 ? "#059669" : readability.score >= 50 ? "#d97706" : "#dc2626" }}>
                      {readability.label}
                    </p>
                    <p className="text-[11px] text-slate-400 mt-1">
                      {readability.wordCount} words · {readability.sentenceCount} sentences · ~{readability.avgWordsPerSentence} words/sentence
                    </p>
                    {readability.suggestion && (
                      <p className="text-[11px] text-indigo-600 dark:text-indigo-400 mt-1.5 font-medium">→ {readability.suggestion}</p>
                    )}
                  </div>
                </div>
              </div>

              {/* Writing quality */}
              <div className="card p-4">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <PenLine className="w-4 h-4 text-indigo-500" />
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">Writing Quality</p>
                  </div>
                  <span
                    className="text-lg font-black tabular-nums"
                    style={{ color: writingQuality.score >= 80 ? "#059669" : writingQuality.score >= 60 ? "#d97706" : "#dc2626" }}
                  >
                    {writingQuality.score}<span className="text-xs font-normal text-slate-400">/100</span>
                  </span>
                </div>

                {writingQuality.matches.length === 0 ? (
                  <div className="flex items-center gap-2 p-3 rounded-xl bg-emerald-50 dark:bg-emerald-900/30 border border-emerald-100 dark:border-emerald-800">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                      Clean writing — no passive voice, buzzwords, or weak phrases detected.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {writingQuality.passiveCount > 0 && (
                      <div>
                        <p className="text-[11px] font-semibold text-red-600 flex items-center gap-1 mb-2">
                          <XCircle className="w-3.5 h-3.5" /> Passive Voice ({writingQuality.passiveCount})
                        </p>
                        <div className="space-y-2">
                          {writingQuality.matches.filter((m) => m.type === "passive").map((m, i) => (
                            <div key={i} className="p-2.5 rounded-lg bg-red-50 dark:bg-red-900/20 border border-red-100 dark:border-red-800">
                              <p className="text-xs text-red-700 dark:text-red-300 font-medium">"{m.text}"</p>
                              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">→ {m.suggestion}</p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {writingQuality.buzzwordCount > 0 && (
                      <div>
                        <p className="text-[11px] font-semibold text-amber-600 flex items-center gap-1 mb-2">
                          <AlertCircle className="w-3.5 h-3.5" /> Buzzwords ({writingQuality.buzzwordCount})
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {writingQuality.matches.filter((m) => m.type === "buzzword").map((m, i) => (
                            <span key={i} className="text-[11px] px-2.5 py-1 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-700 text-amber-700 dark:text-amber-300 rounded-full font-medium">
                              {m.text}
                            </span>
                          ))}
                        </div>
                        <p className="text-[10px] text-slate-400 mt-1.5">Replace with specific, concrete language</p>
                      </div>
                    )}

                    {writingQuality.weakPhraseCount > 0 && (
                      <div>
                        <p className="text-[11px] font-semibold text-orange-600 flex items-center gap-1 mb-2">
                          <AlertCircle className="w-3.5 h-3.5" /> Weak Phrases ({writingQuality.weakPhraseCount})
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {writingQuality.matches.filter((m) => m.type === "weak_phrase").map((m, i) => (
                            <span key={i} className="text-[11px] px-2.5 py-1 bg-orange-50 dark:bg-orange-900/20 border border-orange-200 dark:border-orange-700 text-orange-700 dark:text-orange-300 rounded-full font-medium">
                              {m.text}
                            </span>
                          ))}
                        </div>
                        <p className="text-[10px] text-slate-400 mt-1.5">Start bullets with strong action verbs instead</p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
