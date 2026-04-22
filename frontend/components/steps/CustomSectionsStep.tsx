"use client";
import { useState, useCallback } from "react";
import { Plus, Trash2, Copy, GripVertical, ChevronDown, ChevronUp } from "lucide-react";
import { useResumeStore } from "@/store/resumeStore";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  useSortable,
  arrayMove,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

export interface CustomEntry {
  id: string;
  title: string;
  subtitle: string;
  date: string;
  bullets: string[];
}

export interface CustomSection {
  id: string;
  label: string;
  entries: CustomEntry[];
}

const uid = () => Math.random().toString(36).slice(2, 9);

function makeEntry(): CustomEntry {
  return { id: uid(), title: "", subtitle: "", date: "", bullets: [""] };
}
function makeSection(label = ""): CustomSection {
  return { id: uid(), label, entries: [makeEntry()] };
}

function SortableEntryRow({
  entry,
  onUpdate,
  onRemove,
  onDuplicate,
}: {
  entry: CustomEntry;
  onUpdate: (id: string, data: Partial<CustomEntry>) => void;
  onRemove: (id: string) => void;
  onDuplicate: (id: string) => void;
}) {
  const [collapsed, setCollapsed] = useState(false);
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: entry.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  const updateBullet = (idx: number, value: string) => {
    const bullets = [...entry.bullets];
    bullets[idx] = value;
    onUpdate(entry.id, { bullets });
  };

  const addBullet = () => onUpdate(entry.id, { bullets: [...entry.bullets, ""] });
  const removeBullet = (idx: number) => {
    if (entry.bullets.length <= 1) return;
    onUpdate(entry.id, { bullets: entry.bullets.filter((_, i) => i !== idx) });
  };

  return (
    <div ref={setNodeRef} style={style} className="card p-4 border-l-2 border-l-indigo-200 dark:border-l-indigo-700">
      <div className="flex items-center gap-2 mb-3">
        <button {...attributes} {...listeners} className="btn-ghost p-1 cursor-grab active:cursor-grabbing touch-none">
          <GripVertical className="w-4 h-4 text-slate-400" />
        </button>
        <span className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 flex-1">
          {entry.title || "Untitled Entry"}
        </span>
        <button onClick={() => setCollapsed((c) => !c)} className="btn-ghost p-1">
          {collapsed ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
        </button>
        <button onClick={() => onDuplicate(entry.id)} className="btn-ghost text-xs py-1 px-2 gap-1">
          <Copy className="w-3 h-3" /> Dup
        </button>
        <button onClick={() => onRemove(entry.id)} className="btn-danger">
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>

      {!collapsed && (
        <div className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <label className="label-base">Title / Name</label>
              <input
                className="input-base"
                placeholder="e.g. Paper title, role, language…"
                value={entry.title}
                onChange={(e) => onUpdate(entry.id, { title: e.target.value })}
              />
            </div>
            <div>
              <label className="label-base">Subtitle / Organisation</label>
              <input
                className="input-base"
                placeholder="Journal, conference, org…"
                value={entry.subtitle}
                onChange={(e) => onUpdate(entry.id, { subtitle: e.target.value })}
              />
            </div>
            <div>
              <label className="label-base">
                Date <span className="text-slate-400 font-normal">(optional)</span>
              </label>
              <input
                className="input-base"
                placeholder="2024 or Mar 2024"
                value={entry.date}
                onChange={(e) => onUpdate(entry.id, { date: e.target.value })}
              />
            </div>
          </div>

          <div>
            <label className="label-base">
              Details / Bullets{" "}
              <span className="text-slate-400 font-normal">(optional)</span>
            </label>
            {entry.bullets.map((b, i) => (
              <div key={i} className="flex items-start gap-2 mb-1.5">
                <span className="mt-2.5 text-slate-400 text-xs">•</span>
                <input
                  className="input-base flex-1"
                  placeholder="Detail or description…"
                  value={b}
                  onChange={(e) => updateBullet(i, e.target.value)}
                />
                {entry.bullets.length > 1 && (
                  <button onClick={() => removeBullet(i)} className="btn-danger mt-1">
                    <Trash2 className="w-3 h-3" />
                  </button>
                )}
              </div>
            ))}
            <button onClick={addBullet} className="btn-ghost text-xs py-1 px-2 gap-1 mt-1">
              <Plus className="w-3 h-3" /> Add bullet
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function SectionBlock({
  section,
  onChange,
  onRemove,
}: {
  section: CustomSection;
  onChange: (updated: CustomSection) => void;
  onRemove: () => void;
}) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const updateEntry = (entryId: string, data: Partial<CustomEntry>) => {
    onChange({
      ...section,
      entries: section.entries.map((e) =>
        e.id === entryId ? { ...e, ...data } : e
      ),
    });
  };

  const removeEntry = (entryId: string) => {
    if (section.entries.length <= 1) return;
    onChange({ ...section, entries: section.entries.filter((e) => e.id !== entryId) });
  };

  const duplicateEntry = (entryId: string) => {
    const idx = section.entries.findIndex((e) => e.id === entryId);
    if (idx < 0) return;
    const copy = { ...section.entries[idx], id: uid() };
    const next = [...section.entries];
    next.splice(idx + 1, 0, copy);
    onChange({ ...section, entries: next });
  };

  const addEntry = () => {
    onChange({ ...section, entries: [...section.entries, makeEntry()] });
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      const oldIdx = section.entries.findIndex((e) => e.id === active.id);
      const newIdx = section.entries.findIndex((e) => e.id === over.id);
      onChange({ ...section, entries: arrayMove(section.entries, oldIdx, newIdx) });
    }
  };

  return (
    <div className="card p-5 space-y-4 animate-fade-in">
      <div className="flex items-center gap-3">
        <div className="flex-1">
          <label className="label-base">Section Name</label>
          <input
            className="input-base font-semibold"
            placeholder="Publications, Volunteer Work, Languages…"
            value={section.label}
            onChange={(e) => onChange({ ...section, label: e.target.value })}
          />
        </div>
        {confirmDelete ? (
          <div className="flex items-center gap-2 text-xs shrink-0">
            <span className="text-red-500">Delete section?</span>
            <button onClick={onRemove} className="font-bold text-red-600 hover:underline">
              Yes
            </button>
            <button
              onClick={() => setConfirmDelete(false)}
              className="text-slate-400 hover:underline"
            >
              No
            </button>
          </div>
        ) : (
          <button onClick={() => setConfirmDelete(true)} className="btn-danger shrink-0">
            <Trash2 className="w-3.5 h-3.5" /> Remove
          </button>
        )}
      </div>

      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragEnd={handleDragEnd}
      >
        <SortableContext
          items={section.entries.map((e) => e.id)}
          strategy={verticalListSortingStrategy}
        >
          <div className="space-y-2">
            {section.entries.map((entry) => (
              <SortableEntryRow
                key={entry.id}
                entry={entry}
                onUpdate={updateEntry}
                onRemove={removeEntry}
                onDuplicate={duplicateEntry}
              />
            ))}
          </div>
        </SortableContext>
      </DndContext>

      <button
        onClick={addEntry}
        className="btn-secondary w-full py-2.5 gap-1.5 text-sm"
      >
        <Plus className="w-4 h-4" /> Add Entry to &quot;{section.label || "this section"}&quot;
      </button>
    </div>
  );
}

export default function CustomSectionsStep() {
  const { resume, setCustomSections } = useResumeStore();
  const customSections = resume.customSections ?? [];

  const updateSection = useCallback(
    (idx: number, updated: CustomSection) => {
      const next = [...customSections];
      next[idx] = updated;
      setCustomSections(next);
    },
    [customSections, setCustomSections]
  );

  const removeSection = useCallback(
    (idx: number) => {
      setCustomSections(customSections.filter((_, i) => i !== idx));
    },
    [customSections, setCustomSections]
  );

  const addSection = useCallback(() => {
    setCustomSections([...customSections, makeSection()]);
  }, [customSections, setCustomSections]);

  return (
    <div className="animate-fade-in space-y-4">
      <div className="flex items-start justify-between mb-1">
        <h2 className="section-title">Custom Sections</h2>
      </div>
      <p className="text-sm text-slate-500 dark:text-slate-400">
        Add any section that doesn&apos;t fit elsewhere — Publications, Volunteer Work,
        Languages, Patents, Conferences…
      </p>

      {customSections.length === 0 && (
        <div className="empty-state">
          <p className="font-medium text-slate-500 dark:text-slate-400 mb-1">
            No custom sections yet
          </p>
          <p className="text-xs">Click below to create your first custom section</p>
        </div>
      )}

      {customSections.map((section, idx) => (
        <SectionBlock
          key={section.id}
          section={section}
          onChange={(updated) => updateSection(idx, updated)}
          onRemove={() => removeSection(idx)}
        />
      ))}

      <button onClick={addSection} className="btn-primary w-full py-3 gap-2">
        <Plus className="w-4 h-4" /> Add Custom Section
      </button>

      <div className="info-box">
        <p className="text-xs font-semibold text-indigo-700 dark:text-indigo-300 mb-1">
          Ideas for custom sections
        </p>
        <div className="grid grid-cols-2 gap-x-4 gap-y-0.5 text-xs text-indigo-600 dark:text-indigo-400">
          {[
            "Publications",
            "Research Papers",
            "Conference Talks",
            "Volunteer Work",
            "Languages Spoken",
            "Patents",
            "Press / Media",
            "Extracurriculars",
            "Teaching Experience",
            "Bar Admissions",
          ].map((s) => (
            <span key={s}>• {s}</span>
          ))}
        </div>
      </div>
    </div>
  );
}
