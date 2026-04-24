"use client";
import React, { useState, useEffect, useRef } from "react";
import { useResumeStore } from "@/store/resumeStore";
import { TEMPLATES, TemplateId, ResumeData } from "@/types/resume";
import ThemeToggle from "@/components/ThemeToggle";
import {
  FileText,
  Upload,
  Download,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  Circle,
  Layers,
  ChevronDown,
  ChevronUp,
  X,
  Check,
  Loader2,
  FileJson,
  FolderOpen,
} from "lucide-react";

// ── Props ─────────────────────────────────────────────────────────────────────

interface BuilderSidebarProps {
  isOpen: boolean;
  onClose: () => void;
  onImport: () => void;
  onDownloadPDF: () => void;
  onDownloadDOCX: () => void;
  onExportJSON: () => void;
  onImportJSON: () => void;
  isGenerating: boolean;
  isDownloadingDocx: boolean;
}

// ── Step definitions ──────────────────────────────────────────────────────────

interface StepDef {
  id: number;
  name: string;
  getCount: (r: ResumeData) => number | null;
}

const SIDEBAR_STEPS: StepDef[] = [
  { id: 1, name: "Personal",       getCount: ()  => null },
  { id: 2, name: "Summary",        getCount: ()  => null },
  { id: 3, name: "Experience",     getCount: (r) => r.experience.length || null },
  { id: 4, name: "Education",      getCount: (r) => r.education.length || null },
  { id: 5, name: "Skills",         getCount: (r) => Object.values(r.skills).flat().length || null },
  { id: 6, name: "Projects",       getCount: (r) => r.projects.length || null },
  { id: 7, name: "Certifications", getCount: (r) => r.certifications.length || null },
  { id: 8, name: "Achievements",   getCount: (r) => r.achievements.length || null },
  { id: 9, name: "Custom",         getCount: (r) => (r.customSections ?? []).length || null },
];

// ── Step status helper ────────────────────────────────────────────────────────

type StepStatus = "completed" | "active" | "pending";

function getStatus(stepId: number, currentStep: number): StepStatus {
  if (stepId < currentStep) return "completed";
  if (stepId === currentStep) return "active";
  return "pending";
}

// ── StepIcon ──────────────────────────────────────────────────────────────────

function StepIcon({ status }: { status: StepStatus }) {
  if (status === "completed") {
    return <CheckCircle2 className="w-4 h-4 text-emerald-500 dark:text-emerald-400 shrink-0" />;
  }
  if (status === "active") {
    return (
      <span className="w-4 h-4 shrink-0 flex items-center justify-center">
        <span className="w-2.5 h-2.5 rounded-full bg-indigo-600 dark:bg-indigo-400 shadow-sm shadow-indigo-600/30" />
      </span>
    );
  }
  return <Circle className="w-4 h-4 text-slate-300 dark:text-slate-600 shrink-0" />;
}

// ── CountBadge ────────────────────────────────────────────────────────────────

function CountBadge({ count }: { count: number }) {
  return (
    <span className="ml-auto text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
      {count}
    </span>
  );
}

// ── TemplateGrid ──────────────────────────────────────────────────────────────

function TemplateGrid({
  currentTemplate,
  onSelect,
}: {
  currentTemplate: TemplateId;
  onSelect: (id: TemplateId) => void;
}) {
  return (
    <div className="grid grid-cols-2 gap-1.5 mt-2">
      {TEMPLATES.map((t) => {
        const isSelected = currentTemplate === t.id;
        return (
          <button
            key={t.id}
            onClick={() => onSelect(t.id)}
            title={t.name}
            className={[
              "flex items-center gap-1.5 px-2 py-1.5 rounded-lg text-left text-xs font-medium transition-all duration-150",
              isSelected
                ? "bg-indigo-50 dark:bg-indigo-900/40 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-700"
                : "text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800 border border-transparent",
            ].join(" ")}
          >
            <span
              className="w-2 h-2 rounded-full shrink-0"
              style={{ backgroundColor: t.accent }}
            />
            <span className="truncate flex-1">{t.name}</span>
            {isSelected && (
              <Check className="w-3 h-3 shrink-0 text-indigo-600 dark:text-indigo-400" />
            )}
          </button>
        );
      })}
    </div>
  );
}

