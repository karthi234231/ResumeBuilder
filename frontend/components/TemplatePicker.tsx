"use client";
import { TEMPLATES, TemplateId } from "@/types/resume";
import { useResumeStore } from "@/store/resumeStore";
import { CheckCircle2 } from "lucide-react";

// ── Thumbnail preview components (all at ~3.5px scale) ───────────────────────

function MinimalPreview() {
  return (
    <div className="w-full h-full bg-white p-3 text-[3.5px] leading-[1.5] text-[#1a1a1a] select-none overflow-hidden" style={{ fontFamily: "Georgia, serif" }}>
      <div className="text-[5.5px] font-bold mb-0.5">Karthik Jogi</div>
      <div className="text-[#666] mb-1">karthik@email.com · +91 99999 · Hyderabad</div>
      <div className="font-bold uppercase border-b border-[#1a1a1a] pb-0.5 mb-0.5" style={{ fontSize: "3.8px", letterSpacing: "0.07em" }}>Experience</div>
      <div className="flex justify-between"><span className="font-bold">Software Engineer</span><span className="text-[#666]">Jul 2025 – Present</span></div>
      <div className="italic text-[#666] mb-0.5">Cognizant, Hyderabad</div>
      <div>• Designed microservices handling 1M+ requests/day</div>
      <div className="font-bold uppercase border-b border-[#1a1a1a] pb-0.5 mb-0.5 mt-1" style={{ fontSize: "3.8px", letterSpacing: "0.07em" }}>Skills</div>
      <div className="text-[#1a1a1a]"><span className="font-bold">Languages: </span>Java, Python, SQL, TypeScript</div>
    </div>
  );
}

function ModernPreview() {
  return (
    <div className="w-full h-full bg-white p-3 text-[3.5px] leading-[1.5] select-none overflow-hidden" style={{ fontFamily: "'Helvetica Neue', Arial, sans-serif" }}>
      <div className="text-[6px] font-bold mb-0.5 text-[#4f46e5]">Karthik Jogi</div>
      <div className="text-[#6b7280] mb-0.5">karthik@email.com · +91 99999 · Hyderabad</div>
      <div className="h-[0.8px] bg-[#4f46e5] mb-1" />
      <div className="font-bold uppercase text-[#4f46e5] border-b border-[#4f46e5] pb-0.5 mb-0.5" style={{ fontSize: "3.8px" }}>Experience</div>
      <div className="flex justify-between"><span className="font-bold">Software Engineer</span><span className="text-[#6b7280]">Jul 2025 – Present</span></div>
      <div className="italic text-[#4f46e5] mb-0.5">Cognizant · Hyderabad</div>
      <div>• Built microservices handling 1M+ requests/day</div>
      <div className="font-bold uppercase text-[#4f46e5] border-b border-[#4f46e5] pb-0.5 mb-0.5 mt-1" style={{ fontSize: "3.8px" }}>Skills</div>
      <div><span className="font-bold text-[#4f46e5]">Languages: </span>Java, Python, TypeScript</div>
    </div>
  );
}

function ClassicPreview() {
  return (
    <div className="w-full h-full bg-white p-3 text-[3.5px] leading-[1.5] text-[#1e293b] select-none overflow-hidden" style={{ fontFamily: "Palatino, Georgia, serif" }}>
      <div className="text-center mb-0.5">
        <div className="text-[5.5px] font-bold uppercase tracking-wider">Karthik Jogi</div>
        <div className="text-[#64748b]">karthik@email.com · +91 99999 · Hyderabad</div>
        <div className="h-[1px] bg-[#1e293b] mt-0.5 mb-[1px]" />
        <div className="h-[0.3px] bg-[#1e293b] mb-0.5" />
      </div>
      <div className="font-bold uppercase border-b border-[#1e293b] pb-0.5 mb-0.5" style={{ fontSize: "3.8px" }}>Professional Experience</div>
      <div className="flex justify-between"><span className="font-bold">Cognizant</span><span className="text-[#64748b]">Jul 2025 – Present</span></div>
      <div className="italic text-[#64748b] mb-0.5">Software Engineer · Hyderabad</div>
      <div>• Built microservices handling 1M+ requests/day</div>
    </div>
  );
}

