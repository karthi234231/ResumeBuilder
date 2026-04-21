"use client";
import { useEffect, useRef, useState } from "react";
import ResumePreview from "@/components/ResumePreview";
import { ResumeData, TemplateId, TEMPLATES } from "@/types/resume";
import { Palette } from "lucide-react";

// A4 at 96 dpi: 210mm × 297mm = 794px × 1123px
const A4_W = 794;
const A4_H = 1123;

interface Props {
  resume: ResumeData;
  template: TemplateId;
  onChangeTemplate?: () => void;
}

export default function LivePreview({ resume, template, onChangeTemplate }: Props) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.5);

  // Recalculate scale whenever the container resizes
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;

    const update = () => {
      const w = el.clientWidth;
      if (w > 0) setScale(w / A4_W);
    };
    update();

    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const scaledHeight = A4_H * scale;

  return (
    <div className="flex flex-col h-full">
      {/* Panel toolbar */}
      <div className="flex items-center justify-between px-4 py-2.5 border-b border-slate-200 bg-white shrink-0">
        <div className="flex items-center gap-2">
          <div
            className="w-3 h-3 rounded-full"
            style={{ backgroundColor: TEMPLATES.find((t) => t.id === template)?.accent ?? "#4f46e5" }}
          />
          <span className="text-xs font-semibold text-slate-700">
            {TEMPLATES.find((t) => t.id === template)?.name ?? "Template"} Preview
          </span>
          <span className="text-[10px] text-slate-400 bg-slate-100 px-1.5 py-0.5 rounded-full font-medium">
            Live
          </span>
        </div>
        {onChangeTemplate && (
          <button
            onClick={onChangeTemplate}
            className="btn-ghost text-xs py-1.5 px-2.5 gap-1"
          >
            <Palette className="w-3.5 h-3.5" />
            Change Template
          </button>
        )}
      </div>

      {/* Scaled A4 preview */}
      <div className="flex-1 overflow-y-auto bg-slate-100 p-4">
        {/* Width probe: takes full panel width, we scale against A4_W */}
        <div ref={wrapRef} className="w-full">
          {/* Outer box sets visible height based on scale, clips overflow */}
          <div style={{ height: scaledHeight, overflow: "hidden", position: "relative" }}>
            {/* Inner box is the real A4 size, scaled down via transform */}
            <div
              style={{
                width:  A4_W,
                height: A4_H,
                transform: `scale(${scale})`,
                transformOrigin: "top left",
                position: "absolute",
                top: 0,
                left: 0,
              }}
            >
              <ResumePreview resume={resume} template={template} />
            </div>
          </div>
        </div>

        {resume.personal.name && (
          <p className="text-center text-[10px] text-slate-400 mt-3">
            This preview mirrors your PDF exactly · download to get the final file
          </p>
        )}
      </div>
    </div>
  );
}
