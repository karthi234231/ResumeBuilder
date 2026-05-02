"use client";
import { useState, useRef, useEffect, useCallback } from "react";
import { X } from "lucide-react";
import { searchSkills, SKILLS_LIST } from "@/data/skillsList";
import type { SkillEntry } from "@/data/skillsList";

const EXPERIENCE_LEVELS = ["< 1 year", "1-2 years", "2-3 years", "3-5 years", "5+ years"] as const;

type SkillCategory = "languages" | "frameworks" | "databases" | "cloud" | "tools";

const CATEGORY_LABELS: Record<SkillCategory, string> = {
  languages: "Languages",
  frameworks: "Frameworks",
  databases: "Databases",
  cloud: "Cloud",
  tools: "Tools",
};

const CATEGORY_COLORS: Record<SkillCategory, string> = {
  languages: "bg-violet-100 text-violet-700 dark:bg-violet-900/40 dark:text-violet-300",
  frameworks: "bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300",
  databases: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300",
  cloud: "bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-300",
  tools: "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300",
};

const FULL_CATEGORY_LABELS: Record<SkillCategory, string> = {
  languages: "Languages",
  frameworks: "Frameworks & Libraries",
  databases: "Databases",
  cloud: "Cloud & DevOps",
  tools: "Tools & Practices",
};

interface SkillTagInputProps {
  category: SkillCategory;
  label: string;
  placeholder: string;
  values: string[];
  onChange: (values: string[]) => void;
  hint?: string;
  onSuggest?: (skill: string, suggestedCategory: SkillCategory) => void;
  levels?: Record<string, string>;
  onLevelChange?: (skill: string, level: string) => void;
}

