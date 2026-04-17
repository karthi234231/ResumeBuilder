"use client";
import { TEMPLATES, TemplateId } from "@/types/resume";
import { useResumeStore } from "@/store/resumeStore";
import { CheckCircle2 } from "lucide-react";

function MinimalPreview() {
  return (
    <div className="w-full h-full bg-white p-3 font-mono text-[3.5px] leading-[1.6] text-slate-900 select-none overflow-hidden">
      <div className="text-[5px] font-bold mb-0.5 border-b border-slate-900 pb-0.5">KARTHIK JOGI</div>
      <div className="text-slate-500 mb-1">karthik@email.com · +91 99999 · Hyderabad</div>
      <div className="font-bold uppercase border-b border-slate-400 pb-0.5 mb-0.5">Experience</div>
      <div className="font-bold">Software Engineer — Cognizant</div>
      <div className="text-slate-500 mb-0.5">Jul 2025 – Present</div>
      <div>• Designed Spring Boot microservices handling concurrent requests</div>
      <div>• Reduced query time by 35% via indexing strategies</div>
      <div className="font-bold uppercase border-b border-slate-400 pb-0.5 mb-0.5 mt-1">Education</div>
      <div className="font-bold">B.Tech in Computer Science · VIT</div>
      <div className="text-slate-500">2021 – 2025 · GPA: 9.1</div>
      <div className="font-bold uppercase border-b border-slate-400 pb-0.5 mb-0.5 mt-1">Skills</div>
      <div>Java · Python · SQL · Spring Boot · React · AWS</div>
    </div>
  );
}

function ModernPreview() {
  return (
    <div className="w-full h-full bg-white p-3 font-sans text-[3.5px] leading-[1.6] select-none overflow-hidden">
      <div className="text-[5.5px] font-bold mb-0.5 text-indigo-600">Karthik Jogi</div>
      <div className="text-slate-400 mb-0.5">karthik@email.com · +91 99999 · Hyderabad</div>
      <div className="h-[0.8px] bg-indigo-600 mb-1" />
      <div className="text-[4px] font-bold text-indigo-600 uppercase mb-0.5">Experience</div>
      <div className="flex justify-between">
        <span className="font-bold">Software Engineer</span>
        <span className="text-slate-400">Jul 2025 – Present</span>
      </div>
      <div className="text-indigo-500 italic mb-0.5">Cognizant</div>
      <div>• Designed Spring Boot microservices</div>
      <div>• Reduced query time by 35%</div>
      <div className="text-[4px] font-bold text-indigo-600 uppercase mb-0.5 mt-1">Skills</div>
      <div className="flex gap-0.5 flex-wrap">
        {["Java","Python","Spring Boot","React","AWS","Docker"].map(s => (
          <span key={s} className="bg-indigo-50 text-indigo-700 px-0.5 rounded">{s}</span>
        ))}
      </div>
    </div>
  );
}

function ClassicPreview() {
  return (
    <div className="w-full h-full bg-white p-3 font-serif text-[3.5px] leading-[1.6] text-slate-800 select-none overflow-hidden">
      <div className="text-center mb-1">
        <div className="text-[5.5px] font-bold uppercase tracking-wider">Karthik Jogi</div>
        <div className="text-slate-500">karthik@email.com · +91 99999 · Hyderabad</div>
        <div className="h-[1px] bg-slate-800 mt-0.5" />
      </div>
      <div className="font-bold uppercase tracking-wider border-b border-slate-700 pb-0.5 mb-0.5">Professional Experience</div>
      <div className="flex justify-between">
        <span className="font-bold">Cognizant</span>
        <span className="text-slate-500">Jul 2025 – Present</span>
      </div>
      <div className="italic mb-0.5">Software Engineer · Hyderabad</div>
      <div>• Designed Spring Boot microservices</div>
      <div>• Reduced query time by 35%</div>
      <div className="font-bold uppercase tracking-wider border-b border-slate-700 pb-0.5 mb-0.5 mt-1">Technical Skills</div>
      <div><span className="font-bold">Languages</span>  Java, Python, SQL</div>
      <div><span className="font-bold">Frameworks</span>  Spring Boot, React</div>
    </div>
  );
}

const PREVIEWS = {
  minimal: MinimalPreview,
  modern:  ModernPreview,
  classic: ClassicPreview,
};

export default function TemplatePicker() {
  const { template, setTemplate } = useResumeStore();

  return (
    <div className="animate-fade-in">
      <h2 className="section-title mb-1">Choose a Template</h2>
      <p className="text-sm text-slate-500 mb-6">
        All templates are ATS-compatible and compile to professional LaTeX PDF.
        The preview below shows exactly how your resume will be structured.
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        {TEMPLATES.map((t) => {
          const isSelected = template === t.id;
          const Preview = PREVIEWS[t.id];
          return (
            <button
              key={t.id}
              onClick={() => setTemplate(t.id as TemplateId)}
              className={[
                "relative text-left rounded-2xl border-2 overflow-hidden transition-all duration-200",
                isSelected
                  ? "border-indigo-600 shadow-lg shadow-indigo-600/15 scale-[1.02]"
                  : "border-slate-200 bg-white hover:border-slate-300 hover:shadow-md",
              ].join(" ")}
            >
              {/* Live mini preview */}
              <div className="h-44 border-b border-slate-100 overflow-hidden bg-white">
                <div className="w-full h-full transform scale-100 origin-top-left">
                  <Preview />
                </div>
              </div>

              {/* Info */}
              <div className="p-4 bg-white">
                <div className="flex items-center justify-between mb-1">
                  <div className="flex items-center gap-2">
                    <div className="w-3 h-3 rounded-full" style={{ backgroundColor: t.accent }} />
                    <h3 className="font-semibold text-slate-900 text-sm">{t.name}</h3>
                  </div>
                  {isSelected && <CheckCircle2 className="w-4 h-4 text-indigo-600 shrink-0" />}
                </div>
                <p className="text-xs text-slate-500 leading-relaxed mb-2">{t.description}</p>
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

      <div className="mt-5 warn-box">
        <p className="text-xs text-amber-700">
          <strong>Selected: {TEMPLATES.find((t) => t.id === template)?.name}</strong>
          {" "}— After selecting, click <strong>Next</strong> to preview your full resume before downloading.
        </p>
      </div>
    </div>
  );
}
