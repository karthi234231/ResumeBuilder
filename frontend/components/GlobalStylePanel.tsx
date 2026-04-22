"use client";
import { useState, useRef } from "react";
import { Palette, Check, Sliders, ChevronDown, ChevronUp } from "lucide-react";
import {
  ACCENT_COLORS,
  FONT_OPTIONS,
  DENSITY_OPTIONS,
  STYLE_PRESETS,
  type StylePreset,
} from "@/lib/stylePresets";
import type { ResumeStyles } from "@/types/resume";

interface Props {
  styles: ResumeStyles;
  onChange: (partial: Partial<ResumeStyles>) => void;
}

export default function GlobalStylePanel({ styles, onChange }: Props) {
  const [expanded, setExpanded] = useState(true);
  const colorInputRef = useRef<HTMLInputElement>(null);

  const applyPreset = (preset: StylePreset) => {
    onChange({
      accentColor: preset.accentColor,
      fontFamily: preset.fontFamily,
      lineSpacing:
        preset.density === "compact"
          ? 1.2
          : preset.density === "relaxed"
          ? 1.8
          : 1.5,
    });
  };

  const currentAccent = styles.accentColor ?? "#4F46E5";
  const currentFont = styles.fontFamily ?? "Inter";
  const currentSpacing = styles.lineSpacing ?? 1.5;
  const currentDensity =
    currentSpacing <= 1.3 ? "compact" : currentSpacing >= 1.7 ? "relaxed" : "normal";

  return (
    <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm overflow-hidden">
      {/* Header */}
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center justify-between px-5 py-4 hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-colors"
      >
        <div className="flex items-center gap-2.5">
          <div
            className="w-8 h-8 rounded-lg flex items-center justify-center"
            style={{ backgroundColor: currentAccent + "22" }}
          >
            <Palette className="w-4 h-4" style={{ color: currentAccent }} />
          </div>
          <div className="text-left">
            <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">Design & Style</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">Colors, fonts & spacing</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div
            className="w-5 h-5 rounded-full border-2 border-white shadow-sm"
            style={{ backgroundColor: currentAccent }}
          />
          {expanded ? (
            <ChevronUp className="w-4 h-4 text-slate-400" />
          ) : (
            <ChevronDown className="w-4 h-4 text-slate-400" />
          )}
        </div>
      </button>

      {expanded && (
        <div className="px-5 pb-5 space-y-5 border-t border-slate-100 dark:border-slate-700 pt-4">
          {/* Presets */}
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-slate-500 dark:text-slate-400 mb-3">
              Quick Presets
            </p>
            <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-none -mx-1 px-1">
              {STYLE_PRESETS.map((preset) => {
                const isActive =
                  preset.accentColor === currentAccent && preset.fontFamily === currentFont;
                return (
                  <button
                    key={preset.id}
                    onClick={() => applyPreset(preset)}
                    className={`flex-shrink-0 w-28 p-2.5 rounded-xl border-2 cursor-pointer transition-all text-left hover:shadow-md ${
                      isActive
                        ? "border-indigo-500 bg-indigo-50 dark:bg-indigo-950/30"
                        : "border-slate-200 dark:border-slate-600 hover:border-slate-300"
                    }`}
                  >
                    <div
                      className="w-full h-2 rounded-full mb-2"
                      style={{ backgroundColor: preset.accentColor }}
                    />
                    <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 truncate">
                      {preset.name}
                    </p>
                    <p className="text-xs text-slate-400 mt-0.5 truncate">{preset.description}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Accent Color */}
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-slate-500 dark:text-slate-400 mb-3">
              Accent Color
            </p>
            <div className="flex flex-wrap gap-2">
              {ACCENT_COLORS.map((color) => (
                <button
                  key={color.value}
                  onClick={() => onChange({ accentColor: color.value })}
                  title={color.name}
                  className={`w-8 h-8 rounded-full border-2 transition-all hover:scale-110 flex items-center justify-center ${
                    currentAccent === color.value
                      ? "border-indigo-500 ring-2 ring-indigo-500 ring-offset-2 dark:ring-offset-slate-800"
                      : "border-slate-200 dark:border-slate-600"
                  }`}
                  style={{ backgroundColor: color.value }}
                >
                  {currentAccent === color.value && (
                    <Check className="w-3 h-3 text-white" />
                  )}
                </button>
              ))}
              {/* Custom color */}
              <button
                onClick={() => colorInputRef.current?.click()}
                className="w-8 h-8 rounded-full border-2 border-dashed border-slate-300 dark:border-slate-600 flex items-center justify-center hover:border-indigo-400 transition-all"
                title="Custom color"
              >
                <Sliders className="w-3 h-3 text-slate-400" />
              </button>
              <input
                ref={colorInputRef}
                type="color"
                className="sr-only"
                value={currentAccent}
                onChange={(e) => onChange({ accentColor: e.target.value })}
              />
            </div>
          </div>

          {/* Font Family */}
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-slate-500 dark:text-slate-400 mb-2">
              Font Family
            </p>
            <select
              value={currentFont}
              onChange={(e) => onChange({ fontFamily: e.target.value })}
              className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-lg text-slate-700 dark:text-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              {FONT_OPTIONS.map((f) => (
                <option key={f.value} value={f.value}>
                  {f.label}
                </option>
              ))}
            </select>
          </div>

          {/* Page Density */}
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-slate-500 dark:text-slate-400 mb-2">
              Page Density
            </p>
            <div className="flex gap-1 p-1 bg-slate-100 dark:bg-slate-700 rounded-lg">
              {DENSITY_OPTIONS.map((d) => (
                <button
                  key={d.value}
                  onClick={() =>
                    onChange({
                      lineSpacing:
                        d.value === "compact" ? 1.2 : d.value === "relaxed" ? 1.8 : 1.5,
                    })
                  }
                  title={d.description}
                  className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-all ${
                    currentDensity === d.value
                      ? "bg-white dark:bg-slate-600 text-indigo-600 dark:text-indigo-400 shadow-sm"
                      : "text-slate-600 dark:text-slate-400 hover:text-slate-800"
                  }`}
                >
                  {d.label}
                </button>
              ))}
            </div>
            <p className="text-xs text-slate-400 mt-1.5">
              {DENSITY_OPTIONS.find((d) => d.value === currentDensity)?.description}
            </p>
          </div>

          {/* Info */}
          <div className="bg-indigo-50 dark:bg-indigo-950/30 border border-indigo-100 dark:border-indigo-900 rounded-lg px-3 py-2">
            <p className="text-xs text-indigo-600 dark:text-indigo-400">
              Changes apply instantly to preview and exported PDF
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
