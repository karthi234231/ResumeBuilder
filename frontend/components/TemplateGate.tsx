"use client";
import { useState } from "react";
import { useResumeStore } from "@/store/resumeStore";
import { TEMPLATES, TemplateId } from "@/types/resume";
import { CheckCircle2, ArrowRight, Upload } from "lucide-react";

// ── Tiny template thumbnail previews ──
function MinimalThumb() {
  return (
    <div className="w-full h-full bg-white p-3 font-mono text-[3.5px] leading-[1.6] text-slate-900 select-none overflow-hidden">
      <div className="text-[5px] font-bold mb-0.5 border-b border-slate-900 pb-0.5">JOHN DOE</div>
      <div className="text-slate-500 mb-1">john@email.com · +91 99999 · Hyderabad</div>
      <div className="font-bold uppercase border-b border-slate-400 pb-0.5 mb-0.5">Experience</div>
      <div className="font-bold">Software Engineer — Cognizant</div>
      <div className="text-slate-500 mb-0.5">Jul 2023 – Present</div>
      <div>• Built Spring Boot microservices handling 50K req/s</div>
      <div>• Reduced query time by 35% via indexing</div>
      <div className="font-bold uppercase border-b border-slate-400 pb-0.5 mb-0.5 mt-1">Education</div>
      <div className="font-bold">B.Tech CSE · VIT</div>
      <div className="text-slate-500">2019–2023 · GPA: 9.1</div>
      <div className="font-bold uppercase border-b border-slate-400 pb-0.5 mb-0.5 mt-1">Skills</div>
      <div>Java · Python · SQL · Spring Boot · React · AWS</div>
    </div>
  );
}
function ModernThumb() {
  return (
    <div className="w-full h-full bg-white p-3 font-sans text-[3.5px] leading-[1.6] select-none overflow-hidden">
      <div className="text-[5.5px] font-bold mb-0.5 text-indigo-600">John Doe</div>
      <div className="text-slate-400 mb-0.5">john@email.com · +91 99999 · Hyderabad</div>
      <div className="h-[0.8px] bg-indigo-600 mb-1" />
      <div className="text-[4px] font-bold text-indigo-600 uppercase mb-0.5">Experience</div>
      <div className="flex justify-between"><span className="font-bold">Software Engineer</span><span className="text-slate-400">Jul 2023–Present</span></div>
      <div className="text-indigo-500 italic mb-0.5">Cognizant · Hyderabad</div>
      <div>• Built microservices handling 50K req/s</div>
      <div>• Reduced query time by 35%</div>
      <div className="text-[4px] font-bold text-indigo-600 uppercase mb-0.5 mt-1">Skills</div>
      <div className="flex gap-0.5 flex-wrap">
        {["Java","Spring Boot","React","AWS","Docker"].map((s) => (
          <span key={s} className="bg-indigo-50 text-indigo-700 px-0.5 rounded">{s}</span>
        ))}
      </div>
    </div>
  );
}
function ClassicThumb() {
  return (
    <div className="w-full h-full bg-white p-3 font-serif text-[3.5px] leading-[1.6] text-slate-800 select-none overflow-hidden">
      <div className="text-center mb-1">
        <div className="text-[5.5px] font-bold uppercase tracking-wider">John Doe</div>
        <div className="text-slate-500">john@email.com · +91 99999 · Hyderabad</div>
        <div className="h-[1px] bg-slate-800 mt-0.5" />
      </div>
      <div className="font-bold uppercase tracking-wider border-b border-slate-700 pb-0.5 mb-0.5">Professional Experience</div>
      <div className="flex justify-between"><span className="font-bold">Cognizant</span><span className="text-slate-500">Jul 2023–Present</span></div>
      <div className="italic mb-0.5">Software Engineer · Hyderabad</div>
      <div>• Built microservices handling 50K req/s</div>
      <div className="font-bold uppercase tracking-wider border-b border-slate-700 pb-0.5 mb-0.5 mt-1">Technical Skills</div>
      <div><span className="font-bold">Languages</span>  Java, Python, SQL</div>
      <div><span className="font-bold">Frameworks</span>  Spring Boot, React</div>
    </div>
  );
}

