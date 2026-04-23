"use client";
import { useResumeStore } from "@/store/resumeStore";
import { DEFAULT_SECTION_ORDER } from "@/types/resume";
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
import { GripVertical, RotateCcw } from "lucide-react";

const SECTION_LABELS: Record<string, string> = {
  summary:        "Summary",
  experience:     "Experience",
  education:      "Education",
  skills:         "Skills",
  projects:       "Projects",
  certifications: "Certifications",
  achievements:   "Achievements",
};

function SortableChip({ id }: { id: string }) {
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
      className="flex items-center gap-2 bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-lg px-3 py-2
                 shadow-sm hover:border-indigo-300 dark:hover:border-indigo-500 transition-colors cursor-default select-none"
    >
      <button
        {...attributes}
        {...listeners}
        className="text-slate-300 dark:text-slate-500 hover:text-slate-500 dark:hover:text-slate-300 cursor-grab active:cursor-grabbing touch-none p-0.5"
        aria-label="Drag to reorder"
      >
        <GripVertical className="w-4 h-4" />
      </button>
      <span className="text-sm font-medium text-slate-700 dark:text-slate-200">
        {SECTION_LABELS[id] ?? id}
      </span>
    </div>
  );
}

export default function SectionOrderPanel({ onClose }: { onClose: () => void }) {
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
    <div className="absolute right-0 top-full mt-1.5 z-50 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700
                    rounded-2xl shadow-xl w-56 p-4 animate-fade-in">
      <div className="flex items-center justify-between mb-3">
        <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">Section Order</span>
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
              <SortableChip key={id} id={id} />
            ))}
          </div>
        </SortableContext>
      </DndContext>

      <p className="text-[10px] text-slate-400 dark:text-slate-500 text-center mt-3">
        Drag to reorder · changes live preview
      </p>
    </div>
  );
}