function ExecutivePreview() {
  return (
    <div className="w-full h-full bg-white text-[3.5px] leading-[1.5] text-[#1a1a1a] select-none overflow-hidden" style={{ fontFamily: "'Helvetica Neue', Arial, sans-serif" }}>
      <div className="bg-[#1a1a1a] px-3 py-2 mb-1">
        <div className="text-[5.5px] font-bold text-white">Karthik Jogi</div>
        <div className="text-[#aaa]">karthik@email.com · +91 99999 · Hyderabad</div>
      </div>
      <div className="px-3">
        <div className="font-bold uppercase border-b border-[#1a1a1a] pb-0.5 mb-0.5" style={{ fontSize: "3.8px" }}>Experience</div>
        <div className="flex justify-between"><span className="font-bold">Software Engineer</span><span className="text-[#777]">Jul 2025 – Present</span></div>
        <div className="italic text-[#777] mb-0.5">Cognizant, Hyderabad</div>
        <div>• Built microservices handling 1M+ requests/day</div>
        <div className="font-bold uppercase border-b border-[#1a1a1a] pb-0.5 mb-0.5 mt-1" style={{ fontSize: "3.8px" }}>Skills</div>
        <div><span className="font-bold">Languages: </span>Java, Python, SQL</div>
      </div>
    </div>
  );
}

function AcademicPreview() {
  return (
    <div className="w-full h-full bg-white p-3 text-[3.5px] leading-[1.5] text-[#1a1a1a] select-none overflow-hidden" style={{ fontFamily: "Georgia, serif" }}>
      <div className="text-center mb-1">
        <div className="text-[6px] font-bold text-[#1e3a5f] tracking-wide">Karthik Jogi</div>
        <div className="text-[#555]">karthik@email.com · +91 99999 · Hyderabad</div>
        <div className="h-[0.8px] bg-[#1e3a5f] mt-0.5 mb-[1px]" />
        <div className="h-[0.3px] bg-[#1e3a5f]" />
      </div>
      <div className="mb-0.5">
        <div className="h-[0.6px] bg-[#1e3a5f] mb-[1px]" />
        <div className="font-bold uppercase text-[#1e3a5f]" style={{ fontSize: "3.8px" }}>Professional Experience</div>
        <div className="h-[0.3px] bg-[#1e3a5f] mt-[1px] mb-0.5" />
      </div>
      <div className="flex justify-between"><span className="font-bold">Software Engineer</span><span className="text-[#555]">Jul 2025 – Present</span></div>
      <div className="italic text-[#1e3a5f] mb-0.5">Cognizant, Hyderabad</div>
      <div>• Designed large-scale distributed systems</div>
    </div>
  );
}

function TechPreview() {
  return (
    <div className="w-full h-full bg-white p-3 text-[3.5px] leading-[1.5] text-[#0f172a] select-none overflow-hidden" style={{ fontFamily: "'Helvetica Neue', Arial, sans-serif" }}>
      <div className="text-[5.5px] font-bold mb-0.5 text-[#0ea5e9]">Karthik Jogi</div>
      <div className="text-[#64748b] mb-1">karthik@email.com · +91 99999 · Hyderabad</div>
      <div className="font-bold uppercase text-[#0ea5e9] border-b border-[#0ea5e9] pb-0.5 mb-0.5" style={{ fontSize: "3.8px" }}>Experience</div>
      <div className="flex justify-between"><span className="font-bold">Software Engineer</span><span className="text-[#64748b]">Jul 2025 – Present</span></div>
      <div className="italic text-[#0ea5e9] mb-0.5">Cognizant · Hyderabad</div>
      <div>• Designed Spring Boot microservices</div>
      <div>• Reduced API latency by 40%</div>
      <div className="font-bold uppercase text-[#0ea5e9] border-b border-[#0ea5e9] pb-0.5 mb-0.5 mt-1" style={{ fontSize: "3.8px" }}>Tech Stack</div>
      <div><span className="font-bold text-[#0ea5e9]">Languages: </span>Java, Python, TypeScript</div>
    </div>
  );
}

