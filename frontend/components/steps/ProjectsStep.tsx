"use client";
import { useState, useCallback, useEffect, useRef } from "react";
import { useResumeStore } from "@/store/resumeStore";
import {
  DndContext, closestCenter, KeyboardSensor, PointerSensor,
  useSensor, useSensors, DragEndEvent,
} from "@dnd-kit/core";
import {
  arrayMove, SortableContext, sortableKeyboardCoordinates,
  useSortable, verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  Plus, Trash2, PlusCircle, XCircle, X, RotateCcw,
  GripVertical, Wand2, CheckCircle2, Copy, ChevronUp, ChevronDown,
} from "lucide-react";
import { enhanceBullet } from "@/lib/bulletEnhancer";
import type { ProjectEntry } from "@/types/resume";

function TechTags({ values, onChange }: { values: string[]; onChange: (v: string[]) => void }) {
  const [draft, setDraft] = useState("");
  const add = (raw: string) => {
    const tags = raw.split(",").map((t) => t.trim()).filter(Boolean);
    const unique = tags.filter((t) => !values.includes(t));
    if (unique.length) onChange([...values, ...unique]);
    setDraft("");
  };
  const handleKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" || e.key === ",") { e.preventDefault(); add(draft); }
    if (e.key === "Backspace" && !draft && values.length) onChange(values.slice(0, -1));
  };
  return (
    <div className="min-h-[42px] w-full rounded-xl border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-700 px-3 py-2
                    flex flex-wrap gap-1.5 items-center focus-within:ring-2
                    focus-within:ring-indigo-500/30 focus-within:border-indigo-500 dark:focus-within:border-indigo-400 transition-all">
      {values.map((v, i) => (
        <span key={i} className="inline-flex items-center gap-1 bg-slate-100 dark:bg-slate-600 text-slate-600 dark:text-slate-200
                                  text-xs font-medium px-2.5 py-1 rounded-full">
          {v}
          <button onClick={() => onChange(values.filter((_, j) => j !== i))}
            className="hover:text-red-500 transition-colors">
            <X className="w-3 h-3" />
          </button>
        </span>
      ))}
      <input
        className="flex-1 min-w-[100px] text-sm outline-none bg-transparent placeholder:text-slate-400 dark:placeholder:text-slate-500 text-slate-900 dark:text-slate-100 py-0.5"
        placeholder={values.length === 0 ? "Spring Boot, React, PostgreSQL..." : "Add more..."}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={handleKey}
        onBlur={() => draft.trim() && add(draft)}
      />
    </div>
  );
}

function BulletRow({
  bullet, onChange, onRemove, onMoveUp, onMoveDown, canRemove, canUp, canDown,
}: {
  bullet: string;
  onChange: (v: string) => void;
  onRemove: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  canRemove: boolean;
  canUp: boolean;
  canDown: boolean;
}) {
  const [done, setDone] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout>>();

  useEffect(() => {
    return () => { clearTimeout(timerRef.current); };
  }, []);

  const enhance = useCallback(() => {
    if (!bullet.trim()) return;
    const result = enhanceBullet(bullet);
    if (result.enhanced !== bullet || result.changes.length > 0) {
      onChange(result.enhanced);
      setDone(true);
      clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => setDone(false), 4000);
    }
  }, [bullet, onChange]);

  return (
    <div className="flex items-center gap-1.5">
      {/* Up/down */}
      <div className="flex flex-col shrink-0">
        <button onClick={onMoveUp} disabled={!canUp}
          className="text-slate-300 dark:text-slate-600 hover:text-slate-500 dark:hover:text-slate-400 disabled:opacity-20 disabled:cursor-not-allowed transition-colors">
          <ChevronUp className="w-3 h-3" />
        </button>
        <button onClick={onMoveDown} disabled={!canDown}
          className="text-slate-300 dark:text-slate-600 hover:text-slate-500 dark:hover:text-slate-400 disabled:opacity-20 disabled:cursor-not-allowed transition-colors">
          <ChevronDown className="w-3 h-3" />
        </button>
      </div>
      <span className="text-slate-300 dark:text-slate-600 text-base shrink-0">•</span>
      <input
        className="input-base flex-1"
        placeholder="Reduced API calls by 40% via WebSocket real-time updates..."
        value={bullet}
        onChange={(e) => onChange(e.target.value)}
      />
      <button onClick={enhance} disabled={!bullet.trim()} title="Improve bullet"
        className={`p-1.5 rounded-lg transition-all shrink-0 ${
          done ? "bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400" : "text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-900/30"
        } disabled:opacity-40 disabled:cursor-not-allowed`}>
        {done ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Wand2 className="w-3.5 h-3.5" />}
      </button>
      {canRemove && (
        <button onClick={onRemove}
          className="text-slate-300 dark:text-slate-600 hover:text-red-400 dark:hover:text-red-400 transition-colors shrink-0">
          <XCircle className="w-4 h-4" />
        </button>
      )}
    </div>
  );
}

