"use client";
import { useState, useMemo, useCallback } from "react";
import { useResumeStore } from "@/store/resumeStore";
import { runAllRules, computeOverallScore, resumeToText, CategoryResult, RuleResult } from "@/lib/atsRules";
import { matchJD, JDMatchResult } from "@/lib/jdMatcher";
import {
  Shield, ChevronDown, ChevronUp, CheckCircle2, XCircle,
  AlertCircle, Loader2, Sparkles, X, FileText, TrendingUp,
} from "lucide-react";


// ── Score ring ──
function ScoreRing({ score, size = 96 }: { score: number; size?: number }) {
  const r = 38;
  const circ = 2 * Math.PI * r;
  const dash = (score / 100) * circ;
  const color = score >= 80 ? "#059669" : score >= 60 ? "#d97706" : score >= 40 ? "#ea580c" : "#dc2626";
  const label = score >= 80 ? "Excellent" : score >= 60 ? "Good" : score >= 40 ? "Fair" : "Needs Work";

  return (
    <div className="flex flex-col items-center gap-1">
      <svg width={size} height={size} viewBox="0 0 100 100">
        <circle cx="50" cy="50" r={r} fill="none" stroke="#e2e8f0" strokeWidth="8" />
        <circle cx="50" cy="50" r={r} fill="none" stroke={color} strokeWidth="8"
          strokeDasharray={`${dash} ${circ}`} strokeLinecap="round"
          transform="rotate(-90 50 50)" style={{ transition: "stroke-dasharray 0.6s ease" }} />
        <text x="50" y="45" textAnchor="middle" fontSize="18" fontWeight="700" fill={color}>{score}</text>
        <text x="50" y="60" textAnchor="middle" fontSize="9" fill="#64748b">/100</text>
      </svg>
      <span className="text-xs font-semibold" style={{ color }}>{label}</span>
    </div>
  );
}

