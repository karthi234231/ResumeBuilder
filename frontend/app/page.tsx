"use client";
import Link from "next/link";
import { FileText, Zap, Shield, Download, ArrowRight, CheckCircle, Upload, Eye, Sparkles } from "lucide-react";

const features = [
  {
    icon: Upload,
    title: "Import Existing Resume",
    desc: "Upload your old PDF or DOCX. AI extracts everything and auto-fills every field instantly.",
    badge: "AI Powered",
  },
  {
    icon: Eye,
    title: "Live Preview",
    desc: "See exactly how your resume looks before downloading. No blind guessing.",
    badge: "New",
  },
  {
    icon: Shield,
    title: "ATS Optimized",
    desc: "Every template is engineered to pass applicant tracking systems by design.",
    badge: null,
  },
  {
    icon: Download,
    title: "LaTeX Quality PDF",
    desc: "Professional PDF output compiled from LaTeX. The gold standard for resumes.",
    badge: null,
  },
  {
    icon: Sparkles,
    title: "Smart Helpers",
    desc: "Date auto-formatting, skill categorization suggestions, section clear — everything just works.",
    badge: null,
  },
  {
    icon: Zap,
    title: "Auto-Saved Locally",
    desc: "Your data is saved to your browser automatically. Close and come back — it's all there.",
    badge: null,
  },
];

const steps = [
  { n: "01", label: "Import or fill in details", desc: "Upload your old resume or type from scratch" },
  { n: "02", label: "Pick a template",           desc: "See a live preview of each template" },
  { n: "03", label: "Preview & download",        desc: "Review your resume then download the PDF" },
];

const templates = [
  { name: "Minimal", accent: "#111111", desc: "Black & white, maximum ATS" },
  { name: "Modern",  accent: "#4f46e5", desc: "Indigo accents, bold layout" },
  { name: "Classic", accent: "#1e293b", desc: "Corporate, small-caps headings" },
];

export default function HomePage() {
  return (
    <main className="min-h-screen bg-white">

      {/* ── Nav ── */}
      <nav className="border-b border-slate-100 px-6 py-4 sticky top-0 bg-white/95 backdrop-blur z-10">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-indigo-600 flex items-center justify-center shadow-sm">
              <FileText className="w-4 h-4 text-white" />
            </div>
            <span className="font-bold text-slate-900 text-lg">ResumeForge</span>
          </div>
          <Link href="/builder" className="btn-primary text-sm py-2 px-5">
            Build Resume <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </nav>

      {/* ── Hero ── */}
      <section className="max-w-6xl mx-auto px-6 pt-20 pb-16 text-center">
        <div className="inline-flex items-center gap-2 rounded-full bg-indigo-50 border border-indigo-100 px-4 py-1.5 text-xs font-semibold text-indigo-600 mb-8">
          <CheckCircle className="w-3.5 h-3.5" />
          ATS-Optimized · LaTeX Quality · Auto-Saved · Free
        </div>
        <h1 className="text-5xl sm:text-6xl font-bold text-slate-900 leading-[1.1] tracking-tight mb-6">
          Build a resume that<br />
          <span className="text-indigo-600">actually gets seen</span>
        </h1>
        <p className="text-xl text-slate-500 max-w-2xl mx-auto mb-10 leading-relaxed">
          Import your old resume or fill in the form. Pick a template, preview it live,
          and download a professional LaTeX PDF — in under 10 minutes.
        </p>
        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <Link href="/builder" className="btn-primary text-base px-8 py-3.5">
            Build My Resume <ArrowRight className="w-5 h-5" />
          </Link>
          <Link href="/builder" className="btn-secondary text-base px-8 py-3.5">
            <Upload className="w-5 h-5" /> Import Existing Resume
          </Link>
        </div>
        <p className="mt-5 text-xs text-slate-400">No account needed · Data stays on your device</p>
      </section>

      {/* ── Templates showcase ── */}
      <section className="bg-slate-50 border-y border-slate-100 py-16">
        <div className="max-w-6xl mx-auto px-6">
          <p className="text-center text-xs font-semibold text-slate-400 uppercase tracking-widest mb-8">
            3 Professional Templates
          </p>
          <div className="flex flex-wrap justify-center gap-4">
            {templates.map((t) => (
              <div key={t.name} className="card px-5 py-3.5 flex items-center gap-3 hover:shadow-md transition-shadow">
                <div className="w-3 h-3 rounded-full" style={{ backgroundColor: t.accent }} />
                <div>
                  <span className="text-sm font-semibold text-slate-800">{t.name}</span>
                  <span className="text-xs text-slate-400 ml-2">{t.desc}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── How it works ── */}
      <section className="max-w-6xl mx-auto px-6 py-20">
        <h2 className="text-3xl font-bold text-slate-900 text-center mb-4">How it works</h2>
        <p className="text-slate-500 text-center mb-12">Three steps. Under 10 minutes.</p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
          {steps.map((s) => (
            <div key={s.n} className="card p-6 text-center hover:shadow-md transition-shadow">
              <div className="text-4xl font-black text-indigo-100 mb-3">{s.n}</div>
              <p className="text-base font-semibold text-slate-800 mb-1">{s.label}</p>
              <p className="text-sm text-slate-500">{s.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── Features ── */}
      <section className="bg-slate-50 border-y border-slate-100 py-20">
        <div className="max-w-6xl mx-auto px-6">
          <h2 className="text-3xl font-bold text-slate-900 text-center mb-4">Everything you need</h2>
          <p className="text-slate-500 text-center mb-12">Built from real user feedback, not guesswork.</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {features.map((f) => (
              <div key={f.title} className="card p-5 hover:shadow-md transition-shadow">
                <div className="flex items-start justify-between mb-3">
                  <div className="w-9 h-9 rounded-lg bg-indigo-50 flex items-center justify-center">
                    <f.icon className="w-4.5 h-4.5 text-indigo-600" />
                  </div>
                  {f.badge && (
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-600">
                      {f.badge}
                    </span>
                  )}
                </div>
                <h3 className="font-semibold text-slate-900 mb-1.5">{f.title}</h3>
                <p className="text-sm text-slate-500 leading-relaxed">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── CTA ── */}
      <section className="bg-indigo-600 py-20 text-center px-6">
        <h2 className="text-3xl font-bold text-white mb-3">Ready to build your resume?</h2>
        <p className="text-indigo-200 mb-8 text-lg max-w-xl mx-auto">
          Takes less than 10 minutes. Your data stays on your device.
        </p>
        <Link href="/builder"
          className="inline-flex items-center gap-2 rounded-xl bg-white px-8 py-3.5 text-base font-semibold text-indigo-600 hover:bg-indigo-50 transition-colors shadow-lg shadow-indigo-800/20">
          Get Started Free <ArrowRight className="w-5 h-5" />
        </Link>
      </section>

      {/* ── Footer ── */}
      <footer className="border-t border-slate-100 py-8 text-center text-xs text-slate-400 space-y-1">
        <p>Built with LaTeX · No accounts · No data stored on servers</p>
        <p>Your resume is yours.</p>
      </footer>
    </main>
  );
}
