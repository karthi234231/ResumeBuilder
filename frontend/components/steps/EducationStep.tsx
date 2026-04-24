"use client";
import { useState } from "react";
import { useResumeStore } from "@/store/resumeStore";
import { Plus, Trash2, RotateCcw, Copy, GripVertical, ChevronUp, ChevronDown } from "lucide-react";
import {
  DndContext, closestCenter, KeyboardSensor, PointerSensor,
  useSensor, useSensors, DragEndEvent,
} from "@dnd-kit/core";
import {
  arrayMove, SortableContext, sortableKeyboardCoordinates,
  useSortable, verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import type { EducationEntry } from "@/types/resume";
// IMP-04: Import the smart DateInput so education dates get the same normalization as experience
import { DateInput } from "@/components/steps/ExperienceStep";

function SortableEduCard({
  edu, idx,
  isExpanded, onToggle,
  updateEducation, removeEducation, duplicateEducation,
}: {
  edu: EducationEntry; idx: number;
  isExpanded: boolean;
  onToggle: () => void;
  updateEducation: (id: string, data: Partial<EducationEntry>) => void;
  removeEducation: (id: string) => void;
  duplicateEducation: (id: string) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: edu.id });
  const style = { transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.5 : 1 };

  const headerTitle = edu.degree || "New Degree";
  const headerSub = [
    edu.institution ? `@ ${edu.institution}` : "",
    (edu.startDate || edu.endDate) ? `${edu.startDate}${edu.startDate && edu.endDate ? "–" : ""}${edu.endDate}` : "",
  ].filter(Boolean).join(" · ");

  return (
    <div ref={setNodeRef} style={style} className="card p-4 space-y-0">
      {/* ── Always-visible header ── */}
      <div className="flex items-center justify-between cursor-pointer" onClick={onToggle}>
        <div className="flex items-center gap-2">
          <button
            {...attributes} {...listeners}
            onClick={(e) => e.stopPropagation()}
            className="text-slate-300 dark:text-slate-600 hover:text-slate-500 dark:hover:text-slate-400 cursor-grab active:cursor-grabbing p-0.5 touch-none"
            title="Drag to reorder"
          >
            <GripVertical className="w-4 h-4" />
          </button>
          <div>
            <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">{headerTitle}</p>
            {headerSub && <p className="text-xs text-slate-400">{headerSub}</p>}
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            onClick={(e) => { e.stopPropagation(); duplicateEducation(edu.id); }}
            className="btn-ghost text-xs py-1 px-2 gap-1"
            title="Duplicate entry"
          >
            <Copy className="w-3 h-3" /> Duplicate
          </button>
          <button
            onClick={(e) => { e.stopPropagation(); removeEducation(edu.id); }}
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
            <div className="sm:col-span-2">
              {/* A11Y-09: Explicit htmlFor/id association for screen readers */}
              <label htmlFor={`edu-${edu.id}-degree`} className="label-base">Degree / Qualification</label>
              <input id={`edu-${edu.id}-degree`} className="input-base"
                placeholder="B.Tech in Computer Science and Engineering"
                value={edu.degree}
                onChange={(e) => updateEducation(edu.id, { degree: e.target.value })} />
            </div>
            <div>
              <label htmlFor={`edu-${edu.id}-school`} className="label-base">Institution</label>
              <input id={`edu-${edu.id}-school`} className="input-base" placeholder="Vishnu Institute of Technology"
                value={edu.institution}
                onChange={(e) => updateEducation(edu.id, { institution: e.target.value })} />
            </div>
            <div>
              <label htmlFor={`edu-${edu.id}-location`} className="label-base">
                Location <span className="text-slate-400 dark:text-slate-500 font-normal">(optional)</span>
              </label>
              <input id={`edu-${edu.id}-location`} className="input-base" placeholder="Bhimavaram, India"
                value={edu.location}
                onChange={(e) => updateEducation(edu.id, { location: e.target.value })} />
            </div>
            <div>
              {/* IMP-04: Use DateInput for smart date normalization (same as ExperienceStep) */}
              <label htmlFor={`edu-${edu.id}-start`} className="label-base">Start Year</label>
              <DateInput value={edu.startDate} placeholder="2021"
                onChange={(v) => updateEducation(edu.id, { startDate: v })} />
            </div>
            <div>
              <label htmlFor={`edu-${edu.id}-end`} className="label-base">End Year (or Expected)</label>
              <DateInput value={edu.endDate} placeholder="2025"
                onChange={(v) => updateEducation(edu.id, { endDate: v })} />
            </div>
            <div>
              <label htmlFor={`edu-${edu.id}-gpa`} className="label-base">
                GPA / Percentage <span className="text-slate-400 dark:text-slate-500 font-normal">(optional)</span>
              </label>
              <input id={`edu-${edu.id}-gpa`} className="input-base" placeholder="9.1 / 10"
                value={edu.gpa}
                onChange={(e) => updateEducation(edu.id, { gpa: e.target.value })} />
            </div>
            <div>
              <label htmlFor={`edu-${edu.id}-honors`} className="label-base">
                Honors / Specialization <span className="text-slate-400 dark:text-slate-500 font-normal">(optional)</span>
              </label>
              <input id={`edu-${edu.id}-honors`} className="input-base" placeholder="Honors in Artificial Intelligence"
                value={edu.honors}
                onChange={(e) => updateEducation(edu.id, { honors: e.target.value })} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function EducationStep() {
  const {
    resume,
    addEducation, updateEducation, removeEducation, duplicateEducation, clearEducation,
  } = useResumeStore();
  const { education } = resume;
  const [confirmClear, setConfirmClear] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(
    education.length > 0 ? education[0].id : null
  );

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIdx = education.findIndex((e) => e.id === active.id);
    const newIdx = education.findIndex((e) => e.id === over.id);
    useResumeStore.setState((s) => ({
      resume: { ...s.resume, education: arrayMove([...s.resume.education], oldIdx, newIdx) },
    }));
  };

  const handleAddEducation = () => {
    addEducation();
    const nextEdu = useResumeStore.getState().resume.education;
    if (nextEdu.length > 0) {
      setExpandedId(nextEdu[nextEdu.length - 1].id);
    }
  };

  return (
    <div className="animate-fade-in">
      <div className="flex items-start justify-between mb-1">
        <div>
          <h2 className="section-title">Education</h2>
          <p className="text-xs text-slate-400 dark:text-slate-500 mt-0.5">
            Drag <GripVertical className="inline w-3 h-3" /> to reorder · Most recent first
          </p>
        </div>
        {education.length > 0 && (
          confirmClear ? (
            <div className="flex items-center gap-2 text-xs">
              <span className="text-red-500 dark:text-red-400">Clear all?</span>
              <button onClick={() => { clearEducation(); setConfirmClear(false); setExpandedId(null); }}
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
      <p className="text-sm text-slate-500 dark:text-slate-400 mb-6">Most recent degree first.</p>

      <div className="space-y-5">
        {education.length === 0 && (
          <div className="opacity-50 pointer-events-none select-none card p-4 space-y-1 mb-4">
            <div className="text-xs font-semibold text-indigo-500 uppercase tracking-wider">Example</div>
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">B.Tech Computer Science @ VIT</p>
            <p className="text-xs text-slate-400">2019–2023 · GPA: 9.1/10</p>
            <p className="text-[10px] text-slate-400 mt-2 italic">Add your first degree below ↓</p>
          </div>
        )}

        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
          <SortableContext items={education.map((e) => e.id)} strategy={verticalListSortingStrategy}>
            {education.map((edu, idx) => (
              <SortableEduCard
                key={edu.id} edu={edu} idx={idx}
                isExpanded={expandedId === edu.id}
                onToggle={() => setExpandedId(expandedId === edu.id ? null : edu.id)}
                updateEducation={updateEducation}
                removeEducation={removeEducation}
                duplicateEducation={duplicateEducation}
              />
            ))}
          </SortableContext>
        </DndContext>

        <button onClick={handleAddEducation} className="btn-secondary w-full py-3">
          <Plus className="w-4 h-4" /> Add Education
        </button>
      </div>
    </div>
  );
}
