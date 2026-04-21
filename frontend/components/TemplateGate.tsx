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

function ExecutiveThumb() {
  return (
    <div className="w-full h-full bg-white text-[3.5px] leading-[1.5] text-[#1a1a1a] select-none overflow-hidden" style={{ fontFamily: "'Helvetica Neue', Arial, sans-serif" }}>
      <div className="bg-[#1a1a1a] px-3 py-2 mb-1">
        <div className="text-[5.5px] font-bold text-white">John Doe</div>
        <div className="text-[#aaa]">john@email.com · +91 99999 · Hyderabad</div>
      </div>
      <div className="px-3">
        <div className="font-bold uppercase border-b border-[#1a1a1a] pb-0.5 mb-0.5" style={{ fontSize: "3.8px" }}>Experience</div>
        <div className="flex justify-between"><span className="font-bold">Software Engineer</span><span className="text-[#777]">Jul 2023 – Present</span></div>
        <div className="italic text-[#777] mb-0.5">Cognizant, Hyderabad</div>
        <div>• Built microservices handling 50K req/s</div>
      </div>
    </div>
  );
}
function AcademicThumb() {
  return (
    <div className="w-full h-full bg-white p-3 text-[3.5px] leading-[1.5] text-[#1a1a1a] select-none overflow-hidden" style={{ fontFamily: "Georgia, serif" }}>
      <div className="text-center mb-1">
        <div className="text-[6px] font-bold text-[#1e3a5f] tracking-wide">John Doe</div>
        <div className="text-[#555]">john@email.com · +91 99999</div>
        <div className="h-[0.8px] bg-[#1e3a5f] mt-0.5 mb-[1px]" /><div className="h-[0.3px] bg-[#1e3a5f]" />
      </div>
      <div className="font-bold uppercase text-[#1e3a5f] border-b border-[#1e3a5f] pb-0.5 mb-0.5" style={{ fontSize: "3.5px" }}>Professional Experience</div>
      <div className="flex justify-between"><span className="font-bold">Software Engineer</span><span className="text-[#555]">Jul 2023–Present</span></div>
      <div className="italic text-[#1e3a5f] mb-0.5">Cognizant, Hyderabad</div>
      <div>• Designed large-scale distributed systems</div>
    </div>
  );
}
function TechThumb() {
  return (
    <div className="w-full h-full bg-white p-3 text-[3.5px] leading-[1.5] text-[#0f172a] select-none overflow-hidden" style={{ fontFamily: "'Helvetica Neue', Arial, sans-serif" }}>
      <div className="text-[5.5px] font-bold mb-0.5 text-[#0ea5e9]">John Doe</div>
      <div className="text-[#64748b] mb-1">john@email.com · +91 99999</div>
      <div className="font-bold uppercase text-[#0ea5e9] border-b border-[#0ea5e9] pb-0.5 mb-0.5" style={{ fontSize: "3.8px" }}>Experience</div>
      <div className="flex justify-between"><span className="font-bold">Software Engineer</span><span className="text-[#64748b]">Jul 2023–Present</span></div>
      <div className="italic text-[#0ea5e9] mb-0.5">Cognizant · Hyderabad</div>
      <div>• Designed Spring Boot microservices</div>
    </div>
  );
}
function BoldThumb() {
  return (
    <div className="w-full h-full bg-white p-3 text-[3.5px] leading-[1.45] text-[#111827] select-none overflow-hidden" style={{ fontFamily: "'Helvetica Neue', Arial, sans-serif" }}>
      <div className="text-[8px] font-black mb-0.5">John Doe</div>
      <div className="text-[#6b7280] mb-1">john@email.com · +91 99999</div>
      <div className="flex items-center gap-1 mb-0.5"><div className="w-[1.5px] h-[5px] bg-[#dc2626]" /><span className="font-bold uppercase" style={{ fontSize: "3.8px" }}>Experience</span></div>
      <div className="flex justify-between"><span className="font-bold">Software Engineer</span><span className="text-[#6b7280]">Jul 2023–Present</span></div>
      <div className="italic text-[#dc2626] mb-0.5">Cognizant · Hyderabad</div>
      <div>• Reduced query time by 35%</div>
    </div>
  );
}
function ElegantThumb() {
  return (
    <div className="w-full h-full bg-white p-3 text-[3.5px] leading-[1.55] text-[#1a1a1a] select-none overflow-hidden" style={{ fontFamily: "Palatino, Georgia, serif" }}>
      <div className="text-[6px] italic text-[#92400e] mb-0.5">John Doe</div>
      <div className="text-[#92400e] mb-1" style={{ fontSize: "3px" }}>john@email.com · +91 99999</div>
      <div className="font-bold italic text-[#92400e] border-b mb-0.5" style={{ fontSize: "3.8px", borderColor: "#92400e", borderWidth: "0.3px" }}>Experience</div>
      <div className="flex justify-between"><span className="font-bold">Software Engineer</span><span className="text-[#92400e]">Jul 2023–Present</span></div>
      <div className="italic text-[#92400e] mb-0.5">Cognizant · Hyderabad</div>
      <div>• Reduced API latency by 40%</div>
    </div>
  );
}
function CompactThumb() {
  return (
    <div className="w-full h-full bg-white p-2.5 text-[3px] leading-[1.3] text-[#1a1a1a] select-none overflow-hidden" style={{ fontFamily: "'Arial Narrow', Arial, sans-serif" }}>
      <div className="text-[5px] font-bold mb-0.5">John Doe</div>
      <div className="text-[#6b7280] mb-0.5" style={{ fontSize: "2.8px" }}>john@email.com · +91 99999 · Hyderabad · LinkedIn</div>
      <div className="font-bold uppercase border-b border-[#374151] pb-[1px] mb-0.5" style={{ fontSize: "3.2px" }}>Experience</div>
      <div className="flex justify-between"><span className="font-bold">Software Engineer — Cognizant</span><span className="text-[#6b7280]">Jul 2023–Present</span></div>
      <div>• Microservices · Reduced query time by 35% · Cloud migration</div>
      <div className="font-bold uppercase border-b border-[#374151] pb-[1px] mb-0.5 mt-0.5" style={{ fontSize: "3.2px" }}>Skills</div>
      <div>Java · Python · SQL · Spring Boot · React · Docker · AWS</div>
    </div>
  );
}
function SwissThumb() {
  return (
    <div className="w-full h-full bg-white p-3 text-[3.5px] leading-[1.45] text-[#0f172a] select-none overflow-hidden" style={{ fontFamily: "'Helvetica Neue', Arial, sans-serif" }}>
      <div className="text-[6.5px] font-bold tracking-wider mb-0.5">John Doe</div>
      <div className="text-[#64748b] mb-1">john@email.com · +91 99999</div>
      <div className="flex items-baseline gap-1 mb-[1px]"><span className="font-bold" style={{ fontSize: "3.2px" }}>01</span><span className="font-bold uppercase" style={{ fontSize: "3.8px" }}>Experience</span></div>
      <div className="h-[0.4px] bg-[#0f172a] mb-0.5" />
      <div className="flex justify-between"><span className="font-bold">Software Engineer</span><span className="text-[#64748b]">Jul 2023–Present</span></div>
      <div className="italic text-[#64748b] mb-0.5">Cognizant · Hyderabad</div>
      <div>• Designed distributed microservices</div>
    </div>
  );
}
function SharpThumb() {
  return (
    <div className="w-full h-full bg-white p-3 text-[3.5px] leading-[1.45] text-[#1a1a1a] select-none overflow-hidden" style={{ fontFamily: "'Segoe UI', Arial, sans-serif" }}>
      <div className="text-[5.5px] font-bold mb-0.5 text-[#0f172a]">John Doe</div>
      <div className="text-[#94a3b8] mb-1">john@email.com · +91 99999</div>
      <div className="font-bold uppercase text-[#0f172a] border-b-[1.5px] border-[#0f172a] pb-0.5 mb-0.5" style={{ fontSize: "3.8px" }}>Experience</div>
      <div className="flex justify-between"><span className="font-bold">Software Engineer</span><span className="text-[#94a3b8]">Jul 2023–Present</span></div>
      <div className="italic text-[#94a3b8] mb-0.5">Cognizant, Hyderabad</div>
      <div>• Designed microservices handling 50K req/s</div>
    </div>
  );
}
function StellarThumb() {
  return (
    <div className="w-full h-full bg-white p-3 text-[3.5px] leading-[1.45] text-[#1a1a1a] select-none overflow-hidden" style={{ fontFamily: "Georgia, serif" }}>
      <div className="text-[5.5px] font-bold mb-0.5 text-[#6d28d9]">John Doe</div>
      <div className="text-[#6b7280] mb-0.5">john@email.com · +91 99999</div>
      <div className="h-[0.8px] bg-[#6d28d9] mb-1" />
      <div className="bg-[#6d28d9] text-white font-bold uppercase px-1 py-[1px] mb-0.5" style={{ fontSize: "3.5px" }}>Experience</div>
      <div className="flex justify-between"><span className="font-bold">Software Engineer</span><span className="text-[#6b7280]">Jul 2023–Present</span></div>
      <div className="italic text-[#6d28d9] mb-0.5">Cognizant · Hyderabad</div>
      <div>• Designed microservices handling 50K req/s</div>
    </div>
  );
}

