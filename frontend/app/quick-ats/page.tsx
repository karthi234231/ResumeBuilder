"use client";
import { useState, useCallback, useRef } from "react";
import Link from "next/link";
import {
  FileText, Upload, Shield, ArrowRight, AlertTriangle,
  CheckCircle2, XCircle, ChevronDown, Loader2, RotateCcw,
} from "lucide-react";

const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000").trim().replace(/\/$/, "");

interface ATSIssue {
  rule_id: string;
  category: string;
  severity: string;
  message: string;
}

interface QuickATSResult {
  score: number;
  label: string;
  color: string;
  detected_role: string;
  issues_top3: ATSIssue[];
  missing_keywords: string[];
  skills_found: string[];
  cta: { url: string; message: string; suggested_template: string; pre_fill_role: string };
  debug: { timings_ms: Record<string, number>; page_count: number; sections: string[] };
}

function scoreColor(color: string): { ring: string; text: string; bg: string } {
  switch (color) {
    case "emerald": return { ring: "stroke-emerald-500", text: "text-emerald-600", bg: "bg-emerald-50" };
    case "green":   return { ring: "stroke-green-500",   text: "text-green-600",   bg: "bg-green-50" };
    case "yellow":  return { ring: "stroke-yellow-400",  text: "text-yellow-600",  bg: "bg-yellow-50" };
    case "orange":  return { ring: "stroke-orange-400",  text: "text-orange-600",  bg: "bg-orange-50" };
    default:        return { ring: "stroke-red-400",     text: "text-red-600",     bg: "bg-red-50" };
  }
}

function severityIcon(severity: string) {
  if (severity === "critical") return <XCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />;
  if (severity === "important") return <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />;
  return <ChevronDown className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />;
}

function ScoreGauge({ score, color }: { score: number; color: string }) {
  const { ring, text } = scoreColor(color);
  const r = 54;
  const circ = 2 * Math.PI * r;
  const dash = (score / 100) * circ;
  return (
    <div className="relative inline-flex items-center justify-center">
      <svg width="136" height="136" viewBox="0 0 136 136" className="-rotate-90">
        <circle cx="68" cy="68" r={r} fill="none" stroke="currentColor" strokeWidth="10" className="text-slate-100 dark:text-slate-700" />
        <circle
          cx="68" cy="68" r={r} fill="none" strokeWidth="10"
          strokeDasharray={`${dash} ${circ}`}
          strokeLinecap="round"
          className={`${ring} transition-all duration-700`}
        />
      </svg>
      <div className="absolute flex flex-col items-center">
        <span className={`text-4xl font-black ${text}`}>{Math.round(score)}</span>
        <span className="text-xs text-slate-400 font-medium -mt-0.5">/ 100</span>
      </div>
    </div>
  );
}