const THUMBS = { minimal: MinimalThumb, modern: ModernThumb, classic: ClassicThumb };

interface Props {
  onUpload: () => void;
}

export default function TemplateGate({ onUpload }: Props) {
  const { template, setTemplate, setTemplateSelected } = useResumeStore();
  const [hovered, setHovered] = useState<TemplateId | null>(null);

  const confirm = () => setTemplateSelected(true);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-indigo-50/40 flex flex-col items-center justify-center px-4 py-12">
      {/* Header */}
      <div className="text-center mb-10 max-w-lg">
        <div className="inline-flex items-center gap-2 bg-indigo-50 text-indigo-600 text-xs font-semibold px-3 py-1.5 rounded-full mb-4 border border-indigo-100">
          <span className="w-1.5 h-1.5 rounded-full bg-indigo-500" />
          Step 1 of 2 — Choose your style
        </div>
        <h1 className="text-3xl font-bold text-slate-900 mb-3">
          Pick your resume template
        </h1>
        <p className="text-slate-500 text-sm leading-relaxed">
          All templates are ATS-optimised and compile to a professional PDF.
          You can change this anytime while building.
        </p>
      </div>

      {/* Template cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 w-full max-w-3xl mb-8">
        {TEMPLATES.map((t) => {
          const Thumb = THUMBS[t.id];
          const isSelected = template === t.id;
          const isHovered  = hovered === t.id;

          return (
            <button
              key={t.id}
              onClick={() => setTemplate(t.id)}
              onMouseEnter={() => setHovered(t.id)}
              onMouseLeave={() => setHovered(null)}
              className={[
                "relative text-left rounded-2xl border-2 overflow-hidden transition-all duration-200 group",
                isSelected
                  ? "border-indigo-600 shadow-xl shadow-indigo-600/20 scale-[1.02]"
                  : isHovered
                    ? "border-slate-300 shadow-lg scale-[1.01]"
                    : "border-slate-200 bg-white hover:border-slate-300",
              ].join(" ")}
            >
              {/* Selected badge */}
              {isSelected && (
                <div className="absolute top-2.5 right-2.5 z-10 bg-indigo-600 rounded-full p-0.5 shadow">
                  <CheckCircle2 className="w-4 h-4 text-white" />
                </div>
              )}

              {/* Thumbnail */}
              <div className="h-44 border-b border-slate-100 overflow-hidden bg-white">
                <Thumb />
              </div>

              {/* Info */}
              <div className="p-4 bg-white">
                <div className="flex items-center gap-2 mb-1">
                  <div className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: t.accent }} />
                  <h3 className="font-semibold text-slate-900 text-sm">{t.name}</h3>
                </div>
                <p className="text-xs text-slate-500 leading-relaxed mb-2.5">{t.description}</p>
                <div className="flex flex-wrap gap-1">
                  {t.tags.map((tag) => (
                    <span key={tag} className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-slate-100 text-slate-500">
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* CTA buttons */}
      <div className="flex flex-col sm:flex-row items-center gap-3 w-full max-w-sm">
        <button
          onClick={confirm}
          className="btn-primary w-full sm:w-auto flex-1 py-3 text-base"
        >
          Start Building
          <ArrowRight className="w-4 h-4" />
        </button>
        <button
          onClick={() => { confirm(); onUpload(); }}
          className="btn-secondary w-full sm:w-auto flex-1 py-3"
        >
          <Upload className="w-4 h-4" />
          Import Existing Resume
        </button>
      </div>

      <p className="text-xs text-slate-400 mt-4 text-center">
        Selected: <strong className="text-slate-600">{TEMPLATES.find((t) => t.id === template)?.name}</strong>
        &nbsp;·&nbsp;You can change this anytime from the preview panel
      </p>
    </div>
  );
}
