"use client";
import { useState, useMemo, useRef } from "react";
import { Target, X, ChevronDown, ChevronUp, Zap, CheckCircle2, XCircle, AlertTriangle } from "lucide-react";
import { analyzeJD, resumeToText, type JDAnalysisResult, type JDKeyword } from "@/lib/jdAnalysis";

interface Props {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  resume: Record<string, any>;
}

function ScoreDonut({ score }: { score: number }) {
  const r = 32;
  const circ = 2 * Math.PI * r;
  const dash = (score / 100) * circ;
  const color = score >= 70 ? "#10b981" : score >= 50 ? "#f59e0b" : "#ef4444";
  return (
    <div className="relative w-20 h-20 flex-shrink-0">
      <svg width="80" height="80" viewBox="0 0 80 80" className="rotate-[-90deg]">
        <circle cx="40" cy="40" r={r} fill="none" stroke="currentColor" className="text-slate-200 dark:text-slate-700" strokeWidth="8" />
        <circle cx="40" cy="40" r={r} fill="none" stroke={color} strokeWidth="8"
          strokeDasharray={`${dash} ${circ - dash}`} strokeLinecap="round" />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-lg font-black text-slate-800 dark:text-slate-200">{score}%</span>
        <span className="text-[9px] text-slate-500 uppercase tracking-wider">match</span>
      </div>
    </div>
  );
}

function KeywordPill({ kw }: { kw: JDKeyword }) {
  const base = "inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium border";
  if (kw.present) {
    return (
      <span className={`${base} bg-emerald-50 dark:bg-emerald-900/30 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-400`}>
        <CheckCircle2 className="w-2.5 h-2.5" /> {kw.word}
      </span>
    );
  }
  if (kw.isRequired) {
    return (
      <span className={`${base} bg-red-50 dark:bg-red-900/30 border-red-200 dark:border-red-800 text-red-700 dark:text-red-400`}>
        <XCircle className="w-2.5 h-2.5" /> {kw.word}
      </span>
    );
  }
  return (
    <span className={`${base} bg-amber-50 dark:bg-amber-900/30 border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-400`}>
      <AlertTriangle className="w-2.5 h-2.5" /> {kw.word}
    </span>
  );
}

export default function JDAnalysisPanel({ resume }: Props) {
  const [expanded, setExpanded] = useState(false);
  const [jdText, setJdText] = useState("");
  const [analyzed, setAnalyzed] = useState(false);
  const [result, setResult] = useState<JDAnalysisResult | null>(null);
  const [filter, setFilter] = useState<"all" | "present" | "missing">("all");
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const resumeText = useMemo(() => resumeToText(resume), [resume]);

  const handleAnalyze = () => {
    if (!jdText.trim()) return;
    const r = analyzeJD(jdText, resumeText);
    setResult(r);
    setAnalyzed(true);
  };

  const handleClear = () => {
    setJdText("");
    setResult(null);
    setAnalyzed(false);
  };

  const filteredKeywords = useMemo(() => {
    if (!result) return [];
    if (filter === "present") return result.keywords.filter((k) => k.present);
    if (filter === "missing") return result.keywords.filter((k) => !k.present);
    return result.keywords;
  }, [result, filter]);

  return (
    <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm overflow-hidden">
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center justify-between px-5 py-4 hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-colors"
      >
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-indigo-100 dark:bg-indigo-900/40 flex items-center justify-center">
            <Target className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
          </div>
          <div className="text-left">
            <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">JD Match Analyzer</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {result ? `${result.matchScore}% match · ${result.presentCount}/${result.keywords.length} keywords` : "Paste a job description to score"}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {result && (
            <span className={`text-sm font-bold ${result.matchScore >= 70 ? "text-emerald-600" : result.matchScore >= 50 ? "text-amber-600" : "text-red-600"}`}>
              {result.matchScore}%
            </span>
          )}
          {expanded ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
        </div>
      </button>

      {expanded && (
        <div className="px-5 pb-5 space-y-4 border-t border-slate-100 dark:border-slate-700 pt-4">
          {/* JD input */}
          {!analyzed && (
            <>
              <div>
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider block mb-2">
                  Paste Job Description
                </label>
                <textarea
                  ref={textareaRef}
                  rows={6}
                  className="w-full px-3 py-2.5 border border-slate-200 dark:border-slate-600 rounded-xl bg-slate-50 dark:bg-slate-900 text-sm text-slate-700 dark:text-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
                  placeholder="Paste the full job description here…"
                  value={jdText}
                  onChange={(e) => setJdText(e.target.value)}
                />
                <p className="text-xs text-slate-400 mt-1">{jdText.split(/\s+/).filter(Boolean).length} words</p>
              </div>
              <button
                onClick={handleAnalyze}
                disabled={!jdText.trim()}
                className="w-full flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white py-2.5 rounded-xl text-sm font-semibold transition-all"
              >
                <Zap className="w-4 h-4" /> Analyze Match
              </button>
            </>
          )}

          {analyzed && result && (
            <>
              {/* Score display */}
              <div className="flex items-center gap-4 p-4 bg-slate-50 dark:bg-slate-900 rounded-xl">
                <ScoreDonut score={result.matchScore} />
                <div>
                  <p className="text-sm font-bold text-slate-800 dark:text-slate-200">
                    {result.matchScore >= 70 ? "Strong match!" : result.matchScore >= 50 ? "Moderate match" : "Low match"}
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {result.presentCount} of {result.keywords.length} keywords found in your resume
                  </p>
                  {result.quickWins.length > 0 && (
                    <p className="text-xs text-indigo-600 dark:text-indigo-400 mt-1">
                      Quick win: add <strong>{result.quickWins[0]}</strong>
                    </p>
                  )}
                </div>
              </div>

              {/* Missing critical */}
              {result.missingCritical.length > 0 && (
                <div className="bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 rounded-xl px-4 py-3">
                  <p className="text-xs font-semibold text-red-700 dark:text-red-400 mb-2">
                    Critical keywords missing ({result.missingCritical.length})
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {result.missingCritical.map((w) => (
                      <span key={w} className="bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400 border border-red-200 dark:border-red-800 text-xs px-2 py-0.5 rounded-full">
                        {w}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Filter + all keywords */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <p className="text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider">All Keywords</p>
                  <div className="flex gap-1">
                    {(["all", "present", "missing"] as const).map((f) => (
                      <button
                        key={f}
                        onClick={() => setFilter(f)}
                        className={`px-2 py-0.5 rounded-full text-xs font-medium transition-all ${
                          filter === f
                            ? "bg-indigo-600 text-white"
                            : "bg-slate-100 dark:bg-slate-700 text-slate-500 hover:text-slate-700"
                        }`}
                      >
                        {f}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5 max-h-40 overflow-y-auto">
                  {filteredKeywords.map((kw) => <KeywordPill key={kw.word} kw={kw} />)}
                  {filteredKeywords.length === 0 && (
                    <p className="text-xs text-slate-400">No keywords in this category.</p>
                  )}
                </div>
              </div>

              <button
                onClick={handleClear}
                className="flex items-center gap-1.5 text-xs text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 transition-colors"
              >
                <X className="w-3.5 h-3.5" /> Analyze different JD
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
