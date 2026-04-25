"use client";

import { useState, useRef } from "react";
import { CheckCircle2, Lock } from "lucide-react";
import { useResumeStore } from "@/store/resumeStore";

// ── Types ─────────────────────────────────────────────────────────────────────

interface SectionDef {
  key: string;
  label: string;
  icon: string;
  recommended: boolean;
  locked: boolean;
}

interface Props {
  onConfirm: (selectedSections: string[]) => void;
}

// ── Data ──────────────────────────────────────────────────────────────────────

const PERSONAL_SECTION: SectionDef = {
  key: "personal",
  label: "Personal Info",
  icon: "👤",
  recommended: true,
  locked: true,
};

const ALL_SECTIONS: SectionDef[] = [
  { key: "summary",        label: "Professional Summary",  icon: "📝", recommended: true,  locked: false },
  { key: "experience",     label: "Work Experience",       icon: "💼", recommended: true,  locked: false },
  { key: "education",      label: "Education",             icon: "🎓", recommended: true,  locked: false },
  { key: "skills",         label: "Skills",                icon: "🛠️", recommended: true,  locked: false },
  { key: "projects",       label: "Projects",              icon: "📁", recommended: false, locked: false },
  { key: "certifications", label: "Certifications",        icon: "📜", recommended: false, locked: false },
  { key: "achievements",   label: "Awards & Achievements", icon: "🏆", recommended: false, locked: false },
];

const DEFAULT_SELECTED = ALL_SECTIONS.filter((s) => s.recommended).map((s) => s.key);

// ── Helpers ───────────────────────────────────────────────────────────────────

function getPageEstimate(totalSections: number): string {
  // totalSections includes personal (locked) + user-selected
  if (totalSections <= 4) return "1 page";
  if (totalSections <= 7) return "~1–2 pages";
  return "~2 pages";
}

// ── Component ─────────────────────────────────────────────────────────────────

