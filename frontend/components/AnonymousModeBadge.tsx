"use client";
import { EyeOff, Eye } from "lucide-react";

interface Props {
  isAnonymous: boolean;
  onToggle: () => void;
}

export default function AnonymousModeBadge({ isAnonymous, onToggle }: Props) {
  return (
    <button
      onClick={onToggle}
      title={isAnonymous ? "Anonymous mode ON — personal info hidden in preview" : "Toggle anonymous mode to hide personal info"}
      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition-all ${
        isAnonymous
          ? "bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-700 text-amber-700 dark:text-amber-400 shadow-sm"
          : "bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700"
      }`}
    >
      {isAnonymous ? (
        <>
          <EyeOff className="w-3 h-3" />
          Anonymous mode ON
        </>
      ) : (
        <>
          <Eye className="w-3 h-3" />
          Anonymous mode
        </>
      )}
    </button>
  );
}