function BoldPreview() {
  return (
    <div className="w-full h-full bg-white p-3 text-[3.5px] leading-[1.45] text-[#111827] select-none overflow-hidden" style={{ fontFamily: "'Helvetica Neue', Arial, sans-serif" }}>
      <div className="text-[8px] font-black mb-0.5 text-[#111827]">Karthik Jogi</div>
      <div className="text-[#6b7280] mb-1">karthik@email.com · +91 99999 · Hyderabad</div>
      <div className="flex items-center gap-1 mb-0.5">
        <div className="w-[1.5px] h-[5px] bg-[#dc2626]" />
        <span className="font-bold uppercase text-[#111827]" style={{ fontSize: "3.8px" }}>Experience</span>
      </div>
      <div className="flex justify-between"><span className="font-bold">Software Engineer</span><span className="text-[#6b7280]">Jul 2025 – Present</span></div>
      <div className="italic text-[#dc2626] mb-0.5">Cognizant · Hyderabad</div>
      <div>• Reduced query time by 35% via indexing</div>
      <div className="flex items-center gap-1 mb-0.5 mt-1">
        <div className="w-[1.5px] h-[5px] bg-[#dc2626]" />
        <span className="font-bold uppercase text-[#111827]" style={{ fontSize: "3.8px" }}>Skills</span>
      </div>
      <div><span className="font-bold text-[#dc2626]">Languages: </span>Java, Python, SQL</div>
    </div>
  );
}

function ElegantPreview() {
  return (
    <div className="w-full h-full bg-white p-3 text-[3.5px] leading-[1.55] text-[#1a1a1a] select-none overflow-hidden" style={{ fontFamily: "Palatino, Georgia, serif" }}>
      <div className="text-[6px] italic text-[#92400e] mb-0.5">Karthik Jogi</div>
      <div className="text-[#92400e] mb-1" style={{ fontSize: "3px" }}>karthik@email.com · +91 99999 · Hyderabad</div>
      <div className="font-bold italic text-[#92400e] border-b mb-0.5" style={{ fontSize: "3.8px", borderColor: "#92400e", borderWidth: "0.3px" }}>Experience</div>
      <div className="flex justify-between"><span className="font-bold">Software Engineer</span><span className="text-[#92400e]">Jul 2025 – Present</span></div>
      <div className="italic text-[#92400e] mb-0.5">Cognizant · Hyderabad</div>
      <div>• Reduced API latency by 40% via caching</div>
      <div className="font-bold italic text-[#92400e] border-b mb-0.5 mt-1" style={{ fontSize: "3.8px", borderColor: "#92400e", borderWidth: "0.3px" }}>Skills</div>
      <div><span className="font-bold text-[#92400e]">Languages: </span>Java, Python, SQL</div>
    </div>
  );
}

function CompactPreview() {
  return (
    <div className="w-full h-full bg-white p-2.5 text-[3px] leading-[1.3] text-[#1a1a1a] select-none overflow-hidden" style={{ fontFamily: "'Arial Narrow', Arial, sans-serif" }}>
      <div className="text-[5px] font-bold mb-0.5">Karthik Jogi</div>
      <div className="text-[#6b7280] mb-0.5" style={{ fontSize: "2.8px" }}>karthik@email.com · +91 99999 · Hyderabad · LinkedIn · GitHub</div>
      <div className="font-bold uppercase border-b border-[#374151] pb-[1px] mb-0.5" style={{ fontSize: "3.2px" }}>Experience</div>
      <div className="flex justify-between"><span className="font-bold">Software Engineer — Cognizant</span><span className="text-[#6b7280]">Jul 2025–Present</span></div>
      <div>• Designed microservices handling 1M+ requests</div>
      <div>• Reduced query time by 35% via indexing</div>
      <div>• Led team of 5 engineers on cloud migration</div>
      <div className="font-bold uppercase border-b border-[#374151] pb-[1px] mb-0.5 mt-0.5" style={{ fontSize: "3.2px" }}>Education</div>
      <div className="flex justify-between"><span className="font-bold">B.Tech CS — VIT</span><span className="text-[#6b7280]">2021–2025</span></div>
      <div className="font-bold uppercase border-b border-[#374151] pb-[1px] mb-0.5 mt-0.5" style={{ fontSize: "3.2px" }}>Skills</div>
      <div>Java · Python · SQL · Spring Boot · React · Docker · AWS · PostgreSQL</div>
    </div>
  );
}

