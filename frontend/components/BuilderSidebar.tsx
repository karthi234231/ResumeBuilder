"use client";
import React, { useState, useEffect, useRef } from "react";
import { useResumeStore } from "@/store/resumeStore";
import { TEMPLATES, TemplateId, ResumeData } from "@/types/resume";
import CompletenessScore from "@/components/CompletenessScore";
import ATSScorecard from "@/components/ATSScorecard";
import JDAnalysisPanel from "@/components/JDAnalysisPanel";
import ResumeHealthPanel from "@/components/ResumeHealthPanel";
import PlainTextExportPanel from "@/components/PlainTextExportPanel";
import ShareableResumePanel from "@/components/ShareableResumePanel";
import ScoreBar from "@/components/ScoreBar";
import {
  DndContext,
  closestCenter,
  PointerSensor,
  KeyboardSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  FileText,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  X,
  Check,
  CheckCircle2,
  Circle,
  Palette,
  BarChart3,
  Download,
  Wrench,
  Upload,
  FileJson,
  FolderOpen,
  Undo2,
  Redo2,
  Mail,
  Loader2,
  GripVertical,
  RotateCcw,
} from "lucide-react";

// ── InlineSectionOrder — renders section order DnD inline inside the sidebar ──

const SECTION_LABELS_INLINE: Record<string, string> = {
  summary:        "Summary",
  experience:     "Experience",
  education:      "Education",
  skills:         "Skills",
  projects:       "Projects",
  certifications: "Certifications",
  achievements:   "Achievements",
};

function InlineSortableChip({ id }: { id: string }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id });
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };
  return (
    <div
      ref={setNodeRef}
      style={style}
      className="flex items-center gap-2 bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-lg px-3 py-2 shadow-sm hover:border-indigo-300 dark:hover:border-indigo-500 transition-colors cursor-default select-none"
    >
      <button
        {...attributes}
        {...listeners}
        className="text-slate-300 dark:text-slate-500 hover:text-slate-500 dark:hover:text-slate-300 cursor-grab active:cursor-grabbing touch-none p-0.5"
        aria-label="Drag to reorder"
      >
        <GripVertical className="w-4 h-4" />
      </button>
      <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
        {SECTION_LABELS_INLINE[id] ?? id}
      </span>
    </div>
  );
}

function InlineSectionOrder() {
  const { sectionOrder, setSectionOrder, resetSectionOrder } = useResumeStore();
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );
  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIdx = sectionOrder.indexOf(String(active.id));
    const newIdx = sectionOrder.indexOf(String(over.id));
    if (oldIdx < 0 || newIdx < 0) return;
    setSectionOrder(arrayMove([...sectionOrder], oldIdx, newIdx));
  };
  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
          Section Order
        </span>
        <button
          onClick={resetSectionOrder}
          className="btn-ghost text-[10px] py-1 px-2 gap-1"
          title="Reset to default"
        >
          <RotateCcw className="w-3 h-3" /> Reset
        </button>
      </div>
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
        <SortableContext items={sectionOrder} strategy={verticalListSortingStrategy}>
          <div className="space-y-1.5">
            {sectionOrder.map((id) => (
              <InlineSortableChip key={id} id={id} />
            ))}
          </div>
        </SortableContext>
      </DndContext>
      <p className="text-[10px] text-slate-400 dark:text-slate-500 text-center mt-2">
        Drag to reorder · changes live preview
      </p>
    </div>
  );
}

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
  isOnline: boolean;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  resume: ResumeData;
  userSkills: string[];
  senderName?: string;
  onJumpToStep: (step: number) => void;
}

// ── Step definitions ──────────────────────────────────────────────────────────

const SIDEBAR_STEPS = [
  { id: 1, name: "Personal",       getCount: (_r: ResumeData) => null },
  { id: 2, name: "Summary",        getCount: (_r: ResumeData) => null },
  { id: 3, name: "Experience",     getCount: (r: ResumeData) => r.experience.length || null },
  { id: 4, name: "Education",      getCount: (r: ResumeData) => r.education.length || null },
  { id: 5, name: "Skills",         getCount: (r: ResumeData) => Object.values(r.skills).flat().length || null },
  { id: 6, name: "Projects",       getCount: (r: ResumeData) => r.projects.length || null },
  { id: 7, name: "Certifications", getCount: (r: ResumeData) => r.certifications.length || null },
  { id: 8, name: "Achievements",   getCount: (r: ResumeData) => r.achievements.length || null },
  { id: 9, name: "Custom",         getCount: (r: ResumeData) => (r.customSections ?? []).length || null },
];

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