// ── SaveIndicator ─────────────────────────────────────────────────────────────

function SaveIndicator({ collapsed, label }: { collapsed: boolean; label: string }) {
  const isSaving = label === "Saving…";
  return (
    <div
      title={collapsed ? label : undefined}
      className={`flex items-center gap-1.5 px-2.5 py-1.5 text-[10px] font-medium ${
        isSaving ? "text-amber-500" : "text-emerald-600 dark:text-emerald-400"
      }`}
    >
      {isSaving ? (
        <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse shrink-0" />
      ) : (
        <CheckCircle2 className="w-3 h-3 shrink-0" />
      )}
      {!collapsed && <span>{label}</span>}
    </div>
  );
}

// ── StepNavList (module-level to prevent remount on every BuilderSidebar render) ──

interface StepNavListProps {
  currentStep: number;
  resume: ResumeData;
  setStep: (id: number) => void;
  collapsed: boolean;
  onStepClick?: () => void;
}

function StepNavList({ currentStep, resume, setStep, collapsed, onStepClick }: StepNavListProps) {
  return (
    <ul className="space-y-0.5">
      {SIDEBAR_STEPS.map((step) => {
        const status = getStatus(step.id, currentStep);
        const count = step.getCount(resume);
        const isActive = status === "active";

        return (
          <li key={step.id}>
            <button
              onClick={() => {
                setStep(step.id);
                onStepClick?.();
              }}
              title={collapsed ? step.name : undefined}
              className={[
                "w-full flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm transition-all duration-150",
                isActive
                  ? "bg-indigo-50 dark:bg-indigo-900/40 text-indigo-700 dark:text-indigo-300 font-semibold"
                  : "text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800",
              ].join(" ")}
              aria-current={isActive ? "step" : undefined}
            >
              <StepIcon status={status} />
              {!collapsed && (
                <>
                  <span className="flex-1 text-left truncate">{step.name}</span>
                  {count !== null && <CountBadge count={count} />}
                </>
              )}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

// ── TemplateSection (module-level to prevent remount on every BuilderSidebar render) ──

interface TemplateSectionProps {
  template: TemplateId;
  setTemplate: (id: TemplateId) => void;
  collapsed: boolean;
  showTemplates: boolean;
  setShowTemplates: React.Dispatch<React.SetStateAction<boolean>>;
}

function TemplateSection({ template, setTemplate, collapsed, showTemplates, setShowTemplates }: TemplateSectionProps) {
  return (
    <div>
      <button
        onClick={() => setShowTemplates((v) => !v)}
        title={collapsed ? "Templates" : undefined}
        className={[
          "w-full flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium transition-all duration-150",
          "text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800",
        ].join(" ")}
      >
        <Layers className="w-4 h-4 shrink-0" />
        {!collapsed && (
          <>
            <span className="flex-1 text-left">Templates</span>
            {showTemplates ? (
              <ChevronUp className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5 shrink-0" />
            )}
          </>
        )}
      </button>

      {showTemplates && !collapsed && (
        <TemplateGrid
          currentTemplate={template}
          onSelect={(id) => setTemplate(id)}
        />
      )}
    </div>
  );
}

// ── QuickActions (module-level to prevent remount on every BuilderSidebar render) ──

interface QuickActionsProps {
  collapsed: boolean;
  onImport: () => void;
  onDownloadPDF: () => void;
  onDownloadDOCX: () => void;
  onExportJSON: () => void;
  onImportJSON: () => void;
  isGenerating: boolean;
  isDownloadingDocx: boolean;
}

function QuickActions({
  collapsed,
  onImport,
  onDownloadPDF,
  onDownloadDOCX,
  onExportJSON,
  onImportJSON,
  isGenerating,
  isDownloadingDocx,
}: QuickActionsProps) {
  return (
    <div className="space-y-1">
      {/* Import */}
      <button
        onClick={onImport}
        title={collapsed ? "Import Resume" : undefined}
        className="w-full btn-ghost justify-start gap-2.5 text-xs py-2 px-2.5"
      >
        <Upload className="w-4 h-4 shrink-0" />
        {!collapsed && <span>Import Resume</span>}
      </button>

      {/* Download PDF */}
      <button
        onClick={onDownloadPDF}
        disabled={isGenerating}
        title={collapsed ? "Download PDF" : undefined}
        className="w-full btn-success justify-start gap-2.5 text-xs py-2 px-2.5 disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {isGenerating ? (
          <Loader2 className="w-4 h-4 shrink-0 animate-spin" />
        ) : (
          <Download className="w-4 h-4 shrink-0" />
        )}
        {!collapsed && (
          <span>{isGenerating ? "Generating…" : "Download PDF"}</span>
        )}
      </button>

      {/* Download DOCX */}
      <button
        onClick={onDownloadDOCX}
        disabled={isDownloadingDocx}
        title={collapsed ? "Download DOCX" : undefined}
        className="w-full btn-secondary justify-start gap-2.5 text-xs py-2 px-2.5 disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {isDownloadingDocx ? (
          <Loader2 className="w-4 h-4 shrink-0 animate-spin" />
        ) : (
          <FileText className="w-4 h-4 shrink-0" />
        )}
        {!collapsed && (
          <span>{isDownloadingDocx ? "Exporting…" : "Download DOCX"}</span>
        )}
      </button>

      {/* Backup / Restore / Theme row */}
      <div className={collapsed ? "flex flex-col items-center gap-1 pt-1" : "flex items-center gap-1 pt-1"}>
        <button
          onClick={onExportJSON}
          title="Backup JSON"
          className="btn-ghost gap-1.5 text-xs py-1.5 px-2 flex-1"
        >
          <FileJson className="w-4 h-4 shrink-0" />
          {!collapsed && <span>Backup</span>}
        </button>
        <button
          onClick={onImportJSON}
          title="Restore JSON"
          className="btn-ghost gap-1.5 text-xs py-1.5 px-2 flex-1"
        >
          <FolderOpen className="w-4 h-4 shrink-0" />
          {!collapsed && <span>Restore</span>}
        </button>
        <ThemeToggle />
      </div>
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────

export default function BuilderSidebar({
  isOpen,
  onClose,
  onImport,
  onDownloadPDF,
  onDownloadDOCX,
  onExportJSON,
  onImportJSON,
  isGenerating,
  isDownloadingDocx,
}: BuilderSidebarProps) {
  const { currentStep, setStep, resume, template, setTemplate } = useResumeStore();

  // Desktop-only local state
  const [collapsed, setCollapsed] = useState(false);
  const [showTemplates, setShowTemplates] = useState(false);

  // A11Y-04: Ref for mobile drawer close button — focus it when drawer opens
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (isOpen && closeButtonRef.current) {
      closeButtonRef.current.focus();
    }
  }, [isOpen]);

  // Auto-save indicator
  const [saveLabel, setSaveLabel] = useState("Saved");

  useEffect(() => {
    setSaveLabel("Saving…");
    const t = setTimeout(() => {
      setSaveLabel("Saved");
    }, 800);
    return () => clearTimeout(t);
  }, [resume]);

  // ── Desktop sidebar ───────────────────────────────────────────────────────

  const desktopSidebar = (
    <aside
      className={[
        "hidden lg:flex flex-col h-full bg-white dark:bg-slate-800 border-r border-slate-200 dark:border-slate-700 shrink-0 overflow-hidden transition-all duration-200",
        collapsed ? "w-14" : "w-60",
      ].join(" ")}
    >
      {/* Header */}
      <div
        className={[
          "flex items-center shrink-0 h-14 border-b border-slate-200 dark:border-slate-700",
          collapsed ? "justify-center px-0" : "justify-between px-3",
        ].join(" ")}
      >
        {!collapsed && (
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-6 h-6 rounded-md bg-indigo-600 flex items-center justify-center shrink-0">
              <FileText className="w-3.5 h-3.5 text-white" />
            </div>
            <span className="font-bold text-slate-900 dark:text-slate-100 text-sm truncate">
              ResumeForge
            </span>
          </div>
        )}
        <button
          onClick={() => setCollapsed((v) => !v)}
          title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          className="btn-ghost p-1.5 shrink-0"
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {collapsed ? (
            <ChevronRight className="w-4 h-4" />
          ) : (
            <ChevronLeft className="w-4 h-4" />
          )}
        </button>
      </div>

      {/* Step navigation */}
      {/* A11Y-05: Wrap step navigation in nav landmark for screen readers */}
      <nav aria-label="Resume sections" className="flex-1 overflow-y-auto scrollbar-none py-3 px-2">
        <StepNavList
          currentStep={currentStep}
          resume={resume}
          setStep={setStep}
          collapsed={collapsed}
        />
      </nav>

      {/* Divider */}
      <div className="divider mx-2" />

      {/* Template section */}
      <div className="px-2 py-2 shrink-0">
        <TemplateSection
          template={template}
          setTemplate={setTemplate}
          collapsed={collapsed}
          showTemplates={showTemplates}
          setShowTemplates={setShowTemplates}
        />
      </div>

      {/* Divider */}
      <div className="divider mx-2" />

      {/* Quick actions */}
      <div className="px-2 py-3 shrink-0">
        <QuickActions
          collapsed={collapsed}
          onImport={onImport}
          onDownloadPDF={onDownloadPDF}
          onDownloadDOCX={onDownloadDOCX}
          onExportJSON={onExportJSON}
          onImportJSON={onImportJSON}
          isGenerating={isGenerating}
          isDownloadingDocx={isDownloadingDocx}
        />
      </div>

      {/* Auto-save indicator */}
      <div className="border-t border-slate-100 dark:border-slate-700 mt-auto shrink-0">
        <SaveIndicator collapsed={collapsed} label={saveLabel} />
      </div>
    </aside>
  );

  // ── Mobile drawer ─────────────────────────────────────────────────────────

  const mobileDrawer = isOpen ? (
    <div className="lg:hidden fixed inset-0 z-50 flex">
      {/* Backdrop */}
      {/* A11Y-04: Close on Escape key press */}
      <div
        className="absolute inset-0 bg-black/40 backdrop-blur-sm"
        onClick={onClose}
        onKeyDown={(e) => { if (e.key === "Escape") onClose(); }}
        role="presentation"
      />

      {/* Drawer panel */}
      <div className="relative flex flex-col w-72 max-w-[85vw] h-full bg-white dark:bg-slate-800 shadow-xl animate-fade-in">
        {/* Header */}
        <div className="flex items-center justify-between h-14 px-4 border-b border-slate-200 dark:border-slate-700 shrink-0">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-md bg-indigo-600 flex items-center justify-center shrink-0">
              <FileText className="w-3.5 h-3.5 text-white" />
            </div>
            <span className="font-bold text-slate-900 dark:text-slate-100 text-sm">
              ResumeForge
            </span>
          </div>
          {/* A11Y-04: ref attached so focus moves here when drawer opens */}
          <button
            ref={closeButtonRef}
            onClick={onClose}
            className="btn-ghost p-1.5"
            aria-label="Close menu"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto scrollbar-none py-3 px-3 space-y-4">
          {/* Steps */}
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-2 px-2">
              Steps
            </p>
            {/* Mobile always expanded — onStepClick closes drawer */}
            <ul className="space-y-0.5">
              {SIDEBAR_STEPS.map((step) => {
                const status = getStatus(step.id, currentStep);
                const count = step.getCount(resume);
                const isActive = status === "active";

                return (
                  <li key={step.id}>
                    <button
                      onClick={() => {
                        setStep(step.id);
                        onClose();
                      }}
                      className={[
                        "w-full flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm transition-all duration-150",
                        isActive
                          ? "bg-indigo-50 dark:bg-indigo-900/40 text-indigo-700 dark:text-indigo-300 font-semibold"
                          : "text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800",
                      ].join(" ")}
                      aria-current={isActive ? "step" : undefined}
                    >
                      <StepIcon status={status} />
                      <span className="flex-1 text-left truncate">{step.name}</span>
                      {count !== null && <CountBadge count={count} />}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>

          {/* Template section */}
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-2 px-2">
              Templates
            </p>
            <button
              onClick={() => setShowTemplates((v) => !v)}
              className="w-full flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800 transition-all duration-150"
            >
              <Layers className="w-4 h-4 shrink-0" />
              <span className="flex-1 text-left">
                {TEMPLATES.find((t) => t.id === template)?.name ?? "Select template"}
              </span>
              {showTemplates ? (
                <ChevronUp className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5 shrink-0" />
              )}
            </button>

            {showTemplates && (
              <TemplateGrid
                currentTemplate={template}
                onSelect={(id) => setTemplate(id)}
              />
            )}
          </div>

          {/* Quick actions */}
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-2 px-2">
              Actions
            </p>
            <div className="space-y-1">
              <button
                onClick={() => { onImport(); onClose(); }}
                className="w-full btn-ghost justify-start gap-2.5 text-xs py-2 px-2.5"
              >
                <Upload className="w-4 h-4 shrink-0" />
                <span>Import Resume</span>
              </button>

              <button
                onClick={() => { onDownloadPDF(); onClose(); }}
                disabled={isGenerating}
                className="w-full btn-success justify-start gap-2.5 text-xs py-2 px-2.5 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isGenerating ? (
                  <Loader2 className="w-4 h-4 shrink-0 animate-spin" />
                ) : (
                  <Download className="w-4 h-4 shrink-0" />
                )}
                <span>{isGenerating ? "Generating…" : "Download PDF"}</span>
              </button>

              <button
                onClick={() => { onDownloadDOCX(); onClose(); }}
                disabled={isDownloadingDocx}
                className="w-full btn-secondary justify-start gap-2.5 text-xs py-2 px-2.5 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isDownloadingDocx ? (
                  <Loader2 className="w-4 h-4 shrink-0 animate-spin" />
                ) : (
                  <FileText className="w-4 h-4 shrink-0" />
                )}
                <span>{isDownloadingDocx ? "Exporting…" : "Download DOCX"}</span>
              </button>

              <div className="flex items-center gap-1 pt-1">
                <button
                  onClick={() => { onExportJSON(); onClose(); }}
                  title="Backup JSON"
                  className="btn-ghost gap-1.5 text-xs py-1.5 px-2 flex-1"
                >
                  <FileJson className="w-4 h-4 shrink-0" />
                  <span>Backup</span>
                </button>
                <button
                  onClick={() => { onImportJSON(); onClose(); }}
                  title="Restore JSON"
                  className="btn-ghost gap-1.5 text-xs py-1.5 px-2 flex-1"
                >
                  <FolderOpen className="w-4 h-4 shrink-0" />
                  <span>Restore</span>
                </button>
                <ThemeToggle />
              </div>
            </div>
          </div>
        </div>

        {/* Auto-save indicator */}
        <div className="border-t border-slate-100 dark:border-slate-700 shrink-0">
          <SaveIndicator collapsed={false} label={saveLabel} />
        </div>
      </div>
    </div>
  ) : null;

  return (
    <>
      {desktopSidebar}
      {mobileDrawer}
    </>
  );
}