export default function QuickATSPage() {
  const [file, setFile] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<QuickATSResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFile = useCallback((f: File) => {
    const ext = f.name.split(".").pop()?.toLowerCase();
    if (ext !== "pdf" && ext !== "docx") {
      setError("Only PDF and DOCX files are supported.");
      return;
    }
    if (f.size > 5 * 1024 * 1024) {
      setError("File must be under 5 MB.");
      return;
    }
    setFile(f);
    setError(null);
    setResult(null);
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const f = e.dataTransfer.files[0];
    if (f) handleFile(f);
  }, [handleFile]);

  const handleSubmit = async () => {
    if (!file) return;
    setLoading(true);
    setError(null);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch(`${API_URL}/api/quick-ats`, { method: "POST", body: form });
      if (res.status === 429) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data?.detail?.message ?? "Rate limit exceeded. Try again in a minute.");
      }
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data?.detail ?? `Server error (${res.status})`);
      }
      const data: QuickATSResult = await res.json();
      setResult(data);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  };

  const reset = () => {
    setFile(null);
    setResult(null);
    setError(null);
    setLoading(false);
  };

  const colors = result ? scoreColor(result.color) : null;

  return (
    <main className="min-h-screen bg-white dark:bg-slate-950">
      {/* Nav */}
      <nav className="border-b border-slate-100 dark:border-slate-800 px-6 py-4 sticky top-0 bg-white/95 dark:bg-slate-950/95 backdrop-blur z-10">
        <div className="max-w-3xl mx-auto flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-indigo-600 flex items-center justify-center shadow-sm">
              <FileText className="w-4 h-4 text-white" />
            </div>
            <span className="font-bold text-slate-900 dark:text-white text-lg">ResumeForge</span>
          </Link>
          <Link
            href="/builder"
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 transition-colors"
          >
            Build Resume <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </nav>

      <div className="max-w-3xl mx-auto px-6 py-12">
        {/* Header */}
        <div className="text-center mb-10">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-900/20 mb-4">
            <Shield className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />
          </div>
          <h1 className="text-3xl font-bold text-slate-900 dark:text-white mb-2">Quick ATS Score</h1>
          <p className="text-slate-500 dark:text-slate-400">
            Upload your resume. Get scored against 20+ ATS rules in seconds — no job description needed.
          </p>
        </div>

        {!result ? (
          /* Upload zone */
          <div className="rounded-2xl border-2 border-dashed border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 p-8 text-center transition-colors"
            style={{ borderColor: dragging ? "#6366f1" : undefined, background: dragging ? "#eef2ff" : undefined }}
            onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={handleDrop}
          >
            <input
              ref={inputRef}
              type="file"
              accept=".pdf,.docx"
              className="hidden"
              onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFile(f); }}
            />
            <Upload className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto mb-4" />
            {file ? (
              <div className="space-y-4">
                <div className="inline-flex items-center gap-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-4 py-2.5 shadow-sm">
                  <FileText className="w-4 h-4 text-indigo-500" />
                  <span className="text-sm font-medium text-slate-700 dark:text-slate-200 max-w-[200px] truncate">{file.name}</span>
                  <button type="button" onClick={reset} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors ml-1">
                    <XCircle className="w-4 h-4" />
                  </button>
                </div>
                <div>
                  <button
                    type="button"
                    onClick={handleSubmit}
                    disabled={loading}
                    className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60 transition-colors shadow-sm"
                  >
                    {loading ? (
                      <><Loader2 className="w-4 h-4 animate-spin" /> Analyzing…</>
                    ) : (
                      <><Shield className="w-4 h-4" /> Score My Resume</>
                    )}
                  </button>
                </div>
              </div>
            ) : (
              <div>
                <p className="text-slate-600 dark:text-slate-300 font-medium mb-1">Drop your resume here</p>
                <p className="text-sm text-slate-400 mb-4">PDF or DOCX · max 5 MB</p>
                <button
                  type="button"
                  onClick={() => inputRef.current?.click()}
                  className="inline-flex items-center gap-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-600 px-5 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 hover:border-indigo-300 hover:text-indigo-600 transition-colors shadow-sm"
                >
                  <Upload className="w-4 h-4" /> Browse file
                </button>
              </div>
            )}
          </div>
        ) : (
          /* Results */
          <div className="space-y-6 animate-fade-in">
            {/* Score card */}
            <div className={`rounded-2xl border ${colors!.bg} border-slate-200 dark:border-slate-700 p-8 flex flex-col sm:flex-row items-center gap-8`}>
              <ScoreGauge score={result.score} color={result.color} />
              <div className="text-center sm:text-left">
                <p className="text-sm font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-widest mb-1">Your ATS Score</p>
                <p className={`text-4xl font-black ${colors!.text} mb-1`}>{result.label}</p>
                <p className="text-slate-500 dark:text-slate-400 text-sm">
                  Detected role: <span className="font-semibold text-slate-700 dark:text-slate-200 capitalize">{result.detected_role.replace(/-/g, " ")}</span>
                  {" · "}{result.debug.page_count} page{result.debug.page_count !== 1 ? "s" : ""}
                </p>
                <div className="flex flex-wrap gap-1.5 mt-3">
                  {result.debug.sections.slice(0, 6).map((s) => (
                    <span key={s} className="text-[10px] font-semibold uppercase tracking-wide bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-full px-2 py-0.5 text-slate-500 dark:text-slate-400">
                      {s}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            {/* Top issues */}
            {result.issues_top3.length > 0 && (
              <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 overflow-hidden">
                <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800">
                  <h2 className="font-semibold text-slate-800 dark:text-white text-sm">Top Issues to Fix</h2>
                </div>
                <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                  {result.issues_top3.map((issue) => (
                    <li key={issue.rule_id} className="flex items-start gap-3 px-5 py-4">
                      {severityIcon(issue.severity)}
                      <div>
                        <p className="text-sm text-slate-700 dark:text-slate-200">{issue.message}</p>
                        <p className="text-xs text-slate-400 mt-0.5 capitalize">{issue.category} · {issue.severity}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Missing keywords */}
            {result.missing_keywords.length > 0 && (
              <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-5">
                <h2 className="font-semibold text-slate-800 dark:text-white text-sm mb-3">Missing Keywords</h2>
                <div className="flex flex-wrap gap-1.5">
                  {result.missing_keywords.map((kw) => (
                    <span key={kw} className="text-xs bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-300 border border-red-100 dark:border-red-800/40 rounded-full px-2.5 py-0.5 font-medium">
                      {kw}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Skills found */}
            {result.skills_found.length > 0 && (
              <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-5">
                <h2 className="font-semibold text-slate-800 dark:text-white text-sm mb-3">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 inline mr-1.5 -mt-0.5" />
                  Skills Detected ({result.skills_found.length})
                </h2>
                <div className="flex flex-wrap gap-1.5">
                  {result.skills_found.map((sk) => (
                    <span key={sk} className="text-xs bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-300 border border-emerald-100 dark:border-emerald-800/40 rounded-full px-2.5 py-0.5 font-medium">
                      {sk}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* CTA */}
            <div className="rounded-2xl bg-indigo-600 p-6 text-center">
              <p className="text-white font-semibold text-lg mb-1">{result.cta.message}</p>
              <p className="text-indigo-200 text-sm mb-5">Fix these issues and get your score above 85 with the full builder.</p>
              <div className="flex flex-col sm:flex-row gap-3 justify-center">
                <Link
                  href="/builder"
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-white px-6 py-2.5 text-sm font-semibold text-indigo-600 hover:bg-indigo-50 transition-colors shadow-md"
                >
                  Build Optimized Resume <ArrowRight className="w-4 h-4" />
                </Link>
                <button
                  type="button"
                  onClick={reset}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-500 border border-indigo-400 px-6 py-2.5 text-sm font-semibold text-white hover:bg-indigo-400 transition-colors"
                >
                  <RotateCcw className="w-4 h-4" /> Score Another Resume
                </button>
              </div>
            </div>
          </div>
        )}

        {error && (
          <div className="mt-4 rounded-xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800/40 px-4 py-3 flex items-center gap-2 text-sm text-red-700 dark:text-red-300">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            {error}
          </div>
        )}

        {/* Trust footer */}
        <p className="text-center text-xs text-slate-400 mt-10">
          No account required · Files are not stored · Results in under 3 seconds
        </p>
      </div>
    </main>
  );
}
