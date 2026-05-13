"use client";
import { useState } from "react";
import { useResumeStore } from "@/store/resumeStore";
import { TEMPLATES, TemplateId } from "@/types/resume";
import { CheckCircle2, ArrowRight, Upload, FileText, Edit3 } from "lucide-react";
import Link from "next/link";
import SectionArchitect from "@/components/SectionArchitect";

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
  const [step, setStep] = useState<"template" | "sections">("template");

  const goToSections = () => setStep("sections");
  const confirm = () => setTemplateSelected(true);

  // Step 2: SectionArchitect
  if (step === "sections") {
    return <SectionArchitect onConfirm={() => confirm()} />;
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 dark:from-slate-900 to-indigo-50/40 dark:to-indigo-950/20 flex flex-col items-center justify-center px-4 py-10">

      {/* Logo + headline */}
      <Link href="/" className="flex items-center gap-3 mb-2 hover:opacity-80 transition-opacity">
        <div className="w-9 h-9 rounded-xl bg-indigo-600 flex items-center justify-center shadow-md shadow-indigo-600/30">
          <FileText className="w-5 h-5 text-white" />
        </div>
        <span className="font-display text-2xl font-bold text-slate-900 dark:text-slate-100">ResumeForge</span>
      </Link>
      <p className="text-slate-500 dark:text-slate-400 text-sm mb-8 text-center max-w-sm">
        Professional resumes — faster than Word, smarter than plain text.
      </p>

      {/* Two-path cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 w-full max-w-xl mb-8">
        {/* Start Fresh */}
        <div className="card p-6 flex flex-col gap-4 hover:shadow-lg transition-shadow duration-200">
          <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-900/40 flex items-center justify-center">
            <Edit3 className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
          </div>
          <div>
            <h3 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100 mb-1">Start Fresh</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Guided form. Takes ~8 minutes. We walk you through every section.
            </p>
          </div>
          <button onClick={goToSections} className="btn-primary w-full justify-center mt-auto">
            Start Building
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        {/* Import Resume */}
        <div className="card p-6 flex flex-col gap-4 hover:shadow-lg transition-shadow duration-200">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-900/40 flex items-center justify-center">
            <Upload className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div>
            <h3 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100 mb-1">Import Resume</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Upload PDF or DOCX. We auto-fill everything in ~15 seconds.
            </p>
          </div>
          <button
            onClick={() => { goToSections(); onUpload(); }}
            className="btn-secondary w-full justify-center mt-auto"
          >
            <Upload className="w-4 h-4" />
            Choose File
          </button>
        </div>
      </div>

      {/* Template picker — horizontal scroll */}
      <div className="w-full max-w-2xl mb-6">
        <p className="font-display text-sm text-slate-600 dark:text-slate-400 mb-3 text-center italic">
          Choose a starting template
        </p>
        <div className="flex gap-3 overflow-x-auto pb-2 scrollbar-none px-1">
          {TEMPLATES.map((t) => {
            const Thumb = THUMBS[t.id];
            const isSelected = template === t.id;
            return (
              <button
                key={t.id}
                onClick={() => setTemplate(t.id)}
                onMouseEnter={() => setHovered(t.id)}
                onMouseLeave={() => setHovered(null)}
                className={`flex-shrink-0 flex flex-col rounded-xl border-2 overflow-hidden transition-all duration-150 w-28 ${
                  isSelected
                    ? "border-indigo-600 shadow-md shadow-indigo-600/20"
                    : "border-slate-200 dark:border-slate-700 hover:border-slate-300"
                }`}
              >
                <div className="h-20 bg-white overflow-hidden">
                  <Thumb />
                </div>
                <div className="px-2 py-1.5 bg-white dark:bg-slate-800 border-t border-slate-100 dark:border-slate-700">
                  <div className="flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: t.accent }} />
                    <span className="text-[10px] font-medium text-slate-600 dark:text-slate-300 truncate">{t.name}</span>
                    {isSelected && <CheckCircle2 className="w-2.5 h-2.5 text-indigo-600 ml-auto shrink-0" />}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Load backup */}
      <p className="text-xs text-slate-400 dark:text-slate-500 text-center">
        Already have a draft?{" "}
        <button
          onClick={() => {
            confirm(); // JSON backup → skip section picker, go straight in
            window.dispatchEvent(new CustomEvent("resumeforge:open-json-import"));
          }}
          className="text-indigo-500 hover:text-indigo-600 dark:text-indigo-400 underline underline-offset-2"
        >
          Load backup →
        </button>
      </p>
    </div>
  );
}
