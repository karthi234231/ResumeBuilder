"use client";
import { useState, useRef, useEffect } from "react";
import {
  Target, FileSearch, Sparkles, Share2, Download,
  Settings, CheckCircle2, Upload, FileJson, FolderOpen,
  Undo2, Redo2, RotateCcw, ChevronRight, ChevronLeft, X,
} from "lucide-react";

export type PanelId = "ats" | "jd" | "ai" | "share" | "export";

export interface NavRailProps {
  currentStep: number;
  stepNames: Record<number, string>;
  onStepClick: (step: number) => void;
  activePanel: PanelId | null;
  onPanelToggle: (panel: PanelId) => void;
  saveLabel: string;
  isOnline: boolean;
  onImport: () => void;
  onExportJSON: () => void;
  onImportJSON: () => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onReset: () => void;
}

const TOTAL_STEPS = 9;

const TOOLS: { id: PanelId; icon: React.ReactNode; label: string }[] = [
  { id: "ats",    icon: <Target    size={16} />, label: "ATS Scorecard" },
  { id: "jd",     icon: <FileSearch size={16} />, label: "JD Analysis" },
  { id: "ai",     icon: <Sparkles  size={16} />, label: "AI Enhance" },
  { id: "share",  icon: <Share2    size={16} />, label: "Share" },
  { id: "export", icon: <Download  size={16} />, label: "Export" },
];

