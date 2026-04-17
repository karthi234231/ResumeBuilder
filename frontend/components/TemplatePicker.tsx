"use client";
import { TEMPLATES, TemplateId } from "@/types/resume";
import { useResumeStore } from "@/store/resumeStore";
import { CheckCircle2 } from "lucide-react";

export default function TemplatePicker() {
  const { template, setTemplate } = useResumeStore();

  return (
    <div>
      <h2 className="section-title mb-1">Choose a Template</h2>
      <p className="text-sm text-slate-500 mb-6">All templates are ATS-compatible and compile to high-quality PDF.</p>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {TEMPLATES.map((t) => {
          const isSelected = template === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setTemplate(t.id as TemplateId)}
              className={[
                "relative text-left rounded-xl border-2 p-5 transition-all duration-150 hover:shadow-md",
                isSelected
                  ? "border-indigo-600 bg-indigo-50 shadow-md"
                  : "border-slate-200 bg-white hover:border-slate-300",
              ].join(" ")}
            >
              {/* Selected badge */}
              {isSelected && (
                <CheckCircle2 className="absolute top-3 right-3 w-5 h-5 text-indigo-600" />
              )}

              {/* Color swatch */}
              <div
                className="w-10 h-10 rounded-lg mb-4 flex items-center justify-center"
                style={{ backgroundColor: t.accent + "20" }}
              >
                <div className="w-4 h-4 rounded" style={{ backgroundColor: t.accent }} />
              </div>

              <h3 className="font-semibold text-slate-900 mb-1">{t.name}</h3>
              <p className="text-xs text-slate-500 mb-3 leading-relaxed">{t.description}</p>

              {/* Tags */}
              <div className="flex flex-wrap gap-1.5">
                {t.tags.map((tag) => (
                  <span
                    key={tag}
                    className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-slate-100 text-slate-500"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </button>
          );
        })}
      </div>

      <div className="mt-6 p-4 rounded-lg bg-amber-50 border border-amber-100">
        <p className="text-xs text-amber-700 leading-relaxed">
          <strong>Selected: {TEMPLATES.find((t) => t.id === template)?.name}</strong> —{" "}
          {TEMPLATES.find((t) => t.id === template)?.description}
        </p>
      </div>
    </div>
  );
}
