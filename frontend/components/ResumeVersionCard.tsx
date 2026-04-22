"use client";
import { useState } from "react";
import { Star, Copy, Trash2, Edit2, ExternalLink, Check, Calendar, Clock } from "lucide-react";
import type { ResumeVersion } from "@/lib/versionManager";

interface Props {
  version: ResumeVersion;
  isActive?: boolean;
  onOpen: (v: ResumeVersion) => void;
  onClone: (id: string) => void;
  onDelete: (id: string) => void;
  onRename: (id: string, name: string) => void;
  onToggleStar: (id: string) => void;
}

export default function ResumeVersionCard({
  version,
  isActive,
  onOpen,
  onClone,
  onDelete,
  onRename,
  onToggleStar,
}: Props) {
  const [renaming, setRenaming] = useState(false);
  const [nameInput, setNameInput] = useState(version.name);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const handleRenameSubmit = () => {
    if (nameInput.trim()) onRename(version.id, nameInput.trim());
    setRenaming(false);
  };

  const created = new Date(version.createdAt).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
  const updated = new Date(version.updatedAt).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });

  const personalName =
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    ((version.resumeSnapshot as unknown) as Record<string, any>)?.personal?.name || "Unnamed";

  return (
    <div
      className={`bg-white dark:bg-slate-800 rounded-2xl border-2 shadow-sm transition-all hover:shadow-md ${
        isActive
          ? "border-indigo-500 ring-1 ring-indigo-500/20"
          : "border-slate-200 dark:border-slate-700"
      }`}
    >
      <div className="p-5">
        {/* Header row */}
        <div className="flex items-start justify-between mb-3">
          <div className="flex-1 min-w-0">
            {renaming ? (
              <div className="flex items-center gap-2">
                <input
                  autoFocus
                  className="flex-1 px-2 py-1 text-sm border border-indigo-400 rounded-lg bg-white dark:bg-slate-700 text-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") handleRenameSubmit();
                    if (e.key === "Escape") setRenaming(false);
                  }}
                />
                <button
                  onClick={handleRenameSubmit}
                  className="p-1.5 rounded-lg bg-indigo-100 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-200 transition-colors"
                >
                  <Check className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200 truncate">
                  {version.name}
                </h3>
                {isActive && (
                  <span className="flex-shrink-0 text-xs bg-indigo-100 dark:bg-indigo-900/40 text-indigo-700 dark:text-indigo-400 px-1.5 py-0.5 rounded-md font-medium">
                    Active
                  </span>
                )}
                {version.isStarred && (
                  <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400 flex-shrink-0" />
                )}
              </div>
            )}
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
              {personalName} · {version.template}
            </p>
          </div>
        </div>

        {/* Meta */}
        <div className="flex items-center gap-3 text-xs text-slate-400 mb-4">
          <span className="flex items-center gap-1">
            <Calendar className="w-3 h-3" /> {created}
          </span>
          <span className="flex items-center gap-1">
            <Clock className="w-3 h-3" /> Updated {updated}
          </span>
        </div>

        {/* Actions */}
        {confirmDelete ? (
          <div className="flex items-center gap-2 text-xs">
            <span className="text-red-500 flex-1">Delete permanently?</span>
            <button
              onClick={() => { onDelete(version.id); setConfirmDelete(false); }}
              className="font-bold text-red-600 hover:underline"
            >
              Delete
            </button>
            <button
              onClick={() => setConfirmDelete(false)}
              className="text-slate-400 hover:underline"
            >
              Cancel
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => onOpen(version)}
              className="flex-1 flex items-center justify-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white py-2 rounded-xl text-xs font-semibold transition-all"
            >
              <ExternalLink className="w-3.5 h-3.5" /> Open
            </button>
            <button
              onClick={() => onToggleStar(version.id)}
              title={version.isStarred ? "Unstar" : "Star"}
              className={`p-2 rounded-xl border transition-all ${
                version.isStarred
                  ? "bg-amber-50 dark:bg-amber-900/30 border-amber-200 dark:border-amber-800 text-amber-500"
                  : "border-slate-200 dark:border-slate-600 text-slate-400 hover:text-amber-400"
              }`}
            >
              <Star className={`w-3.5 h-3.5 ${version.isStarred ? "fill-amber-400" : ""}`} />
            </button>
            <button
              onClick={() => { setRenaming(true); setNameInput(version.name); }}
              title="Rename"
              className="p-2 rounded-xl border border-slate-200 dark:border-slate-600 text-slate-400 hover:text-slate-600 transition-all"
            >
              <Edit2 className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => onClone(version.id)}
              title="Duplicate"
              className="p-2 rounded-xl border border-slate-200 dark:border-slate-600 text-slate-400 hover:text-slate-600 transition-all"
            >
              <Copy className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => setConfirmDelete(true)}
              title="Delete"
              className="p-2 rounded-xl border border-slate-200 dark:border-slate-600 text-slate-400 hover:text-red-500 transition-all"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