const THUMBS: Record<string, React.ComponentType> = {
  minimal: MinimalThumb, modern: ModernThumb, classic: ClassicThumb,
  executive: ExecutiveThumb, academic: AcademicThumb, tech: TechThumb,
  bold: BoldThumb, elegant: ElegantThumb, compact: CompactThumb,
  swiss: SwissThumb, sharp: SharpThumb, stellar: StellarThumb,
};

interface Props {
  onUpload: () => void;
}

export default function TemplateGate({ onUpload }: Props) {
  const { template, setTemplate, setTemplateSelected } = useResumeStore();
  const [hovered, setHovered] = useState<TemplateId | null>(null);

  const confirm = () => setTemplateSelected(true);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 dark:from-slate-900 to-indigo-50/40 dark:to-indigo-950/20 flex flex-col items-center justify-center px-4 py-12">
      {/* Header */}
      <div className="text-center mb-10 max-w-lg">
        <div className="inline-flex items-center gap-2 bg-indigo-50 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-300 text-xs font-semibold px-3 py-1.5 rounded-full mb-4 border border-indigo-100 dark:border-indigo-800">
          <span className="w-1.5 h-1.5 rounded-full bg-indigo-500" />
          Step 1 of 2 — Choose your style
        </div>
        <h1 className="text-3xl font-bold text-slate-900 dark:text-slate-100 mb-3">
          Pick your resume template
        </h1>
        <p className="text-slate-500 dark:text-slate-400 text-sm leading-relaxed">
          All templates are ATS-optimised and compile to a professional PDF.
          You can change this anytime while building.
        </p>
      </div>

      {/* Template cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-5 w-full max-w-5xl mb-8">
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
                    ? "border-slate-300 dark:border-slate-500 shadow-lg scale-[1.01]"
                    : "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-slate-300 dark:hover:border-slate-600",
              ].join(" ")}
            >
              {/* Selected badge */}
              {isSelected && (
                <div className="absolute top-2.5 right-2.5 z-10 bg-indigo-600 rounded-full p-0.5 shadow">
                  <CheckCircle2 className="w-4 h-4 text-white" />
                </div>
              )}

              {/* Thumbnail */}
              <div className="h-44 border-b border-slate-100 dark:border-slate-700 overflow-hidden bg-white">
                <Thumb />
              </div>

              {/* Info */}
              <div className="p-4 bg-white dark:bg-slate-800">
                <div className="flex items-center gap-2 mb-1">
                  <div className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: t.accent }} />
                  <h3 className="font-semibold text-slate-900 dark:text-slate-100 text-sm">{t.name}</h3>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed mb-2.5">{t.description}</p>
                <div className="flex flex-wrap gap-1">
                  {t.tags.map((tag) => (
                    <span key={tag} className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-400">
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

      <p className="text-xs text-slate-400 dark:text-slate-500 mt-4 text-center">
        Selected: <strong className="text-slate-600 dark:text-slate-300">{TEMPLATES.find((t) => t.id === template)?.name}</strong>
        &nbsp;·&nbsp;You can change this anytime from the preview panel
      </p>
    </div>
  );
}