// ── Category bar ──
function CategoryBar({ cat, defaultOpen = false }: { cat: CategoryResult; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  const pct = cat.maxScore === 0 ? 100 : Math.round((cat.score / cat.maxScore) * 100);
  const failed = cat.rules.filter((r) => !r.passed);
  const barColor = pct >= 80 ? "bg-emerald-500" : pct >= 60 ? "bg-amber-500" : pct >= 40 ? "bg-orange-500" : "bg-red-500";

  return (
    <div className="card overflow-hidden">
      <button
        onClick={() => setOpen((o) => !o)}
        className="w-full px-4 py-3.5 flex items-center gap-3 hover:bg-slate-50 transition-colors text-left"
      >
        <span className="text-lg shrink-0">{cat.icon}</span>
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-sm font-semibold text-slate-800">{cat.name}</span>
            <span className="text-xs font-bold tabular-nums ml-2 shrink-0" style={{
              color: pct >= 80 ? "#059669" : pct >= 60 ? "#d97706" : "#dc2626"
            }}>
              {pct}%
            </span>
          </div>
          <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
            <div className={`h-full rounded-full transition-all duration-500 ${barColor}`}
              style={{ width: `${pct}%` }} />
          </div>
          {failed.length > 0 && !open && (
            <p className="text-xs text-slate-400 mt-1">
              {failed.length} issue{failed.length > 1 ? "s" : ""} to fix
            </p>
          )}
        </div>
        {open ? <ChevronUp className="w-4 h-4 text-slate-400 shrink-0" /> :
                <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />}
      </button>

      {open && (
        <div className="border-t border-slate-100 divide-y divide-slate-50">
          {cat.rules.map((rule) => (
            <RuleRow key={rule.id} rule={rule} />
          ))}
        </div>
      )}
    </div>
  );
}

// ── Rule row ──
function RuleRow({ rule }: { rule: RuleResult }) {
  const icon = rule.passed
    ? <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
    : rule.severity === "critical"
      ? <XCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
      : <AlertCircle className={`w-4 h-4 shrink-0 mt-0.5 ${rule.severity === "important" ? "text-amber-500" : "text-slate-400"}`} />;

  const badge = {
    critical:  "bg-red-100 text-red-700",
    important: "bg-amber-100 text-amber-700",
    minor:     "bg-slate-100 text-slate-500",
  }[rule.severity];

  return (
    <div className={`px-4 py-3 flex items-start gap-3 ${rule.passed ? "bg-white" : "bg-white"}`}>
      {icon}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <span className={`text-sm font-medium ${rule.passed ? "text-slate-700" : "text-slate-900"}`}>
            {rule.label}
          </span>
          <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full ${badge}`}>
            {rule.severity}
          </span>
        </div>
        <p className="text-xs text-slate-500 mt-0.5">{rule.description}</p>
        {!rule.passed && rule.tip && (
          <p className="text-xs text-indigo-600 mt-1 font-medium">→ {rule.tip}</p>
        )}
      </div>
    </div>
  );
}

// ── JD Keyword match — client-side, zero API cost ──
function JDMatchPanel({ resume }: { resume: ReturnType<typeof useResumeStore.getState>["resume"] }) {
 const [jd, setJd] = useState("");
const [result, setResult] = useState<JDMatchResult | null>(null);
const [error, setError] = useState("");;

 const analyze = useCallback(() => {
  if (!jd.trim() || jd.length < 20) {
    setError("Paste at least 20 characters from the job description.");
    return;
  }
  setError("");
  const r = matchJD(jd, resume);
  setResult(r);
}, [jd, resume]);

  const critical  = result?.keywords.filter((k) => k.importance === "critical") ?? [];
  const important = result?.keywords.filter((k) => k.importance === "important") ?? [];
  const critFound = critical.filter((k) => k.found).length;
  const impFound  = important.filter((k) => k.found).length;

  return (
    <div className="card p-5">
      <div className="flex items-center gap-2.5 mb-4">
        <div className="w-8 h-8 rounded-lg bg-indigo-50 flex items-center justify-center shrink-0">
          <FileText className="w-4 h-4 text-indigo-600" />
        </div>
        <div>
          <h3 className="font-semibold text-slate-900 text-sm">Job Description Match</h3>
          <p className="text-xs text-slate-500">Paste a JD to see keyword match analysis powered by Claude AI</p>
        </div>
        <span className="ml-auto text-[10px] font-semibold bg-indigo-100 text-indigo-600 px-2 py-0.5 rounded-full">
          AI
        </span>
      </div>

      {!result ? (
        <div className="space-y-3">
          <textarea
            rows={5}
            className="input-base resize-none text-xs leading-relaxed"
            placeholder="Paste the job description here...&#10;&#10;Example:&#10;We are looking for a Backend Engineer with 2+ years of experience in Spring Boot, Java, and AWS. The ideal candidate has experience with microservices, REST APIs, PostgreSQL, and Docker. Experience with React is a plus."
            value={jd}
            onChange={(e) => setJd(e.target.value)}
          />
          {error && (
            <p className="text-xs text-red-600 flex items-center gap-1">
              <AlertCircle className="w-3.5 h-3.5" /> {error}
            </p>
          )}
          <div className="flex items-center justify-between">
            <p className="text-xs text-slate-400">{jd.length} chars · instant · no API cost</p>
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
        <div className="space-y-5 animate-fade-in">
          {/* Match score header */}
          <div className="flex items-center gap-4 p-4 rounded-xl bg-slate-50 border border-slate-200">
            <ScoreRing score={result.matchScore} size={80} />
            <div>
              <p className="text-xs text-slate-500 mb-0.5">JD Match Score</p>
              <p className="font-semibold text-slate-900">{"Keyword Analysis"}</p>
              <div className="flex gap-3 mt-2 text-xs">
                <span className={critFound === critical.length ? "text-emerald-600" : "text-amber-600"}>
                  <strong>{critFound}/{critical.length}</strong> critical keywords
                </span>
                <span className="text-slate-400">·</span>
                <span className="text-slate-600">
                  <strong>{impFound}/{important.length}</strong> important keywords
                </span>
              </div>
            </div>
            <button onClick={() => setResult(null)} className="ml-auto btn-ghost p-1.5 self-start">
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Missing critical */}
          {result.missingCritical.length > 0 && (
            <div>
              <p className="text-xs font-semibold text-red-700 mb-2 flex items-center gap-1.5">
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

          {/* All keywords */}
          <div>
            <p className="text-xs font-semibold text-slate-700 mb-2">All Keywords from JD</p>
            <div className="flex flex-wrap gap-1.5 max-h-40 overflow-y-auto pr-1">
              {result.keywords.map((k) => (
                <span key={k.keyword} className={`text-xs px-2.5 py-1 rounded-full font-medium border ${
                  k.found
                    ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                    : k.importance === "critical"
                      ? "bg-red-50 border-red-200 text-red-600"
                      : k.importance === "important"
                        ? "bg-amber-50 border-amber-200 text-amber-600"
                        : "bg-slate-50 border-slate-200 text-slate-500"
                }`}>
                  {k.found ? "✓ " : ""}{k.keyword}
                </span>
              ))}
            </div>
            <div className="flex gap-3 mt-2 text-[10px] text-slate-400">
              <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-emerald-400 inline-block" /> Found</span>
              <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-red-400 inline-block" /> Critical missing</span>
              <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-amber-400 inline-block" /> Important missing</span>
            </div>
          </div>

          {/* Missing important */}
          {result.missingImportant.length > 0 && (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-100">
              <p className="text-xs font-semibold text-amber-700 mb-2">↑ Important keywords missing</p>
              <div className="flex flex-wrap gap-1.5">
                {result.missingImportant.slice(0, 8).map((k) => (
                  <span key={k} className="text-xs px-2 py-0.5 rounded-full bg-amber-100 text-amber-700 font-medium">{k}</span>
                ))}
              </div>
            </div>
          )}

          {/* Recommended keywords to add */}
          {result.recommendedToAdd.length > 0 && (
            <div>
              <p className="text-xs font-semibold text-indigo-700 mb-2 flex items-center gap-1.5">
                <TrendingUp className="w-3.5 h-3.5" /> Add these keywords to boost score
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

// ── Main ATS Scorecard ──
export default function ATSScorecard() {
  const { resume } = useResumeStore();
  const [show, setShow] = useState(false);

  const categories = useMemo(() => runAllRules(resume), [resume]);
  const overall    = useMemo(() => computeOverallScore(categories), [categories]);

  const totalFailed = categories.flatMap((c) => c.rules).filter((r) => !r.passed).length;
  const critFailed  = categories.flatMap((c) => c.rules)
    .filter((r) => !r.passed && r.severity === "critical").length;

  // Sort — put categories with failures first
  const sorted = [...categories].sort((a, b) => {
    const aFail = a.rules.filter((r) => !r.passed).length;
    const bFail = b.rules.filter((r) => !r.passed).length;
    return bFail - aFail;
  });

  return (
    <div>
      {/* Toggle button */}
      <button
        onClick={() => setShow((s) => !s)}
        className={`w-full flex items-center justify-between px-4 py-3.5 rounded-2xl border-2 transition-all duration-200 ${
          show
            ? "border-indigo-600 bg-indigo-50"
            : overall >= 80
              ? "border-emerald-200 bg-emerald-50 hover:border-emerald-300"
              : overall >= 60
                ? "border-amber-200 bg-amber-50 hover:border-amber-300"
                : "border-red-200 bg-red-50 hover:border-red-300"
        }`}
      >
        <div className="flex items-center gap-3">
          <Shield className={`w-5 h-5 ${
            overall >= 80 ? "text-emerald-600" :
            overall >= 60 ? "text-amber-600" : "text-red-500"
          }`} />
          <div className="text-left">
            <p className="text-sm font-semibold text-slate-900">ATS Compatibility Score</p>
            <p className="text-xs text-slate-500">
              {totalFailed === 0
                ? "All checks passed — excellent ATS compatibility!"
                : `${critFailed} critical · ${totalFailed} total issues to fix`}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <span className={`text-2xl font-black tabular-nums ${
            overall >= 80 ? "text-emerald-600" :
            overall >= 60 ? "text-amber-600" : "text-red-500"
          }`}>
            {overall}
          </span>
          {show ? <ChevronUp className="w-4 h-4 text-slate-400" /> :
                  <ChevronDown className="w-4 h-4 text-slate-400" />}
        </div>
      </button>

      {show && (
        <div className="mt-4 space-y-3 animate-fade-in">
          {/* Summary row */}
          <div className="card p-4 flex items-center gap-5">
            <ScoreRing score={overall} />
            <div className="flex-1">
              <p className="text-sm font-semibold text-slate-900 mb-2">
                {overall >= 80 ? "Your resume is ATS-ready! 🎉" :
                 overall >= 60 ? "Good foundation — fix the issues below." :
                 "Needs improvement before submitting."}
              </p>
              <div className="grid grid-cols-3 gap-2 text-center">
                {[
                  { label: "Critical", count: critFailed, color: "text-red-600 bg-red-50" },
                  { label: "Important", count: categories.flatMap(c => c.rules).filter(r => !r.passed && r.severity === "important").length, color: "text-amber-600 bg-amber-50" },
                  { label: "Minor", count: categories.flatMap(c => c.rules).filter(r => !r.passed && r.severity === "minor").length, color: "text-slate-500 bg-slate-50" },
                ].map((item) => (
                  <div key={item.label} className={`rounded-lg p-2 ${item.color.split(" ")[1]}`}>
                    <p className={`text-lg font-black ${item.color.split(" ")[0]}`}>{item.count}</p>
                    <p className="text-[10px] text-slate-500">{item.label}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Category breakdowns */}
          <div className="space-y-2">
            {sorted.map((cat, i) => (
              <CategoryBar
                key={cat.name}
                cat={cat}
                defaultOpen={i === 0 && cat.rules.filter((r) => !r.passed).length > 0}
              />
            ))}
          </div>

          {/* JD Match */}
          <JDMatchPanel resume={resume} />
        </div>
      )}
    </div>
  );
}