function SwissPreview() {
  return (
    <div className="w-full h-full bg-white p-3 text-[3.5px] leading-[1.45] text-[#0f172a] select-none overflow-hidden" style={{ fontFamily: "'Helvetica Neue', Arial, sans-serif" }}>
      <div className="text-[6.5px] font-bold tracking-wider mb-0.5">Karthik Jogi</div>
      <div className="text-[#64748b] mb-1">karthik@email.com · +91 99999 · Hyderabad</div>
      <div className="flex items-baseline gap-1 mb-[1px]">
        <span className="font-bold text-[#0f172a]" style={{ fontSize: "3.2px" }}>01</span>
        <span className="font-bold uppercase" style={{ fontSize: "3.8px" }}>Experience</span>
      </div>
      <div className="h-[0.4px] bg-[#0f172a] mb-0.5" />
      <div className="flex justify-between"><span className="font-bold">Software Engineer</span><span className="text-[#64748b]">Jul 2025 – Present</span></div>
      <div className="italic text-[#64748b] mb-0.5">Cognizant · Hyderabad</div>
      <div>• Designed distributed microservices</div>
      <div className="flex items-baseline gap-1 mb-[1px] mt-1">
        <span className="font-bold text-[#0f172a]" style={{ fontSize: "3.2px" }}>02</span>
        <span className="font-bold uppercase" style={{ fontSize: "3.8px" }}>Skills</span>
      </div>
      <div className="h-[0.4px] bg-[#0f172a] mb-0.5" />
      <div><span className="font-bold">Languages: </span>Java, Python, TypeScript</div>
    </div>
  );
}

function SharpPreview() {
  return (
    <div className="w-full h-full bg-white p-3 text-[3.5px] leading-[1.45] text-[#1a1a1a] select-none overflow-hidden" style={{ fontFamily: "'Segoe UI', Arial, sans-serif" }}>
      <div className="text-[5.5px] font-bold mb-0.5 text-[#0f172a]">Karthik Jogi</div>
      <div className="text-[#94a3b8] mb-1">karthik@email.com · +91 99999 · Hyderabad</div>
      <div className="font-bold uppercase text-[#0f172a] border-b-[1.5px] border-[#0f172a] pb-0.5 mb-0.5" style={{ fontSize: "3.8px" }}>Experience</div>
      <div className="flex justify-between"><span className="font-bold">Software Engineer</span><span className="text-[#94a3b8]">Jul 2025 – Present</span></div>
      <div className="italic text-[#94a3b8] mb-0.5">Cognizant, Hyderabad</div>
      <div>• Designed microservices handling 1M+ requests</div>
      <div className="font-bold uppercase text-[#0f172a] border-b-[1.5px] border-[#0f172a] pb-0.5 mb-0.5 mt-1" style={{ fontSize: "3.8px" }}>Skills</div>
      <div><span className="font-bold">Languages: </span>Java, Python, SQL</div>
    </div>
  );
}

