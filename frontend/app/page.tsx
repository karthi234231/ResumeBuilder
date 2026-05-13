"use client";
import { useState } from "react";
import Link from "next/link";
import {
  FileText,
  Shield,
  Upload,
  ArrowRight,
  CheckCircle,
  Zap,
  Target,
  Download,
  Eye,
  Mail,
  ScanText,
  Code2,
  X,
  Edit3,
} from "lucide-react";
import { TEMPLATES } from "@/types/resume";

const templates = TEMPLATES.map((t) => ({
  name: t.name,
  accent: t.accent,
  desc: t.description,
  tags: t.tags,
}));

function BuildResumeModal({ onClose }: { onClose: () => void }) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl shadow-2xl p-6 w-full max-w-md mx-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-xl font-bold text-slate-900">Build Your Resume</h2>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="flex flex-col gap-3">
          <Link
            href="/builder?import=1"
            onClick={onClose}
            className="flex items-center gap-4 rounded-xl border-2 border-emerald-100 bg-emerald-50 p-4 hover:border-emerald-300 hover:bg-emerald-100 transition-colors"
          >
            <div className="w-10 h-10 rounded-xl bg-emerald-600 flex items-center justify-center shrink-0">
              <Upload className="w-5 h-5 text-white" />
            </div>
            <div>
              <p className="font-semibold text-slate-900">Import Resume</p>
              <p className="text-sm text-slate-500">Upload PDF or DOCX — auto-fill in ~15s</p>
            </div>
          </Link>
          <Link
            href="/builder"
            onClick={onClose}
            className="flex items-center gap-4 rounded-xl border-2 border-indigo-100 bg-indigo-50 p-4 hover:border-indigo-300 hover:bg-indigo-100 transition-colors"
          >
            <div className="w-10 h-10 rounded-xl bg-indigo-600 flex items-center justify-center shrink-0">
              <Edit3 className="w-5 h-5 text-white" />
            </div>
            <div>
              <p className="font-semibold text-slate-900">Build Existing Resume</p>
              <p className="text-sm text-slate-500">Continue from scratch or load a saved draft</p>
            </div>
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function HomePage() {
  const [showBuildModal, setShowBuildModal] = useState(false);
  return (
    <main className="min-h-screen bg-white">
      {showBuildModal && <BuildResumeModal onClose={() => setShowBuildModal(false)} />}

      {/* ── Nav ── */}
      <nav className="border-b border-slate-100 px-6 py-4 sticky top-0 bg-white/95 backdrop-blur z-10">
        <div className="max-w-5xl mx-auto flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2 hover:opacity-90 transition-opacity">
            <div className="w-7 h-7 rounded-lg bg-indigo-600 flex items-center justify-center shadow-sm">
              <FileText className="w-4 h-4 text-white" />
            </div>
            <span className="font-bold text-slate-900 text-lg">ResumeForge</span>
          </Link>
          <div className="flex items-center gap-2">
            <Link
              href="/cover-letter"
              className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-medium text-slate-600 hover:text-indigo-600 hover:bg-indigo-50 transition-colors"
            >
              <Mail className="w-4 h-4" /> Cover Letter
            </Link>
            <Link
              href="/pdf-to-latex"
              className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-medium text-slate-600 hover:text-indigo-600 hover:bg-indigo-50 transition-colors"
            >
              <ScanText className="w-4 h-4" /> PDF → LaTeX
            </Link>
            <Link
              href="/latex-editor"
              className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-medium text-slate-600 hover:text-indigo-600 hover:bg-indigo-50 transition-colors"
            >
              <Code2 className="w-4 h-4" /> LaTeX Editor
            </Link>
            <Link
              href="/builder?import=1"
              className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-medium text-slate-600 hover:text-indigo-600 hover:bg-indigo-50 transition-colors"
            >
              <Upload className="w-4 h-4" /> Import
            </Link>
            <button
              onClick={() => setShowBuildModal(true)}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-700 transition-colors shadow-sm shadow-indigo-200"
            >
              Build Resume <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </nav>

      {/* ── Hero ── */}
      <section className="max-w-5xl mx-auto px-6 pt-20 pb-14 text-center">
        <h1 className="font-display text-5xl sm:text-6xl font-bold text-slate-900 leading-[1.1] tracking-tight mb-5">
          Your resume, built to{" "}
          <span className="text-indigo-600">pass ATS</span>
          <br />
          and impress humans.
        </h1>
        <p className="text-lg text-slate-500 max-w-xl mx-auto mb-12 leading-relaxed">
          50+ ATS rules · live canvas editing · PDF &amp; DOCX export.
          <span className="block mt-1 text-base text-slate-400">Free. No account required.</span>
        </p>

        {/* ── Dual CTA Cards ── */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 text-left">

          {/* Card A — Check ATS Score */}
          <div className="rounded-2xl border-2 border-slate-200 border-l-4 border-l-emerald-400 p-6 sm:p-8 flex flex-col gap-4 transition-all duration-200 hover:shadow-xl hover:-translate-y-0.5 bg-white">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 flex items-center justify-center">
              <Shield className="w-5 h-5 text-emerald-600" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-slate-900 mb-2">Check My ATS Score</h2>
              <p className="text-sm text-slate-500 leading-relaxed">
                Upload your existing resume. Get scored in 10 seconds against 20+ ATS rules,
                keyword gaps, and platform simulation.
              </p>
            </div>
            <div className="mt-auto pt-2">
              <Link
                href="/quick-ats"
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 transition-colors shadow-sm"
              >
                <Upload className="w-4 h-4" /> Upload &amp; Score →
              </Link>
              <p className="mt-3 text-xs text-slate-400">Free · No signup</p>
            </div>
          </div>

          {/* Card B — Build Resume (more prominent) */}
          <div className="rounded-2xl border-2 border-indigo-200 border-l-4 border-l-indigo-500 p-6 sm:p-8 flex flex-col gap-4 transition-all duration-200 hover:shadow-xl hover:-translate-y-0.5 bg-white shadow-md shadow-indigo-100">
            <div className="w-10 h-10 rounded-xl bg-indigo-50 flex items-center justify-center">
              <FileText className="w-5 h-5 text-indigo-600" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-slate-900 mb-2">Build My Resume</h2>
              <p className="text-sm text-slate-500 leading-relaxed">
                Start from scratch or import. Live canvas editing, ATS feedback while you type,
                download PDF or DOCX.
              </p>
            </div>
            <div className="mt-auto pt-2">
              <button
                onClick={() => setShowBuildModal(true)}
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 transition-colors shadow-sm"
              >
                Start Building →
              </button>
              <p className="mt-3 text-xs text-slate-400">Takes ~8 minutes</p>
            </div>
          </div>

        </div>
      </section>

      {/* ── Social Proof Bar ── */}
      <section className="border-y border-slate-100 bg-slate-50 py-5">
        <div className="max-w-5xl mx-auto px-6">
          <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-3 text-sm text-slate-500 text-center">
            <span className="flex items-center gap-1.5">
              <CheckCircle className="w-4 h-4 text-emerald-500" /> Research-backed
            </span>
            <span className="text-slate-300 hidden sm:inline">|</span>
            <span className="flex items-center gap-1.5">
              <Target className="w-4 h-4 text-indigo-500" /> 50+ ATS rules
            </span>
            <span className="text-slate-300 hidden sm:inline">|</span>
            <span className="flex items-center gap-1.5">
              <Zap className="w-4 h-4 text-amber-500" /> Free · No account required
            </span>
            <span className="text-slate-300 hidden sm:inline">|</span>
            <span className="font-medium text-slate-600">
              Taleo · Workday · Greenhouse simulation
            </span>
          </div>
        </div>
      </section>

      {/* ── Feature 1 — ATS Intelligence ── */}
      <section className="bg-indigo-50/40 border-b border-slate-100 py-20">
        <div className="max-w-5xl mx-auto px-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-12 items-center">
            <div className="flex flex-col gap-5">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-indigo-100 flex items-center justify-center">
                  <Target className="w-5 h-5 text-indigo-600" />
                </div>
                <span className="text-xs font-semibold text-indigo-600 uppercase tracking-widest">ATS Intelligence</span>
              </div>
              <h2 className="font-display text-3xl font-bold text-slate-900 leading-snug">
                Score before you submit
              </h2>
              <p className="text-slate-500 leading-relaxed">
                Weighted keyword matching (3:1 critical:important), section placement scoring,
                and simulation of how Taleo, Workday, and Greenhouse actually filter resumes.
                Know exactly why your resume is being rejected — before it happens.
              </p>
              <div className="flex flex-wrap gap-2">
                <span className="bg-indigo-50 text-indigo-700 border border-indigo-100 rounded-full px-3 py-1 text-xs font-semibold">
                  20+ ATS rules
                </span>
                <span className="bg-indigo-50 text-indigo-700 border border-indigo-100 rounded-full px-3 py-1 text-xs font-semibold">
                  17 role families
                </span>
                <span className="bg-indigo-50 text-indigo-700 border border-indigo-100 rounded-full px-3 py-1 text-xs font-semibold">
                  3 platform simulators
                </span>
              </div>
            </div>
            <div className="rounded-2xl border border-indigo-100 bg-white p-6 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-slate-700">ATS Score</span>
                <span className="text-2xl font-black text-indigo-600">84<span className="text-base font-normal text-slate-400">/100</span></span>
              </div>
              <div className="w-full bg-slate-100 rounded-full h-2">
                <div className="bg-indigo-500 h-2 rounded-full" style={{ width: "84%" }} />
              </div>
              <div className="space-y-2 pt-2">
                {[
                  { label: "Keyword Match", pct: 91, color: "bg-emerald-400" },
                  { label: "Section Order", pct: 100, color: "bg-emerald-400" },
                  { label: "Contact Info", pct: 100, color: "bg-emerald-400" },
                  { label: "Taleo Compat.", pct: 78, color: "bg-amber-400" },
                  { label: "Workday Compat.", pct: 72, color: "bg-amber-400" },
                ].map((row) => (
                  <div key={row.label} className="flex items-center gap-3">
                    <span className="text-xs text-slate-500 w-32 shrink-0">{row.label}</span>
                    <div className="flex-1 bg-slate-100 rounded-full h-1.5">
                      <div className={`${row.color} h-1.5 rounded-full`} style={{ width: `${row.pct}%` }} />
                    </div>
                    <span className="text-xs font-semibold text-slate-600 w-8 text-right">{row.pct}%</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── Feature 2 — Canvas Editing ── */}
      <section className="bg-white border-b border-slate-100 py-20">
        <div className="max-w-5xl mx-auto px-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-12 items-center">
            {/* Visual mock — left */}
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-6 shadow-sm space-y-3 order-2 md:order-1">
              <div className="text-xs font-semibold text-slate-400 uppercase tracking-widest mb-4">Live Canvas Preview</div>
              <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-2 shadow-sm">
                <div className="h-3 bg-slate-200 rounded w-2/3" />
                <div className="h-2 bg-slate-100 rounded w-1/2" />
              </div>
              <div className="bg-white rounded-xl border-2 border-indigo-300 p-4 space-y-2 shadow-sm ring-2 ring-indigo-100">
                <div className="flex items-center gap-2 mb-1">
                  <Eye className="w-3 h-3 text-indigo-500" />
                  <span className="text-[10px] text-indigo-500 font-semibold">Editing — Experience</span>
                </div>
                <div className="h-2.5 bg-indigo-100 rounded w-full" />
                <div className="h-2 bg-slate-100 rounded w-4/5" />
                <div className="h-2 bg-slate-100 rounded w-3/5" />
              </div>
              <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-2 shadow-sm">
                <div className="h-3 bg-slate-200 rounded w-2/3" />
                <div className="h-2 bg-slate-100 rounded w-3/4" />
                <div className="h-2 bg-slate-100 rounded w-1/2" />
              </div>
              <p className="text-[10px] text-slate-400 text-center pt-1">Click any section to edit in place</p>
            </div>
            {/* Text — right */}
            <div className="flex flex-col gap-5 order-1 md:order-2">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-violet-100 flex items-center justify-center">
                  <Eye className="w-5 h-5 text-violet-600" />
                </div>
                <span className="text-xs font-semibold text-violet-600 uppercase tracking-widest">Canvas Editing</span>
              </div>
              <h2 className="font-display text-3xl font-bold text-slate-900 leading-snug">
                Edit directly on the document
              </h2>
              <p className="text-slate-500 leading-relaxed">
                Click any field on the live A4 preview to edit. Add or remove experience entries,
                reorder bullets with drag-and-drop, Ctrl+B for bold — all on the canvas.
                No form panels, no switching tabs.
              </p>
              <div className="flex flex-wrap gap-2">
                <span className="bg-indigo-50 text-indigo-700 border border-indigo-100 rounded-full px-3 py-1 text-xs font-semibold">
                  WYSIWYG
                </span>
                <span className="bg-indigo-50 text-indigo-700 border border-indigo-100 rounded-full px-3 py-1 text-xs font-semibold">
                  12 templates
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── Feature 3 — Download ── */}
      <section className="bg-slate-50 border-b border-slate-100 py-20">
        <div className="max-w-5xl mx-auto px-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-12 items-center">
            <div className="flex flex-col gap-5">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-100 flex items-center justify-center">
                  <Download className="w-5 h-5 text-emerald-600" />
                </div>
                <span className="text-xs font-semibold text-emerald-600 uppercase tracking-widest">Export</span>
              </div>
              <h2 className="font-display text-3xl font-bold text-slate-900 leading-snug">
                PDF that matches what you see
              </h2>
              <p className="text-slate-500 leading-relaxed">
                Download PDF (ATS-safe), DOCX (editable), or plain text (Taleo). The preview
                mirrors the output exactly — what you see is what recruiters and ATS systems receive.
              </p>
              <div className="flex flex-wrap gap-2">
                <span className="bg-indigo-50 text-indigo-700 border border-indigo-100 rounded-full px-3 py-1 text-xs font-semibold">
                  PDF
                </span>
                <span className="bg-indigo-50 text-indigo-700 border border-indigo-100 rounded-full px-3 py-1 text-xs font-semibold">
                  DOCX
                </span>
                <span className="bg-indigo-50 text-indigo-700 border border-indigo-100 rounded-full px-3 py-1 text-xs font-semibold">
                  TXT
                </span>
              </div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-3">
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-widest mb-4">Download formats</p>
              {[
                { label: "PDF", sub: "ATS-safe · Pixel-perfect", color: "bg-indigo-600", icon: Download },
                { label: "DOCX", sub: "Editable in Word / Google Docs", color: "bg-emerald-600", icon: FileText },
                { label: "Plain Text", sub: "Taleo / paste-optimized", color: "bg-amber-500", icon: FileText },
              ].map((fmt) => (
                <div key={fmt.label} className="flex items-center gap-4 rounded-xl border border-slate-100 p-3 hover:bg-slate-50 transition-colors">
                  <div className={`w-8 h-8 rounded-lg ${fmt.color} flex items-center justify-center shrink-0`}>
                    <fmt.icon className="w-4 h-4 text-white" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-slate-800">{fmt.label}</p>
                    <p className="text-xs text-slate-400">{fmt.sub}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ── Template Showcase ── */}
      <section className="bg-white py-20">
        <div className="max-w-5xl mx-auto px-6">
          <div className="text-center mb-12">
            <h2 className="font-display text-3xl font-bold text-slate-900 mb-3">Choose a template, build your resume.</h2>
            <p className="text-slate-500">Every template is ATS-tested and renders pixel-perfectly to PDF.</p>
          </div>
          <div className="flex flex-wrap gap-3 justify-center mt-6">
            {templates.map((t) => (
              <Link
                key={t.name}
                href="/builder"
                className="flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:border-indigo-300 hover:text-indigo-700 hover:shadow-sm transition-all"
              >
                <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: t.accent }} />
                {t.name}
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* ── Final CTA ── */}
      <section className="bg-indigo-600 py-20 text-center px-6">
        <h2 className="text-3xl font-bold text-white mb-3">Ready to get past the ATS?</h2>
        <p className="text-indigo-200 mb-8 text-lg max-w-xl mx-auto leading-relaxed">
          Score your existing resume or build a new one. Free, no account, takes under 10 minutes.
        </p>
        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <Link
            href="/quick-ats"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-white px-8 py-3.5 text-base font-semibold text-indigo-600 hover:bg-indigo-50 transition-colors shadow-lg shadow-indigo-800/20"
          >
            <Upload className="w-5 h-5" /> Upload &amp; Score
          </Link>
          <Link
            href="/builder"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-500 border border-indigo-400 px-8 py-3.5 text-base font-semibold text-white hover:bg-indigo-400 transition-colors"
          >
            Start Building <ArrowRight className="w-5 h-5" />
          </Link>
        </div>
      </section>

      {/* ── Footer ── */}
      <footer className="border-t border-slate-100 py-8 text-center text-xs text-slate-400 space-y-1">
        <p>ResumeForge · Research-backed ATS scoring · No accounts · Data stays on your device</p>
        <p>Your resume is yours.</p>
      </footer>

    </main>
  );
}