export default function SkillTagInput({
  category,
  label,
  placeholder,
  values,
  onChange,
  hint,
  onSuggest,
  levels,
  onLevelChange,
}: SkillTagInputProps) {
  const [draft, setDraft] = useState("");
  const [suggestions, setSuggestions] = useState<SkillEntry[]>([]);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [open, setOpen] = useState(false);
  const [suggestion, setSuggestion] = useState<{ skill: string; category: SkillCategory } | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  const computeSuggestions = useCallback(
    (raw: string) => {
      const q = raw.trim();
      if (!q) {
        setSuggestions([]);
        setOpen(false);
        return;
      }
      const results = searchSkills(q, 8);
      setSuggestions(results);
      setOpen(results.length > 0);
      setActiveIndex(-1);
    },
    []
  );

  const checkCategorySuggestion = useCallback(
    (raw: string) => {
      const key = raw.trim().toLowerCase();
      const match = SKILLS_LIST.find((s) => s.name.toLowerCase() === key);
      if (match && match.category !== category) {
        setSuggestion({ skill: raw.trim(), category: match.category });
      } else {
        setSuggestion(null);
      }
    },
    [category]
  );

  const addTag = useCallback(
    (raw: string) => {
      const tags = raw
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean);
      // LOGIC-08: Case-insensitive duplicate check so "React" and "react" don't both appear
      const valuesLower = values.map((v) => v.toLowerCase());
      const unique = tags.filter((t) => !valuesLower.includes(t.toLowerCase()));
      if (unique.length) onChange([...values, ...unique]);
      setDraft("");
      setSuggestions([]);
      setOpen(false);
      setActiveIndex(-1);
      setSuggestion(null);
    },
    [values, onChange]
  );

  const pickSuggestion = useCallback(
    (entry: SkillEntry) => {
      // LOGIC-08: Case-insensitive check to prevent duplicate skills differing only in case
      if (values.some((v) => v.toLowerCase() === entry.name.toLowerCase())) {
        setDraft("");
        setSuggestions([]);
        setOpen(false);
        setActiveIndex(-1);
        return;
      }
      if (entry.category !== category) {
        setSuggestion({ skill: entry.name, category: entry.category });
      }
      // LOGIC-08: Only add if not already present (case-insensitive)
      if (!values.some((v) => v.toLowerCase() === entry.name.toLowerCase())) {
        onChange([...values, entry.name]);
      }
      setDraft("");
      setSuggestions([]);
      setOpen(false);
      setActiveIndex(-1);
      inputRef.current?.focus();
    },
    [values, onChange, category]
  );

  const removeTag = useCallback(
    (idx: number) => onChange(values.filter((_, i) => i !== idx)),
    [values, onChange]
  );

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setDraft(val);
    computeSuggestions(val);
    checkCategorySuggestion(val);
  };

  const handleKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (open && suggestions.length > 0) {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setActiveIndex((i) => Math.min(i + 1, suggestions.length - 1));
        return;
      }
      if (e.key === "ArrowUp") {
        e.preventDefault();
        setActiveIndex((i) => Math.max(i - 1, -1));
        return;
      }
      if (e.key === "Enter" && activeIndex >= 0) {
        e.preventDefault();
        pickSuggestion(suggestions[activeIndex]);
        return;
      }
      if (e.key === "Escape") {
        e.preventDefault();
        setOpen(false);
        setActiveIndex(-1);
        return;
      }
    }

    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      if (draft.trim()) addTag(draft);
      return;
    }

    if (e.key === "Backspace" && !draft && values.length) {
      onChange(values.slice(0, -1));
    }
  };

  const handleBlur = (e: React.FocusEvent) => {
    // PERF-09: Use relatedTarget to detect clicks inside the component instead of
    // a document-level mousedown listener, removing 5 document listeners on Skills page.
    if (!e.relatedTarget || !e.currentTarget.closest('[data-skill-input]')?.contains(e.relatedTarget as Node)) {
      if (draft.trim()) addTag(draft);
      setOpen(false);
      setActiveIndex(-1);
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData.getData("text");
    if (pasted.includes(",")) {
      e.preventDefault();
      addTag(pasted);
    }
  };

  useEffect(() => {
    if (activeIndex >= 0 && listRef.current) {
      const item = listRef.current.children[activeIndex] as HTMLElement;
      item?.scrollIntoView({ block: "nearest" });
    }
  }, [activeIndex]);

  // PERF-09: Removed document-level mousedown listener. Click-outside is handled
  // via onBlur with relatedTarget checking instead, which avoids 5 document
  // listeners when the Skills step has all 5 SkillTagInput instances mounted.

  return (
    // data-skill-input: used by onBlur to detect focus staying within the component
    <div ref={containerRef} data-skill-input>
      <label className="label-base">{label}</label>
      {hint && <p className="text-xs text-slate-400 mb-2">{hint}</p>}

      <div
        className="relative min-h-[46px] w-full rounded-xl border border-slate-200 bg-white px-3 py-2
                   flex flex-wrap gap-1.5 items-center cursor-text transition-all
                   focus-within:ring-2 focus-within:ring-indigo-500/30 focus-within:border-indigo-500
                   dark:bg-slate-700 dark:border-slate-600 dark:focus-within:ring-indigo-400/30 dark:focus-within:border-indigo-400"
        onClick={() => inputRef.current?.focus()}
      >
        {values.map((v, i) => (
          <span key={i} className="tag-pill relative group/skill overflow-visible">
            {v}
            {levels?.[v] && (
              <span className="text-[9px] font-normal opacity-50 ml-1">· {levels[v]}</span>
            )}
            {onLevelChange && (
              <div
                className="absolute bottom-full left-0 mb-1 z-50
                           opacity-0 pointer-events-none scale-95 origin-bottom-left
                           group-hover/skill:opacity-100 group-hover/skill:pointer-events-auto group-hover/skill:scale-100
                           transition-all duration-100"
              >
                <div className="bg-white dark:bg-slate-800 rounded-lg shadow-md border border-slate-200 dark:border-slate-700 py-1 min-w-[112px]">
                  <p className="px-2.5 pt-0.5 pb-1 text-[10px] font-semibold text-slate-400 uppercase tracking-wider">Experience</p>
                  {EXPERIENCE_LEVELS.map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      onMouseDown={(e) => { e.preventDefault(); onLevelChange(v, lvl); }}
                      className={`w-full text-left px-2.5 py-1 text-xs transition-colors
                        ${levels?.[v] === lvl
                          ? "bg-indigo-50 text-indigo-600 font-semibold dark:bg-indigo-900/30 dark:text-indigo-300"
                          : "text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-700/60"
                        }`}
                    >
                      {lvl}
                    </button>
                  ))}
                </div>
              </div>
            )}
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); removeTag(i); }}
              className="hover:text-indigo-900 dark:hover:text-indigo-200 transition-colors ml-0.5"
            >
              <X className="w-3 h-3" />
            </button>
          </span>
        ))}

        <input
          ref={inputRef}
          id={`tag-${category}`}
          role="combobox"
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-autocomplete="list"
          aria-controls={`skill-suggestions-${category}`}
          className="flex-1 min-w-[120px] text-sm outline-none bg-transparent
                     placeholder:text-slate-400 dark:text-slate-100 dark:placeholder:text-slate-500 py-0.5"
          placeholder={values.length === 0 ? placeholder : "Add more..."}
          value={draft}
          onChange={handleChange}
          onKeyDown={handleKey}
          onBlur={handleBlur}
          onPaste={handlePaste}
          autoComplete="off"
          spellCheck={false}
        />

        {open && suggestions.length > 0 && (
          <ul
            ref={listRef}
            id={`skill-suggestions-${category}`}
            role="listbox"
            className="absolute left-0 right-0 top-full mt-1.5 z-50 rounded-xl border border-slate-200
                       bg-white shadow-lg overflow-hidden animate-slide-down
                       dark:bg-slate-800 dark:border-slate-700"
          >
            {suggestions.map((entry, idx) => (
              <li
                key={entry.name}
                role="option"
                aria-selected={idx === activeIndex}
                onMouseDown={(e) => { e.preventDefault(); pickSuggestion(entry); }}
                onMouseEnter={() => setActiveIndex(idx)}
                className={`flex items-center justify-between px-3 py-2 text-sm cursor-pointer select-none
                            transition-colors
                            ${idx === activeIndex
                              ? "bg-indigo-50 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-200"
                              : "text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-700/60"
                            }
                            ${values.includes(entry.name) ? "opacity-40 cursor-default" : ""}`}
              >
                <span className="font-medium">{entry.name}</span>
                <span
                  className={`text-xs px-1.5 py-0.5 rounded-full font-medium ml-2 shrink-0
                              ${CATEGORY_COLORS[entry.category]}`}
                >
                  {CATEGORY_LABELS[entry.category]}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      {suggestion && (
        <div className="mt-1.5 flex items-center gap-2 text-xs animate-fade-in">
          <span className="text-amber-600 dark:text-amber-400">
            "{suggestion.skill}" is usually under{" "}
            <strong>{FULL_CATEGORY_LABELS[suggestion.category]}</strong>
          </span>
          <button
            type="button"
            onClick={() => { onSuggest?.(suggestion.skill, suggestion.category); setSuggestion(null); }}
            className="text-indigo-600 dark:text-indigo-400 font-medium hover:underline"
          >
            Move there
          </button>
          <button
            type="button"
            onClick={() => setSuggestion(null)}
            className="text-slate-400 hover:underline"
          >
            Keep here
          </button>
        </div>
      )}
    </div>
  );
}
