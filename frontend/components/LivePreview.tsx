"use client";
import { useEffect, useRef, useState } from "react";
import ResumePreview from "@/components/ResumePreview";
import { ResumeData, TemplateId } from "@/types/resume";
import { AlertTriangle } from "lucide-react";

// A4 at 96 dpi: 210mm × 297mm = 794px × 1123px
const A4_W = 794;
const A4_H = 1123;

interface Props {
  resume: ResumeData;
  template: TemplateId;
}

export default function LivePreview({ resume, template }: Props) {
  const wrapRef    = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const [scale, setScale]         = useState(0.5);
  const [overflow, setOverflow]   = useState(false);
  const [overflowPx, setOverflowPx] = useState(0);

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

  // Detect content overflow beyond one A4 page
  useEffect(() => {
    const el = contentRef.current;
    if (!el) return;
    const check = () => {
      const h = el.scrollHeight;
      setOverflow(h > A4_H);
      setOverflowPx(Math.max(0, h - A4_H));
    };
    check();
    const ro = new ResizeObserver(check);
    ro.observe(el);
    return () => ro.disconnect();
  }, [resume]);

  const scaledHeight = A4_H * scale;

  return (
    <div className="flex flex-col">
      {/* Scaled A4 preview */}
      <div ref={wrapRef} className="w-full relative">
        {/* Outer box sets visible height, shows scroll if needed */}
        <div style={{ height: scaledHeight, overflow: "hidden", position: "relative" }}>
          {/* Inner real-size A4, scaled down */}
          <div
            ref={contentRef}
            style={{
              width:           A4_W,
              height:          A4_H,
              transform:       `scale(${scale})`,
              transformOrigin: "top left",
              position:        "absolute",
              top: 0,
              left: 0,
            }}
          >
            <ResumePreview resume={resume} template={template} />
          </div>

          {/* Page-break indicator line */}
          {overflow && (
            <div
              style={{
                position:  "absolute",
                top:       A4_H * scale,
                left:      0,
                right:     0,
                height:    2,
                background: "#ef4444",
                zIndex:    10,
                pointerEvents: "none",
              }}
            />
          )}
        </div>
      </div>

      {/* Overflow warning */}
      {overflow && (
        <div className="mx-4 mt-2 flex items-center gap-2 rounded-xl border border-red-200
                        bg-red-50 px-3 py-2 animate-fade-in">
          <AlertTriangle className="w-4 h-4 text-red-500 shrink-0" />
          <p className="text-xs text-red-700 flex-1">
            <strong>Content overflows 1 page</strong> by ~{Math.round(overflowPx * 0.264)}mm.
            Shorten bullets or reduce the scale of some sections.
          </p>
        </div>
      )}

      {resume.personal.name && (
        <p className="text-center text-[10px] text-slate-400 dark:text-slate-500 mt-3">
          This preview mirrors your PDF exactly · download to get the final file
        </p>
      )}
    </div>
  );
}
