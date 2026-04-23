"use client";
import { useState, useEffect } from "react";
import { useResumeStore } from "@/store/resumeStore";
import { SectionStyle } from "@/types/resume";
import { RotateCcw } from "lucide-react";

const SECTION_LABELS: Record<string, string> = {
  summary:        "Summary",
  experience:     "Experience",
  education:      "Education",
  skills:         "Skills",
  projects:       "Projects",
  certifications: "Certifications",
  achievements:   "Achievements",
};

// Based on reference: 10–11pt single-page standard
// M (1.0) = template default; XS ≈ 8pt; S ≈ 9pt; L ≈ 11pt; XL ≈ 12pt
const SCALE_OPTIONS: { label: string; value: number }[] = [
  { label: "XS", value: 0.82 },
  { label: "S",  value: 0.91 },
  { label: "M",  value: 1.00 },
  { label: "L",  value: 1.09 },
  { label: "XL", value: 1.18 },
];

const FONT_OPTIONS: { label: string; value: SectionStyle["fontFamily"] }[] = [
  { label: "Sans",   value: "sans"      },
  { label: "Serif",  value: "serif"     },
  { label: "Mono",   value: "mono"      },
  { label: "Narrow", value: "condensed" },
];

const COLOR_SWATCHES = [
  "#1a1a1a", // near-black (minimal, executive)
  "#0f172a", // dark navy (swiss, sharp)
  "#1e3a5f", // dark blue (academic)
  "#4f46e5", // indigo (modern)
  "#0ea5e9", // sky blue (tech)
  "#059669", // emerald green
  "#dc2626", // red (bold)
  "#92400e", // amber-brown (elegant)
  "#6d28d9", // violet (stellar)
  "#d97706", // amber/gold
];

function SectionRow({
  id,
  style,
  onChange,
}: {
  id: string;
  style: SectionStyle;
  onChange: (s: Partial<SectionStyle>) => void;
}) {
  const [colorInput, setColorInput] = useState(style.headingColor ?? "");

  // Keep colorInput in sync with external style prop (e.g. after "Reset all")
  useEffect(() => {
    setColorInput(style.headingColor ?? "");
  }, [style.headingColor]);

  const currentScale = style.scale ?? 1.0;

  return (
    <div className="border border-slate-100 dark:border-slate-700 rounded-xl p-3 space-y-2.5">
      <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">{SECTION_LABELS[id] ?? id}</span>

      {/* Scale */}
      <div>
        <p className="text-[10px] text-slate-400 dark:text-slate-500 mb-1">Size</p>
        <div className="flex gap-1">
          {SCALE_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              onClick={() => onChange({ scale: opt.value === 1.0 ? undefined : opt.value })}
              className={[
                "flex-1 text-[10px] font-semibold py-1 rounded-lg transition-colors",
                Math.abs(currentScale - opt.value) < 0.01
                  ? "bg-indigo-600 text-white"
                  : "bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-600",
              ].join(" ")}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Heading color */}
      <div>
        <p className="text-[10px] text-slate-400 dark:text-slate-500 mb-1">Heading color</p>
        <div className="flex flex-wrap gap-1 mb-1.5">
          {COLOR_SWATCHES.map((hex) => (
            <button
              key={hex}
              onClick={() => { onChange({ headingColor: hex }); setColorInput(hex); }}
              className="w-5 h-5 rounded-full border-2 transition-transform hover:scale-110"
              style={{
                backgroundColor: hex,
                borderColor: style.headingColor === hex ? "#4f46e5" : "transparent",
              }}
              title={hex}
            />
          ))}
          {/* clear */}
          <button
            onClick={() => { onChange({ headingColor: undefined }); setColorInput(""); }}
            className="w-5 h-5 rounded-full border border-dashed border-slate-300 text-[8px]
                       text-slate-400 hover:border-slate-500 flex items-center justify-center"
            title="Use template default"
          >
            ✕
          </button>
        </div>
        <input
          className="input-base text-xs py-1.5 px-2"
          placeholder="#4f46e5"
          value={colorInput}
          onChange={(e) => setColorInput(e.target.value)}
          onBlur={() => {
            const v = colorInput.trim();
            if (/^#[0-9a-f]{3,6}$/i.test(v)) {
              onChange({ headingColor: v });
            } else if (!v) {
              onChange({ headingColor: undefined });
            }
          }}
        />
      </div>

      {/* Font family */}
      <div>
        <p className="text-[10px] text-slate-400 dark:text-slate-500 mb-1">Font</p>
        <div className="flex gap-1">
          {FONT_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              onClick={() => onChange({ fontFamily: style.fontFamily === opt.value ? undefined : opt.value })}
              className={[
                "flex-1 text-[10px] py-1 rounded-lg transition-colors",
                style.fontFamily === opt.value
                  ? "bg-indigo-600 text-white font-semibold"
                  : "bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-600",
              ].join(" ")}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function SectionStylePanel() {
  const { sectionOrder, styles, setSectionStyle, resetStyles } = useResumeStore();

  return (
    <div className="absolute right-0 top-full mt-1.5 z-50 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700
                    rounded-2xl shadow-xl w-72 max-h-[70vh] overflow-y-auto p-4 animate-fade-in">
      <div className="flex items-center justify-between mb-3">
        <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">Section Styles</span>
        <button
          onClick={resetStyles}
          className="btn-ghost text-[10px] py-1 px-2 gap-1"
          title="Reset all styles"
        >
          <RotateCcw className="w-3 h-3" /> Reset all
        </button>
      </div>

      <div className="space-y-2">
        {sectionOrder.map((id) => (
          <SectionRow
            key={id}
            id={id}
            style={(styles[id as keyof typeof styles] as import("@/types/resume").SectionStyle | undefined) ?? {}}
            onChange={(s) => setSectionStyle(id, s)}
          />
        ))}
      </div>

      <p className="text-[10px] text-slate-400 dark:text-slate-500 text-center mt-3">
        Style changes appear in live preview instantly
      </p>
    </div>
  );
}
