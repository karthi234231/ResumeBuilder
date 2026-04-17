"use client";
import Link from "next/link";
import { FileText, Zap, Shield, Download, ArrowRight, CheckCircle } from "lucide-react";

const features = [
  {
    icon: FileText,
    title: "3 Professional Templates",
    desc: "Minimal, Modern, and Classic — all ATS-safe by design.",
  },
  {
    icon: Zap,
    title: "Instant PDF Generation",
    desc: "LaTeX-quality PDF in seconds. No installs, no accounts.",
  },
  {
    icon: Shield,
    title: "ATS Optimized",
    desc: "Every template is engineered to pass applicant tracking systems.",
  },
  {
    icon: Download,
    title: "Download & Own",
    desc: "Your resume is yours. Download PDF or raw LaTeX source.",
  },
];

const steps = [
  { n: "01", label: "Fill in your details" },
  { n: "02", label: "Pick a template"      },
  { n: "03", label: "Download your PDF"    },
];

export default function HomePage() {
  return (
    <main className="min-h-screen bg-white">

      {/* ── Nav ── */}
      <nav className="border-b border-slate-100 px-6 py-4 flex items-center justify-between max-w-6xl mx-auto">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-indigo-600 flex items-center justify-center">
            <FileText className="w-4 h-4 text-white" />
          </div>
          <span className="font-bold text-slate-900 text-lg">ResumeForge</span>
        </div>
        <Link href="/builder" className="btn-primary text-sm py-2 px-4">
          Build Resume <ArrowRight className="w-4 h-4" />
        </Link>
      </nav>

      {/* ── Hero ── */}
      <section className="max-w-6xl mx-auto px-6 pt-24 pb-20 text-center">
        <div className="inline-flex items-center gap-2 rounded-full bg-indigo-50 border border-indigo-100 px-4 py-1.5 text-xs font-medium text-indigo-600 mb-8">
          <CheckCircle className="w-3.5 h-3.5" />
          ATS-Optimized · LaTeX Quality · Free
        </div>
        <h1 className="text-5xl sm:text-6xl font-bold text-slate-900 leading-tight tracking-tight mb-6">
          Build a resume that<br />
          <span className="text-indigo-600">actually gets seen</span>
        </h1>
        <p className="text-xl text-slate-500 max-w-2xl mx-auto mb-10 leading-relaxed">
          Fill in your details, pick a template, and download a LaTeX-quality PDF.
          No LaTeX knowledge. No accounts. No cost.
        </p>
        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <Link href="/builder" className="btn-primary text-base px-8 py-3">
            Build My Resume <ArrowRight className="w-5 h-5" />
          </Link>
        </div>
      </section>

      {/* ── How it works ── */}
      <section className="bg-slate-50 border-y border-slate-100 py-20">
        <div className="max-w-6xl mx-auto px-6">
          <h2 className="text-3xl font-bold text-slate-900 text-center mb-12">How it works</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-8">
            {steps.map((s) => (
              <div key={s.n} className="text-center">
                <div className="text-5xl font-black text-indigo-100 mb-3">{s.n}</div>
                <p className="text-lg font-semibold text-slate-800">{s.label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Features ── */}
      <section className="max-w-6xl mx-auto px-6 py-24">
        <h2 className="text-3xl font-bold text-slate-900 text-center mb-12">Everything you need</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {features.map((f) => (
            <div key={f.title} className="card p-6">
              <div className="w-10 h-10 rounded-lg bg-indigo-50 flex items-center justify-center mb-4">
                <f.icon className="w-5 h-5 text-indigo-600" />
              </div>
              <h3 className="font-semibold text-slate-900 mb-2">{f.title}</h3>
              <p className="text-sm text-slate-500 leading-relaxed">{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── CTA ── */}
      <section className="bg-indigo-600 py-20 text-center">
        <h2 className="text-3xl font-bold text-white mb-4">Ready to build your resume?</h2>
        <p className="text-indigo-200 mb-8 text-lg">Takes less than 10 minutes.</p>
        <Link href="/builder" className="inline-flex items-center gap-2 rounded-lg bg-white px-8 py-3 text-base font-semibold text-indigo-600 hover:bg-indigo-50 transition-colors">
          Get Started <ArrowRight className="w-5 h-5" />
        </Link>
      </section>

      {/* ── Footer ── */}
      <footer className="border-t border-slate-100 py-8 text-center text-sm text-slate-400">
        Built with LaTeX · No data stored · Your resume stays on your device
      </footer>
    </main>
  );
}