export default function SectionArchitect({ onConfirm }: Props) {
  // selected keys (does NOT include "personal" — it's always locked first)
  const [selected, setSelected] = useState<string[]>(DEFAULT_SELECTED);

  // ordered list of selected keys for the reorder strip (excludes personal)
  const [ordered, setOrdered] = useState<string[]>(DEFAULT_SELECTED);

  // drag state refs (no re-render needed)
  const dragKey = useRef<string | null>(null);
  const dragOverKey = useRef<string | null>(null);

  const setSectionOrder = useResumeStore((s) => s.setSectionOrder);

  // ── Toggle a section card ────────────────────────────────────────────────

  function toggleSection(key: string) {
    setSelected((prev) => {
      const next = prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key];
      // keep ordering consistent: preserve existing order, append new ones at end
      setOrdered((prevOrder) => {
        const retained = prevOrder.filter((k) => next.includes(k));
        const added = next.filter((k) => !prevOrder.includes(k));
        return [...retained, ...added];
      });
      return next;
    });
  }

  // ── Drag-and-drop handlers ───────────────────────────────────────────────

  function handleDragStart(key: string) {
    dragKey.current = key;
  }

  function handleDragOver(e: React.DragEvent, key: string) {
    e.preventDefault();
    dragOverKey.current = key;
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    const from = dragKey.current;
    const to = dragOverKey.current;
    if (!from || !to || from === to) return;

    setOrdered((prev) => {
      const next = [...prev];
      const fromIdx = next.indexOf(from);
      const toIdx = next.indexOf(to);
      if (fromIdx < 0 || toIdx < 0) return prev;
      next.splice(fromIdx, 1);
      next.splice(toIdx, 0, from);
      return next;
    });

    dragKey.current = null;
    dragOverKey.current = null;
  }

  // ── Confirm ──────────────────────────────────────────────────────────────

  function handleConfirm() {
    // Final ordered list: personal always first, then user-ordered selected sections
    const orderedSelected = ["personal", ...ordered.filter((k) => selected.includes(k))];
    setSectionOrder(orderedSelected);
    onConfirm(orderedSelected);
  }

  // ── Derived values ───────────────────────────────────────────────────────

  // +1 for the locked "personal" section
  const totalCount = selected.length + 1;
  const pageEstimate = getPageEstimate(totalCount);

  // Pills to render in the reorder strip (only selected, in order)
  const orderedSelected = ordered.filter((k) => selected.includes(k));

  // Look up section def by key quickly
  const sectionMap = Object.fromEntries(
    [...ALL_SECTIONS, PERSONAL_SECTION].map((s) => [s.key, s])
  );

  // ── Render ───────────────────────────────────────────────────────────────

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-white flex flex-col items-center px-4 py-10">

      {/* ── Progress bar ────────────────────────────────────────────────── */}
      <nav className="w-full max-w-3xl mb-10">
        <ol className="flex items-center justify-center gap-2 text-sm font-medium">
          {/* Step 1 – Template (done) */}
          <li className="flex items-center gap-1.5 text-indigo-600">
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-indigo-600 text-white text-xs font-bold">
              ✓
            </span>
            <span>Template</span>
          </li>

          {/* Connector */}
          <li className="flex-1 h-px bg-slate-200 max-w-[80px]" aria-hidden />

          {/* Step 2 – Sections (active) */}
          <li className="flex items-center gap-1.5 text-indigo-700 font-semibold">
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-indigo-600 text-white text-xs font-bold">
              2
            </span>
            <span>Sections</span>
          </li>

          {/* Connector */}
          <li className="flex-1 h-px bg-slate-200 max-w-[80px]" aria-hidden />

          {/* Step 3 – Build (upcoming) */}
          <li className="flex items-center gap-1.5 text-slate-400">
            <span className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-slate-300 text-xs font-bold">
              3
            </span>
            <span>Build</span>
          </li>
        </ol>
      </nav>

      {/* ── Heading ─────────────────────────────────────────────────────── */}
      <div className="w-full max-w-3xl mb-8 text-center">
        <h2 className="font-display text-3xl font-bold text-slate-800 mb-2">
          What goes in your resume?
        </h2>
        <p className="text-sm text-slate-500 max-w-sm mx-auto">
          Pick the sections you need — drag to reorder, add or remove anytime while building.
        </p>
      </div>

      {/* ── Section cards grid ───────────────────────────────────────────── */}
      <div className="w-full max-w-3xl grid grid-cols-2 sm:grid-cols-3 gap-3 mb-8">

        {/* Locked "Personal Info" card — always selected */}
        <div
          key={PERSONAL_SECTION.key}
          className="relative rounded-xl border-2 border-indigo-400 bg-indigo-50 p-4 flex flex-col gap-2 select-none opacity-90"
          aria-disabled="true"
        >
          {/* Lock icon top-right */}
          <span className="absolute top-2 right-2 text-indigo-400">
            <Lock size={14} />
          </span>

          <span className="text-2xl leading-none">{PERSONAL_SECTION.icon}</span>
          <span className="text-sm font-semibold text-slate-700 leading-tight">
            {PERSONAL_SECTION.label}
          </span>

          <span className="inline-flex self-start items-center gap-1 rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-semibold text-indigo-700">
            Always included
          </span>
        </div>

        {/* Toggleable section cards */}
        {ALL_SECTIONS.map((section) => {
          const isSelected = selected.includes(section.key);

          return (
            <button
              key={section.key}
              type="button"
              onClick={() => toggleSection(section.key)}
              className={[
                "relative rounded-xl border-2 p-4 flex flex-col gap-2 text-left transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400",
                isSelected
                  ? "border-indigo-500 bg-indigo-50 shadow-sm"
                  : "border-slate-200 bg-white hover:border-slate-300 hover:shadow-sm",
              ].join(" ")}
              aria-pressed={isSelected}
            >
              {/* Checkmark top-right when selected */}
              {isSelected && (
                <span className="absolute top-2 right-2 text-indigo-500">
                  <CheckCircle2 size={16} />
                </span>
              )}

              <span className="text-2xl leading-none">{section.icon}</span>
              <span className="text-sm font-semibold text-slate-700 leading-tight">
                {section.label}
              </span>

              {section.recommended && (
                <span className="inline-flex self-start items-center rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                  Recommended
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* ── Reorder strip ───────────────────────────────────────────────── */}
      <div className="w-full max-w-3xl mb-8">
        <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-2">
          Drag to reorder:
        </p>

        <div
          className="flex flex-wrap gap-2 rounded-xl border border-slate-200 bg-slate-100/60 p-3 min-h-[52px]"
          onDragOver={(e) => e.preventDefault()}
        >
          {/* Locked personal pill — always first */}
          <div className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-indigo-50 border border-indigo-200 text-xs font-medium text-indigo-700 select-none">
            <Lock size={11} className="opacity-60" />
            <span>{PERSONAL_SECTION.icon}</span>
            <span>{PERSONAL_SECTION.label}</span>
          </div>

          {/* Draggable section pills */}
          {orderedSelected.map((key) => {
            const def = sectionMap[key];
            if (!def) return null;
            return (
              <div
                key={key}
                draggable
                onDragStart={() => handleDragStart(key)}
                onDragOver={(e) => handleDragOver(e, key)}
                onDrop={handleDrop}
                className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-medium text-slate-700 cursor-grab active:cursor-grabbing active:shadow-md active:scale-105 transition-transform select-none"
                title="Drag to reorder"
              >
                {/* Drag handle */}
                <span className="text-slate-400 text-[11px] leading-none">≡</span>
                <span>{def.icon}</span>
                <span>{def.label}</span>
              </div>
            );
          })}

          {/* Empty state when nothing is selected */}
          {orderedSelected.length === 0 && (
            <p className="text-xs text-slate-400 italic self-center">
              Select at least one section above
            </p>
          )}
        </div>
      </div>

      {/* ── Footer: page estimate + CTA ─────────────────────────────────── */}
      <div className="w-full max-w-3xl flex flex-col sm:flex-row items-center justify-between gap-4">
        <p className="text-sm text-slate-500">
          Estimated:{" "}
          <span className="font-semibold text-slate-700">{pageEstimate}</span>
        </p>

        <button
          type="button"
          onClick={handleConfirm}
          disabled={selected.length === 0}
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-6 py-2.5 text-sm font-semibold text-white shadow-sm shadow-indigo-200 hover:from-indigo-700 hover:to-violet-700 hover:shadow-md active:scale-95 transition-all disabled:opacity-40 disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
        >
          Start Building
          <span aria-hidden>→</span>
        </button>
      </div>
    </div>
  );
}