function StellarPreview() {
  return (
    <div className="w-full h-full bg-white p-3 text-[3.5px] leading-[1.45] text-[#1a1a1a] select-none overflow-hidden" style={{ fontFamily: "Georgia, serif" }}>
      <div className="text-[5.5px] font-bold mb-0.5 text-[#6d28d9]">Karthik Jogi</div>
      <div className="text-[#6b7280] mb-0.5">karthik@email.com · +91 99999 · Hyderabad</div>
      <div className="h-[0.8px] bg-[#6d28d9] mb-1" />
      <div className="bg-[#6d28d9] text-white font-bold uppercase px-1 py-[1px] mb-0.5" style={{ fontSize: "3.5px" }}>Experience</div>
      <div className="flex justify-between"><span className="font-bold">Software Engineer</span><span className="text-[#6b7280]">Jul 2025 – Present</span></div>
      <div className="italic text-[#6d28d9] mb-0.5">Cognizant · Hyderabad</div>
      <div>• Designed microservices handling 1M+ requests</div>
      <div className="bg-[#6d28d9] text-white font-bold uppercase px-1 py-[1px] mb-0.5 mt-1" style={{ fontSize: "3.5px" }}>Skills</div>
      <div><span className="font-bold text-[#6d28d9]">Languages: </span>Java, Python, SQL</div>
    </div>
  );
}

// ── Preview map ───────────────────────────────────────────────────────────────
const PREVIEWS: Record<string, React.ComponentType> = {
  minimal:   MinimalPreview,
  modern:    ModernPreview,
  classic:   ClassicPreview,
  executive: ExecutivePreview,
  academic:  AcademicPreview,
  tech:      TechPreview,
  bold:      BoldPreview,
  elegant:   ElegantPreview,
  compact:   CompactPreview,
  swiss:     SwissPreview,
  sharp:     SharpPreview,
  stellar:   StellarPreview,
};

// ── TemplatePicker ────────────────────────────────────────────────────────────
export default function TemplatePicker() {
  const { template, setTemplate } = useResumeStore();

  return (
    <div className="animate-fade-in">
      <h2 className="section-title mb-1">Choose a Template</h2>
      <p className="text-sm text-slate-500 dark:text-slate-400 mb-6">
        12 professional templates — each compiles to a pixel-perfect LaTeX PDF.
        All are ATS-compatible with proper heading hierarchy.
      </p>

      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-4">
        {TEMPLATES.map((t) => {
          const isSelected = template === t.id;
          const Preview    = PREVIEWS[t.id] ?? MinimalPreview;
          return (
            <button
              key={t.id}
              onClick={() => setTemplate(t.id as TemplateId)}
              className={[
                "relative text-left rounded-2xl border-2 overflow-hidden transition-all duration-200",
                isSelected
                  ? "border-indigo-600 shadow-lg shadow-indigo-600/15 scale-[1.02]"
                  : "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-slate-300 dark:hover:border-slate-600 hover:shadow-md",
              ].join(" ")}
            >
              {/* Thumbnail preview */}
              <div className="h-40 border-b border-slate-100 dark:border-slate-700 overflow-hidden bg-white">
                <Preview />
              </div>

              {/* Info */}
              <div className="p-3 bg-white dark:bg-slate-800">
                <div className="flex items-center justify-between mb-1">
                  <div className="flex items-center gap-1.5">
                    <div className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: t.accent }} />
                    <h3 className="font-semibold text-slate-900 dark:text-slate-100 text-xs">{t.name}</h3>
                  </div>
                  {isSelected && <CheckCircle2 className="w-3.5 h-3.5 text-indigo-600 shrink-0" />}
                </div>
                <p className="text-[10px] text-slate-500 dark:text-slate-400 leading-relaxed mb-2">{t.description}</p>
                <div className="flex flex-wrap gap-1">
                  {t.tags.map((tag) => (
                    <span key={tag} className="text-[9px] font-medium px-1.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-400">
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      <div className="mt-5 warn-box">
        <p className="text-xs text-amber-700 dark:text-amber-300">
          <strong>Selected: {TEMPLATES.find((t) => t.id === template)?.name}</strong>
          {" "}— Click <strong>Next</strong> to fill in your details and preview the full resume.
        </p>
      </div>
    </div>
  );
}