export default function NavRail({
  currentStep, stepNames, onStepClick,
  activePanel, onPanelToggle,
  saveLabel, isOnline,
  onImport, onExportJSON, onImportJSON,
  canUndo, canRedo, onUndo, onRedo, onReset,
}: NavRailProps) {
  const [expanded, setExpanded]     = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const settingsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!settingsOpen) return;
    function handleMouseDown(e: MouseEvent) {
      if (settingsRef.current && !settingsRef.current.contains(e.target as Node))
        setSettingsOpen(false);
    }
    document.addEventListener("mousedown", handleMouseDown);
    return () => document.removeEventListener("mousedown", handleMouseDown);
  }, [settingsOpen]);

  const isSaving = saveLabel.toLowerCase().includes("saving");

  return (
    <aside
      className={[
        "hidden lg:flex flex-col h-full shrink-0 py-2",
        "bg-[var(--nav-rail)] border-r border-slate-200 dark:border-slate-800",
        "transition-[width] duration-300 ease-in-out overflow-hidden",
        expanded ? "w-56" : "w-16 items-center",
      ].join(" ")}
      aria-label="Navigation rail"
    >

      {/* ── Toggle button ─────────────────────────────────────── */}
      <div className={`flex shrink-0 mb-1 ${expanded ? "justify-end px-2" : "justify-center"}`}>
        <button
          onClick={() => setExpanded(v => !v)}
          aria-label={expanded ? "Collapse sidebar" : "Expand sidebar"}
          className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-[var(--ink)] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--signal)]"
        >
          {expanded ? <ChevronLeft size={14} /> : <ChevronRight size={14} />}
        </button>
      </div>

      {/* ── Steps ─────────────────────────────────────────────── */}
      <div className={`flex flex-col ${expanded ? "w-full px-2 gap-0.5" : "items-center gap-1.5"}`}>
        {Array.from({ length: TOTAL_STEPS }, (_, i) => i + 1).map((step) => {
          const isComplete = step < currentStep;
          const isCurrent  = step === currentStep;
          const label      = stepNames[step] ?? `Step ${step}`;

          const circleBase =
            "flex items-center justify-center rounded-full text-xs font-semibold cursor-pointer transition-all select-none shrink-0 " +
            "focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--signal)]";
          const circleSize = expanded ? "w-6 h-6" : "w-8 h-8";
          const circleColor = isComplete
            ? " bg-slate-400 dark:bg-slate-500 text-white"
            : isCurrent
            ? " border-2 border-[var(--signal)] text-[var(--signal)] shadow-[0_0_0_3px_rgba(37,99,235,0.15)] dark:shadow-[0_0_0_3px_rgba(96,165,250,0.15)]"
            : " border border-slate-300 dark:border-slate-600 text-slate-400 dark:text-slate-500";

          if (expanded) {
            return (
              <button
                key={step}
                onClick={() => onStepClick(step)}
                aria-label={label}
                aria-current={isCurrent ? "step" : undefined}
                className={[
                  "flex items-center gap-2.5 w-full px-2 py-1.5 rounded-lg transition-colors",
                  "focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--signal)]",
                  isCurrent
                    ? "bg-[var(--signal)]/10 text-[var(--signal)]"
                    : "hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400",
                ].join(" ")}
              >
                <span className={`${circleBase} ${circleSize} ${circleColor}`}>
                  {isComplete ? <CheckCircle2 size={12} strokeWidth={2.5} /> : <span>{step}</span>}
                </span>
                <span className="text-xs font-medium truncate">{label}</span>
              </button>
            );
          }

          return (
            <button
              key={step}
              className={`${circleBase} ${circleSize} ${circleColor}`}
              title={label}
              aria-label={label}
              aria-current={isCurrent ? "step" : undefined}
              onClick={() => onStepClick(step)}
            >
              {isComplete ? <CheckCircle2 size={14} strokeWidth={2.5} /> : <span>{step}</span>}
            </button>
          );
        })}
      </div>

      {/* ── Divider ───────────────────────────────────────────── */}
      <div className={`shrink-0 my-2 ${expanded ? "mx-3 h-px bg-slate-200 dark:bg-slate-700" : "w-8 h-px bg-slate-200 dark:bg-slate-700"}`} />

      {/* ── Tool icons ────────────────────────────────────────── */}
      <div className={`flex flex-col ${expanded ? "w-full px-2 gap-0.5" : "items-center gap-0.5"}`}>
        {TOOLS.map(({ id, icon, label }) => {
          const isActive = activePanel === id;
          if (expanded) {
            return (
              <button
                key={id}
                onClick={() => onPanelToggle(id)}
                aria-label={label}
                aria-pressed={isActive}
                className={[
                  "flex items-center gap-2.5 w-full px-2 py-2 rounded-lg transition-colors",
                  "focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--signal)]",
                  isActive
                    ? "bg-[var(--signal)]/10 text-[var(--signal)]"
                    : "text-slate-400 dark:text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-[var(--ink)]",
                ].join(" ")}
              >
                <span className="shrink-0">{icon}</span>
                <span className="text-xs font-medium truncate">{label}</span>
                {isActive && <span className="ml-auto w-1.5 h-1.5 rounded-full bg-[var(--signal)] shrink-0" />}
              </button>
            );
          }
          return (
            <div key={id} className="relative flex flex-col items-center">
              <button
                className={[
                  "flex items-center justify-center w-9 h-9 rounded-lg transition-colors",
                  "focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--signal)]",
                  isActive
                    ? "bg-[var(--signal)]/10 text-[var(--signal)]"
                    : "text-slate-400 dark:text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-[var(--ink)]",
                ].join(" ")}
                title={label}
                aria-label={label}
                aria-pressed={isActive}
                onClick={() => onPanelToggle(id)}
              >
                {icon}
              </button>
              {isActive && <span className="w-1 h-1 rounded-full bg-[var(--signal)] mt-0.5" />}
            </div>
          );
        })}
      </div>

      {/* ── Spacer ────────────────────────────────────────────── */}
      <div className="flex-1" />

      {/* ── Settings ──────────────────────────────────────────── */}
      <div ref={settingsRef} className={`relative ${expanded ? "w-full px-2" : ""}`}>
        <button
          className={[
            "transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--signal)]",
            expanded
              ? "flex items-center gap-2.5 w-full px-2 py-2 rounded-lg text-xs font-medium"
              : "flex items-center justify-center w-9 h-9 rounded-lg",
            settingsOpen
              ? "bg-[var(--signal)]/10 text-[var(--signal)]"
              : "text-slate-400 dark:text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-[var(--ink)]",
          ].join(" ")}
          title="Settings"
          aria-label="Settings"
          aria-pressed={settingsOpen}
          aria-expanded={settingsOpen}
          aria-haspopup="true"
          onClick={() => setSettingsOpen(v => !v)}
        >
          <Settings size={16} className="shrink-0" />
          {expanded && <span>Settings</span>}
        </button>

        {settingsOpen && (
          <div
            className={[
              "absolute bg-[var(--surface)] dark:bg-slate-800",
              "border border-slate-200 dark:border-slate-700 rounded-xl shadow-[var(--shadow-3)]",
              "z-[var(--z-panel)] animate-fade-in w-52",
              expanded ? "bottom-0 left-full ml-1" : "bottom-0 left-full ml-2",
            ].join(" ")}
            role="menu"
            aria-label="Settings menu"
          >
            <div className="p-1.5 flex flex-col gap-0.5">
              <button className="flex items-center gap-2.5 w-full px-3 py-2 text-sm text-left rounded-lg text-[var(--text-primary)] hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--signal)]" role="menuitem" onClick={() => { setSettingsOpen(false); onImport(); }}>
                <FolderOpen size={15} className="shrink-0 text-slate-500 dark:text-slate-400" /> Import Resume
              </button>
              <div className="flex gap-1 px-1">
                <button className="flex items-center gap-1.5 flex-1 px-2 py-2 text-xs text-left rounded-lg text-[var(--text-primary)] hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--signal)]" role="menuitem" aria-label="Backup — export JSON" onClick={() => { setSettingsOpen(false); onExportJSON(); }}>
                  <FileJson size={13} className="shrink-0 text-slate-500 dark:text-slate-400" /> Backup
                </button>
                <button className="flex items-center gap-1.5 flex-1 px-2 py-2 text-xs text-left rounded-lg text-[var(--text-primary)] hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--signal)]" role="menuitem" aria-label="Restore — import JSON" onClick={() => { setSettingsOpen(false); onImportJSON(); }}>
                  <Upload size={13} className="shrink-0 text-slate-500 dark:text-slate-400" /> Restore
                </button>
              </div>
              <div className="flex gap-1 px-1">
                <button className="flex items-center gap-1.5 flex-1 px-2 py-2 text-xs text-left rounded-lg text-[var(--text-primary)] hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--signal)]" role="menuitem" aria-label="Undo" disabled={!canUndo} onClick={() => { if (!canUndo) return; setSettingsOpen(false); onUndo(); }}>
                  <Undo2 size={13} className="shrink-0 text-slate-500 dark:text-slate-400" /> Undo
                </button>
                <button className="flex items-center gap-1.5 flex-1 px-2 py-2 text-xs text-left rounded-lg text-[var(--text-primary)] hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--signal)]" role="menuitem" aria-label="Redo" disabled={!canRedo} onClick={() => { if (!canRedo) return; setSettingsOpen(false); onRedo(); }}>
                  <Redo2 size={13} className="shrink-0 text-slate-500 dark:text-slate-400" /> Redo
                </button>
              </div>
              <div className="h-px bg-slate-200 dark:bg-slate-700 my-1 mx-2" />
              <button className="flex items-center gap-2.5 w-full px-3 py-2 text-sm text-left rounded-lg text-red-500 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-red-400" role="menuitem" aria-label="Reset resume" onClick={() => { setSettingsOpen(false); if (window.confirm("Reset the resume? This cannot be undone.")) onReset(); }}>
                <RotateCcw size={15} className="shrink-0" /> Reset Resume
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ── Status dots ───────────────────────────────────────── */}
      <div className={`flex mt-2 shrink-0 ${expanded ? "flex-row items-center gap-2 px-4 pb-1" : "flex-col items-center gap-1"}`} aria-label="Status indicators">
        <span className={["w-2 h-2 rounded-full shrink-0", isOnline ? "bg-[var(--success)]" : "bg-[var(--error)]"].join(" ")} title={isOnline ? "Online" : "Offline"} aria-label={isOnline ? "Online" : "Offline"} />
        {expanded && <span className="text-[10px] text-slate-400 truncate">{isOnline ? "Online" : "Offline"}</span>}
        <span className={["rounded-full shrink-0", expanded ? "w-2 h-2" : "w-1.5 h-1.5", isSaving ? "bg-[var(--caution)] animate-pulse" : "bg-[var(--success)]"].join(" ")} title={saveLabel} aria-label={saveLabel} />
        {expanded && <span className="text-[10px] text-slate-400 truncate">{saveLabel}</span>}
      </div>
    </aside>
  );
}