function SortableProjectCard({
  proj, idx,
  isExpanded, onToggle,
  updateProject, removeProject, duplicateProject,
  addProjectBullet, updateProjectBullet, removeProjectBullet, moveProjectBullet,
}: {
  proj: ProjectEntry; idx: number;
  isExpanded: boolean;
  onToggle: () => void;
  updateProject: (id: string, data: Partial<ProjectEntry>) => void;
  removeProject: (id: string) => void;
  duplicateProject: (id: string) => void;
  addProjectBullet: (id: string) => void;
  updateProjectBullet: (id: string, idx: number, value: string) => void;
  removeProjectBullet: (id: string, idx: number) => void;
  moveProjectBullet: (id: string, from: number, to: number) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: proj.id });
  const style = { transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.5 : 1 };

  const techSummary = proj.tech.slice(0, 3).join(" · ");

  return (
    <div ref={setNodeRef} style={style} className="card p-4 space-y-0">
      {/* ── Always-visible header ── */}
      <div className="flex items-center justify-between cursor-pointer" onClick={onToggle}>
        <div className="flex items-center gap-2">
          <button
            {...attributes} {...listeners}
            onClick={(e) => e.stopPropagation()}
            className="text-slate-300 hover:text-slate-500 cursor-grab active:cursor-grabbing p-0.5 touch-none"
            title="Drag to reorder"
          >
            <GripVertical className="w-4 h-4" />
          </button>
          <div>
            <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
              {proj.name || "New Project"}
            </p>
            {techSummary && (
              <p className="text-xs text-slate-400">{techSummary}</p>
            )}
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            onClick={(e) => { e.stopPropagation(); duplicateProject(proj.id); }}
            className="btn-ghost text-xs py-1 px-2 gap-1"
            title="Duplicate project"
          >
            <Copy className="w-3 h-3" /> Duplicate
          </button>
          <button
            onClick={(e) => { e.stopPropagation(); removeProject(proj.id); }}
            className="btn-danger"
          >
            <Trash2 className="w-3.5 h-3.5" /> Remove
          </button>
          {isExpanded
            ? <ChevronUp className="w-4 h-4 text-slate-400" />
            : <ChevronDown className="w-4 h-4 text-slate-400" />
          }
        </div>
      </div>

      {/* ── Collapsible body ── */}
      {isExpanded && (
        <div className="pt-4 border-t border-slate-100 dark:border-slate-700 space-y-4 mt-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="label-base">Project Name</label>
              <input className="input-base" placeholder="Edify E-Learning Platform"
                value={proj.name} onChange={(e) => updateProject(proj.id, { name: e.target.value })} />
            </div>
            <div>
              <label className="label-base">
                Link <span className="text-slate-400 font-normal">(optional)</span>
              </label>
              <input className="input-base" placeholder="github.com/user/project"
                value={proj.link} onChange={(e) => updateProject(proj.id, { link: e.target.value })} />
            </div>
            <div className="sm:col-span-2">
              <label className="label-base">Tech Stack</label>
              <TechTags values={proj.tech} onChange={(v) => updateProject(proj.id, { tech: v })} />
            </div>
            <div className="sm:col-span-2">
              <label className="label-base">
                Short Description <span className="text-slate-400 font-normal">(optional)</span>
              </label>
              <input className="input-base"
                placeholder="Full-stack e-learning platform supporting 5K+ users"
                value={proj.description}
                onChange={(e) => updateProject(proj.id, { description: e.target.value })} />
            </div>
          </div>

          <div>
            <label className="label-base">Key Highlights</label>
            <p className="text-xs text-slate-400 mb-2.5">
              What did you build? What impact did it have? ✨ enhances · ↑↓ reorders.
            </p>
            <div className="space-y-2">
              {proj.bullets.map((bullet, bIdx) => (
                <BulletRow
                  key={bIdx}
                  bullet={bullet}
                  onChange={(v) => updateProjectBullet(proj.id, bIdx, v)}
                  onRemove={() => removeProjectBullet(proj.id, bIdx)}
                  onMoveUp={() => moveProjectBullet(proj.id, bIdx, bIdx - 1)}
                  onMoveDown={() => moveProjectBullet(proj.id, bIdx, bIdx + 1)}
                  canRemove={proj.bullets.length > 1}
                  canUp={bIdx > 0}
                  canDown={bIdx < proj.bullets.length - 1}
                />
              ))}
            </div>
            <button onClick={() => addProjectBullet(proj.id)} className="btn-ghost mt-2 text-xs">
              <PlusCircle className="w-3.5 h-3.5" /> Add bullet
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function ProjectsStep() {
  const {
    resume,
    addProject, updateProject, removeProject, duplicateProject, clearProjects,
    addProjectBullet, updateProjectBullet, removeProjectBullet, moveProjectBullet,
  } = useResumeStore();
  const { projects } = resume;
  const [confirmClear, setConfirmClear] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(
    projects.length > 0 ? projects[0].id : null
  );

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIdx = projects.findIndex((p) => p.id === active.id);
    const newIdx = projects.findIndex((p) => p.id === over.id);
    useResumeStore.setState((s) => ({
      resume: { ...s.resume, projects: arrayMove([...s.resume.projects], oldIdx, newIdx) },
    }));
  };

  const handleAddProject = () => {
    addProject();
    const nextProjects = useResumeStore.getState().resume.projects;
    if (nextProjects.length > 0) {
      setExpandedId(nextProjects[nextProjects.length - 1].id);
    }
  };

  return (
    <div className="animate-fade-in">
      <div className="flex items-start justify-between mb-1">
        <div>
          <h2 className="section-title">Projects</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Drag <GripVertical className="inline w-3 h-3" /> to reorder
          </p>
        </div>
        {projects.length > 0 && (
          confirmClear ? (
            <div className="flex items-center gap-2 text-xs">
              <span className="text-red-500 dark:text-red-400">Clear all?</span>
              <button onClick={() => { clearProjects(); setConfirmClear(false); setExpandedId(null); }}
                className="font-semibold text-red-600 dark:text-red-400 hover:underline">Yes</button>
              <button onClick={() => setConfirmClear(false)}
                className="text-slate-400 dark:text-slate-500 hover:underline">Cancel</button>
            </div>
          ) : (
            <button onClick={() => setConfirmClear(true)} className="btn-ghost text-xs py-1 px-2">
              <RotateCcw className="w-3 h-3" /> Clear section
            </button>
          )
        )}
      </div>
      <p className="text-sm text-slate-500 dark:text-slate-400 mb-6">
        Showcase your best work. Add numbers and outcomes to bullets.
      </p>

      <div className="space-y-5">
        {projects.length === 0 && (
          <div className="opacity-50 pointer-events-none select-none card p-4 space-y-1 mb-4">
            <div className="text-xs font-semibold text-indigo-500 uppercase tracking-wider">Example</div>
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">Resume Builder</p>
            <p className="text-xs text-slate-400">TypeScript · React · Next.js</p>
            <p className="text-xs text-slate-500 mt-1">Built a full-stack resume builder with AI bullet enhancement and LaTeX PDF export</p>
            <p className="text-[10px] text-slate-400 mt-2 italic">Add your first project below ↓</p>
          </div>
        )}

        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
          <SortableContext items={projects.map((p) => p.id)} strategy={verticalListSortingStrategy}>
            {projects.map((proj, idx) => (
              <SortableProjectCard
                key={proj.id} proj={proj} idx={idx}
                isExpanded={expandedId === proj.id}
                onToggle={() => setExpandedId(expandedId === proj.id ? null : proj.id)}
                updateProject={updateProject}
                removeProject={removeProject}
                duplicateProject={duplicateProject}
                addProjectBullet={addProjectBullet}
                updateProjectBullet={updateProjectBullet}
                removeProjectBullet={removeProjectBullet}
                moveProjectBullet={moveProjectBullet}
              />
            ))}
          </SortableContext>
        </DndContext>

        <button onClick={handleAddProject} className="btn-secondary w-full py-3">
          <Plus className="w-4 h-4" /> Add Project
        </button>
      </div>
    </div>
  );
}