// ── GroupHeader ───────────────────────────────────────────────────────────────

interface GroupHeaderProps {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  isOpen: boolean;
  onToggle: () => void;
  collapsed: boolean;
}

function GroupHeader({ label, icon: Icon, isOpen, onToggle, collapsed }: GroupHeaderProps) {
  return (
    <button
      onClick={onToggle}
      title={collapsed ? label : undefined}
      className="w-full flex items-center gap-2.5 px-3 py-2.5 text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-colors"
    >
      <Icon className="w-4 h-4 shrink-0" />
      {!collapsed && <span className="flex-1 text-left">{label}</span>}
      {!collapsed && (isOpen ? <ChevronUp className="w-3.5 h-3.5 shrink-0" /> : <ChevronDown className="w-3.5 h-3.5 shrink-0" />)}
    </button>
  );
}

// ── StepList ──────────────────────────────────────────────────────────────────

function StepList({
  currentStep,
  resume,
  onStepClick,
  collapsed,
}: {
  currentStep: number;
  resume: ResumeData;
  onStepClick: (id: number) => void;
  collapsed: boolean;
}) {
  return (
    <div className="space-y-0.5 px-1">
      {SIDEBAR_STEPS.map((step) => {
        const isActive = step.id === currentStep;
        const isCompleted = step.id < currentStep;
        const count = step.getCount(resume);

        if (collapsed) {
          return (
            <button
              key={step.id}
              onClick={() => onStepClick(step.id)}
              title={step.name}
              className={[
                "w-full flex items-center justify-center p-2 rounded-lg transition-colors",
                isActive
                  ? "bg-indigo-50 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-400"
                  : isCompleted
                  ? "text-emerald-600 dark:text-emerald-400 hover:bg-slate-50 dark:hover:bg-slate-700/50"
                  : "text-slate-400 dark:text-slate-500 hover:bg-slate-50 dark:hover:bg-slate-700/50",
              ].join(" ")}
            >
              {isCompleted ? (
                <CheckCircle2 className="w-3.5 h-3.5" />
              ) : isActive ? (
                <span className="w-3.5 h-3.5 rounded-full bg-indigo-600 dark:bg-indigo-400" />
              ) : (
                <Circle className="w-3.5 h-3.5" />
              )}
            </button>
          );
        }

        return (
          <button
            key={step.id}
            onClick={() => onStepClick(step.id)}
            className={[
              "w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium transition-colors",
              isActive
                ? "bg-indigo-50 dark:bg-indigo-900/40 text-indigo-700 dark:text-indigo-300"
                : isCompleted
                ? "text-emerald-700 dark:text-emerald-400 hover:bg-slate-50 dark:hover:bg-slate-700/50"
                : "text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-700/50",
            ].join(" ")}
          >
            {isCompleted ? (
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            ) : isActive ? (
              <span className="w-3.5 h-3.5 rounded-full bg-indigo-600 dark:bg-indigo-400 shrink-0" />
            ) : (
              <Circle className="w-3.5 h-3.5 shrink-0 opacity-40" />
            )}
            <span className="flex-1 text-left">{step.name}</span>
            {count !== null && (
              <span className="text-[10px] tabular-nums bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-400 px-1.5 py-0.5 rounded-full">
                {count}
              </span>
            )}
          </button>
        );
      })}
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
  isOnline,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  resume,
  senderName,
  onJumpToStep,
}: BuilderSidebarProps) {
  const { template, setTemplate, currentStep } = useResumeStore();

  // Desktop-only local state
  const [collapsed, setCollapsed] = useState(false);

  // Accordion state — "sections" always visible; others start closed
  const [openGroups, setOpenGroups] = useState<Set<string>>(new Set(["sections"]));
  const toggleGroup = (id: string) =>
    setOpenGroups((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });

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
      className={`hidden lg:flex flex-col h-full bg-white dark:bg-slate-800 border-r border-slate-200 dark:border-slate-700 shrink-0 overflow-hidden transition-all duration-200 ${
        collapsed ? "w-14" : "w-[280px]"
      }`}
    >
      {/* Header */}
      <div
        className={`flex items-center shrink-0 h-12 border-b border-slate-200 dark:border-slate-700 ${
          collapsed ? "justify-center px-0" : "justify-between px-3"
        }`}
      >
        {!collapsed && (
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-6 h-6 rounded-md bg-indigo-600 flex items-center justify-center shrink-0">
              <FileText className="w-3.5 h-3.5 text-white" />
            </div>
            <span className="font-bold text-slate-900 dark:text-slate-100 text-sm truncate">
              Sections
            </span>
          </div>
        )}
        <button
          onClick={() => setCollapsed((v) => !v)}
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

      {/* Scrollable groups */}
      <div className="flex-1 overflow-y-auto scrollbar-none">

        {/* ── GROUP 1: Sections (always visible) ── */}
        <div className="py-2">
          {!collapsed && (
            <p className="px-3 pb-1 text-[10px] font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
              Sections
            </p>
          )}
          <StepList
            currentStep={currentStep}
            resume={resume}
            onStepClick={(id) => onJumpToStep(id)}
            collapsed={collapsed}
          />
        </div>

        <div className="divider mx-3" />

        {/* ── GROUP 2: Design ── */}
        <GroupHeader
          id="design"
          label="Design"
          icon={Palette}
          isOpen={openGroups.has("design")}
          onToggle={() =>
            collapsed
              ? (() => { setCollapsed(false); toggleGroup("design"); })()
              : toggleGroup("design")
          }
          collapsed={collapsed}
        />
        {openGroups.has("design") && !collapsed && (
          <div className="px-3 pb-3 space-y-3">
            <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider mt-1">
              Template
            </p>
            <TemplateGrid currentTemplate={template} onSelect={setTemplate} />
            <div className="divider" />
            <InlineSectionOrder />
          </div>
        )}

        <div className="divider mx-3" />

        {/* ── GROUP 3: Analysis ── */}
        <GroupHeader
          id="analysis"
          label="Analysis"
          icon={BarChart3}
          isOpen={openGroups.has("analysis")}
          onToggle={() =>
            collapsed
              ? (() => { setCollapsed(false); toggleGroup("analysis"); })()
              : toggleGroup("analysis")
          }
          collapsed={collapsed}
        />
        {openGroups.has("analysis") && !collapsed && (
          <div className="pb-3 space-y-1">
            <ScoreBar />
            <CompletenessScore />
            <div className="px-3"><ATSScorecard /></div>
            <div className="px-3"><JDAnalysisPanel resume={resume} /></div>
            <div className="px-3"><ResumeHealthPanel resume={resume} onJumpToStep={onJumpToStep} /></div>
          </div>
        )}

        <div className="divider mx-3" />

        {/* ── GROUP 4: Export ── */}
        <GroupHeader
          id="export"
          label="Export"
          icon={Download}
          isOpen={openGroups.has("export")}
          onToggle={() =>
            collapsed
              ? (() => { setCollapsed(false); toggleGroup("export"); })()
              : toggleGroup("export")
          }
          collapsed={collapsed}
        />
        {openGroups.has("export") && !collapsed && (
          <div className="px-3 pb-3 space-y-2">
            <button
              onClick={onDownloadPDF}
              disabled={isGenerating || !isOnline}
              className="w-full btn-success justify-start gap-2.5 text-xs py-2 px-3 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isGenerating ? (
                <Loader2 className="w-4 h-4 animate-spin shrink-0" />
              ) : (
                <Download className="w-4 h-4 shrink-0" />
              )}
              {isGenerating ? "Generating PDF…" : "Download PDF"}
            </button>
            <button
              onClick={onDownloadDOCX}
              disabled={isDownloadingDocx || !isOnline}
              className="w-full btn-secondary justify-start gap-2.5 text-xs py-2 px-3 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isDownloadingDocx ? (
                <Loader2 className="w-4 h-4 animate-spin shrink-0" />
              ) : (
                <FileText className="w-4 h-4 shrink-0" />
              )}
              {isDownloadingDocx ? "Exporting…" : "Download DOCX"}
            </button>
            <PlainTextExportPanel resume={resume} />
            <ShareableResumePanel resumeData={resume} senderName={senderName} />
          </div>
        )}

        <div className="divider mx-3" />

        {/* ── GROUP 5: Tools ── */}
        <GroupHeader
          id="tools"
          label="Tools"
          icon={Wrench}
          isOpen={openGroups.has("tools")}
          onToggle={() =>
            collapsed
              ? (() => { setCollapsed(false); toggleGroup("tools"); })()
              : toggleGroup("tools")
          }
          collapsed={collapsed}
        />
        {openGroups.has("tools") && !collapsed && (
          <div className="px-3 pb-3 space-y-1">
            <button
              onClick={onImport}
              className="w-full btn-ghost justify-start gap-2.5 text-xs py-2 px-2.5"
            >
              <Upload className="w-4 h-4 shrink-0" /> Import Resume
            </button>
            <div className="flex gap-1">
              <button
                onClick={onExportJSON}
                className="flex-1 btn-ghost justify-start gap-2 text-xs py-2 px-2.5"
              >
                <FileJson className="w-4 h-4 shrink-0" /> Backup
              </button>
              <button
                onClick={onImportJSON}
                className="flex-1 btn-ghost justify-start gap-2 text-xs py-2 px-2.5"
              >
                <FolderOpen className="w-4 h-4 shrink-0" /> Restore
              </button>
            </div>
            <div className="flex gap-1 pt-1">
              <button
                onClick={onUndo}
                disabled={!canUndo}
                title="Undo (Ctrl+Z)"
                className="flex-1 btn-ghost text-xs py-2 gap-1.5 disabled:opacity-30 disabled:cursor-not-allowed"
              >
                <Undo2 className="w-3.5 h-3.5" /> Undo
              </button>
              <button
                onClick={onRedo}
                disabled={!canRedo}
                title="Redo (Ctrl+Y)"
                className="flex-1 btn-ghost text-xs py-2 gap-1.5 disabled:opacity-30 disabled:cursor-not-allowed"
              >
                <Redo2 className="w-3.5 h-3.5" /> Redo
              </button>
            </div>
            <div className="divider mt-2" />
            <button
              disabled
              title="Cover Letter — coming soon"
              className="w-full btn-ghost justify-start gap-2.5 text-xs py-2 px-2.5 opacity-40 cursor-not-allowed"
            >
              <Mail className="w-4 h-4 shrink-0" /> Cover Letter
              <span className="ml-auto text-[9px] bg-slate-100 dark:bg-slate-700 text-slate-400 px-1.5 py-0.5 rounded-full">
                soon
              </span>
            </button>
          </div>
        )}

      </div>

      {/* Footer: offline badge + save indicator */}
      <div className="border-t border-slate-100 dark:border-slate-700 shrink-0">
        {!isOnline && !collapsed && (
          <div className="px-3 py-1.5 flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-red-500 shrink-0" />
            <span className="text-[10px] text-red-500 font-medium">Offline</span>
          </div>
        )}
        <SaveIndicator collapsed={collapsed} label={saveLabel} />
      </div>
    </aside>
  );

  // ── Mobile drawer ─────────────────────────────────────────────────────────

  const [mobileOpenGroups, setMobileOpenGroups] = useState<Set<string>>(
    new Set(["sections"])
  );
  const toggleMobileGroup = (id: string) =>
    setMobileOpenGroups((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });

  const mobileDrawer = isOpen ? (
    <div className="lg:hidden fixed inset-0 z-50 flex">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/40 backdrop-blur-sm"
        onClick={onClose}
        onKeyDown={(e) => { if (e.key === "Escape") onClose(); }}
        role="presentation"
      />

      {/* Drawer panel */}
      <div className="relative flex flex-col w-72 max-w-[85vw] h-full bg-white dark:bg-slate-800 shadow-xl animate-fade-in">
        {/* Header */}
        <div className="flex items-center justify-between h-12 px-3 border-b border-slate-200 dark:border-slate-700 shrink-0">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-md bg-indigo-600 flex items-center justify-center shrink-0">
              <FileText className="w-3.5 h-3.5 text-white" />
            </div>
            <span className="font-bold text-slate-900 dark:text-slate-100 text-sm">
              ResumeForge
            </span>
          </div>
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
        <div className="flex-1 overflow-y-auto scrollbar-none">

          {/* Sections */}
          <div className="py-2">
            <p className="px-3 pb-1 text-[10px] font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
              Sections
            </p>
            <StepList
              currentStep={currentStep}
              resume={resume}
              onStepClick={(id) => { onJumpToStep(id); onClose(); }}
              collapsed={false}
            />
          </div>

          <div className="divider mx-3" />

          {/* Design */}
          <GroupHeader
            id="design"
            label="Design"
            icon={Palette}
            isOpen={mobileOpenGroups.has("design")}
            onToggle={() => toggleMobileGroup("design")}
            collapsed={false}
          />
          {mobileOpenGroups.has("design") && (
            <div className="px-3 pb-3 space-y-3">
              <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider mt-1">
                Template
              </p>
              <TemplateGrid currentTemplate={template} onSelect={setTemplate} />
              <div className="divider" />
              <InlineSectionOrder />
            </div>
          )}

          <div className="divider mx-3" />

          {/* Analysis */}
          <GroupHeader
            id="analysis"
            label="Analysis"
            icon={BarChart3}
            isOpen={mobileOpenGroups.has("analysis")}
            onToggle={() => toggleMobileGroup("analysis")}
            collapsed={false}
          />
          {mobileOpenGroups.has("analysis") && (
            <div className="pb-3 space-y-1">
              <ScoreBar />
              <CompletenessScore />
              <div className="px-3"><ATSScorecard /></div>
              <div className="px-3"><JDAnalysisPanel resume={resume} /></div>
              <div className="px-3"><ResumeHealthPanel resume={resume} onJumpToStep={onJumpToStep} /></div>
            </div>
          )}

          <div className="divider mx-3" />

          {/* Export */}
          <GroupHeader
            id="export"
            label="Export"
            icon={Download}
            isOpen={mobileOpenGroups.has("export")}
            onToggle={() => toggleMobileGroup("export")}
            collapsed={false}
          />
          {mobileOpenGroups.has("export") && (
            <div className="px-3 pb-3 space-y-2">
              <button
                onClick={() => { onDownloadPDF(); onClose(); }}
                disabled={isGenerating || !isOnline}
                className="w-full btn-success justify-start gap-2.5 text-xs py-2 px-3 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isGenerating ? (
                  <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                ) : (
                  <Download className="w-4 h-4 shrink-0" />
                )}
                {isGenerating ? "Generating PDF…" : "Download PDF"}
              </button>
              <button
                onClick={() => { onDownloadDOCX(); onClose(); }}
                disabled={isDownloadingDocx || !isOnline}
                className="w-full btn-secondary justify-start gap-2.5 text-xs py-2 px-3 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isDownloadingDocx ? (
                  <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                ) : (
                  <FileText className="w-4 h-4 shrink-0" />
                )}
                {isDownloadingDocx ? "Exporting…" : "Download DOCX"}
              </button>
              <PlainTextExportPanel resume={resume} />
              <ShareableResumePanel resumeData={resume} senderName={senderName} />
            </div>
          )}

          <div className="divider mx-3" />

          {/* Tools */}
          <GroupHeader
            id="tools"
            label="Tools"
            icon={Wrench}
            isOpen={mobileOpenGroups.has("tools")}
            onToggle={() => toggleMobileGroup("tools")}
            collapsed={false}
          />
          {mobileOpenGroups.has("tools") && (
            <div className="px-3 pb-3 space-y-1">
              <button
                onClick={() => { onImport(); onClose(); }}
                className="w-full btn-ghost justify-start gap-2.5 text-xs py-2 px-2.5"
              >
                <Upload className="w-4 h-4 shrink-0" /> Import Resume
              </button>
              <div className="flex gap-1">
                <button
                  onClick={() => { onExportJSON(); onClose(); }}
                  className="flex-1 btn-ghost justify-start gap-2 text-xs py-2 px-2.5"
                >
                  <FileJson className="w-4 h-4 shrink-0" /> Backup
                </button>
                <button
                  onClick={() => { onImportJSON(); onClose(); }}
                  className="flex-1 btn-ghost justify-start gap-2 text-xs py-2 px-2.5"
                >
                  <FolderOpen className="w-4 h-4 shrink-0" /> Restore
                </button>
              </div>
              <div className="flex gap-1 pt-1">
                <button
                  onClick={onUndo}
                  disabled={!canUndo}
                  title="Undo (Ctrl+Z)"
                  className="flex-1 btn-ghost text-xs py-2 gap-1.5 disabled:opacity-30 disabled:cursor-not-allowed"
                >
                  <Undo2 className="w-3.5 h-3.5" /> Undo
                </button>
                <button
                  onClick={onRedo}
                  disabled={!canRedo}
                  title="Redo (Ctrl+Y)"
                  className="flex-1 btn-ghost text-xs py-2 gap-1.5 disabled:opacity-30 disabled:cursor-not-allowed"
                >
                  <Redo2 className="w-3.5 h-3.5" /> Redo
                </button>
              </div>
              <div className="divider mt-2" />
              <button
                disabled
                title="Cover Letter — coming soon"
                className="w-full btn-ghost justify-start gap-2.5 text-xs py-2 px-2.5 opacity-40 cursor-not-allowed"
              >
                <Mail className="w-4 h-4 shrink-0" /> Cover Letter
                <span className="ml-auto text-[9px] bg-slate-100 dark:bg-slate-700 text-slate-400 px-1.5 py-0.5 rounded-full">
                  soon
                </span>
              </button>
            </div>
          )}

        </div>

        {/* Footer */}
        <div className="border-t border-slate-100 dark:border-slate-700 shrink-0">
          {!isOnline && (
            <div className="px-3 py-1.5 flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-red-500 shrink-0" />
              <span className="text-[10px] text-red-500 font-medium">Offline</span>
            </div>
          )}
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
