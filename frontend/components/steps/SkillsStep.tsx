"use client";
import { useState } from "react";
import { useResumeStore } from "@/store/resumeStore";
import { Skills } from "@/types/resume";
import { X, RotateCcw } from "lucide-react";

// Auto-suggest category for common skills
const SKILL_MAP: Record<string, keyof Skills> = {
  java: "languages", python: "languages", sql: "languages", typescript: "languages",
  javascript: "languages", "c++": "languages", kotlin: "languages", go: "languages",
  "spring boot": "frameworks", react: "frameworks", "next.js": "frameworks", angular: "frameworks",
  "node.js": "frameworks", express: "frameworks", django: "frameworks", fastapi: "frameworks",
  "spring batch": "frameworks", "spring security": "frameworks", hibernate: "frameworks",
  postgresql: "databases", mysql: "databases", mongodb: "databases", redis: "databases",
  oracle: "databases", sqlite: "databases", cassandra: "databases",
  aws: "cloud", docker: "cloud", kubernetes: "cloud", "ci/cd": "cloud", gcp: "cloud",
  azure: "cloud", terraform: "cloud", jenkins: "cloud", "github actions": "cloud",
  git: "tools", jira: "tools", agile: "tools", scrum: "tools", junit: "tools",
  mockito: "tools", postman: "tools", maven: "tools", gradle: "tools", linux: "tools",
};

const CATEGORY_LABELS: Record<keyof Skills, string> = {
  languages: "Languages",
  frameworks: "Frameworks & Libraries",
  databases: "Databases",
  cloud: "Cloud & DevOps",
  tools: "Tools & Practices",
};

interface TagInputProps {
  category: keyof Skills;
  label: string;
  placeholder: string;
  values: string[];
  onChange: (values: string[]) => void;
  hint?: string;
  onSuggest?: (skill: string, suggestedCategory: keyof Skills) => void;
}

function TagInput({ category, label, placeholder, values, onChange, hint, onSuggest }: TagInputProps) {
  const [draft, setDraft] = useState("");
  const [suggestion, setSuggestion] = useState<{ skill: string; category: keyof Skills } | null>(null);

  const checkSuggestion = (raw: string) => {
    const key = raw.trim().toLowerCase();
    const suggested = SKILL_MAP[key];
    if (suggested && suggested !== category && raw.trim()) {
      setSuggestion({ skill: raw.trim(), category: suggested });
    } else {
      setSuggestion(null);
    }
  };

  const addTag = (raw: string) => {
    const tags = raw.split(",").map((t) => t.trim()).filter(Boolean);
    const unique = tags.filter((t) => !values.includes(t));
    if (unique.length) onChange([...values, ...unique]);
    setDraft("");
    setSuggestion(null);
  };

  const handleKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" || e.key === ",") { e.preventDefault(); addTag(draft); }
    if (e.key === "Backspace" && !draft && values.length) onChange(values.slice(0, -1));
    if (e.key === "Escape") setSuggestion(null);
  };

  const removeTag = (idx: number) => onChange(values.filter((_, i) => i !== idx));

  return (
    <div>
      <label className="label-base">{label}</label>
      {hint && <p className="text-xs text-slate-400 mb-2">{hint}</p>}
      <div
        className="min-h-[46px] w-full rounded-xl border border-slate-200 bg-white px-3 py-2
                   flex flex-wrap gap-1.5 items-center cursor-text
                   focus-within:ring-2 focus-within:ring-indigo-500/30 focus-within:border-indigo-500 transition-all"
        onClick={() => document.getElementById(`tag-${category}`)?.focus()}
      >
        {values.map((v, i) => (
          <span key={i} className="tag-pill">
            {v}
            <button onClick={() => removeTag(i)} className="hover:text-indigo-900 transition-colors ml-0.5">
              <X className="w-3 h-3" />
            </button>
          </span>
        ))}
        <input
          id={`tag-${category}`}
          className="flex-1 min-w-[120px] text-sm outline-none bg-transparent placeholder:text-slate-400 py-0.5"
          placeholder={values.length === 0 ? placeholder : "Add more..."}
          value={draft}
          onChange={(e) => { setDraft(e.target.value); checkSuggestion(e.target.value); }}
          onKeyDown={handleKey}
          onBlur={() => { if (draft.trim()) addTag(draft); setSuggestion(null); }}
        />
      </div>
      {suggestion && (
        <div className="mt-1.5 flex items-center gap-2 text-xs animate-fade-in">
          <span className="text-amber-600">
            💡 "{suggestion.skill}" is usually under <strong>{CATEGORY_LABELS[suggestion.category]}</strong>
          </span>
          <button
            onClick={() => { onSuggest?.(suggestion.skill, suggestion.category); setSuggestion(null); }}
            className="text-indigo-600 font-medium hover:underline"
          >
            Move there
          </button>
          <button onClick={() => setSuggestion(null)} className="text-slate-400 hover:underline">
            Keep here
          </button>
        </div>
      )}
    </div>
  );
}

export default function SkillsStep() {
  const { resume, setSkillCategory, clearSkills } = useResumeStore();
  const { skills } = resume;
  const [confirmClear, setConfirmClear] = useState(false);

  const update = (key: keyof Skills) => (values: string[]) => setSkillCategory(key, values);

  const handleSuggest = (skill: string, targetCategory: keyof Skills) => {
    // Remove from current category (find it) and add to target
    const allCats = Object.keys(skills) as (keyof Skills)[];
    for (const cat of allCats) {
      if (skills[cat].includes(skill)) {
        setSkillCategory(cat, skills[cat].filter((s) => s !== skill));
        break;
      }
    }
    setSkillCategory(targetCategory, [...skills[targetCategory], skill]);
  };

  const totalSkills = Object.values(skills).flat().length;

  return (
    <div className="animate-fade-in">
      <div className="flex items-start justify-between mb-1">
        <div>
          <h2 className="section-title">Technical Skills</h2>
          {totalSkills > 0 && (
            <p className="text-xs text-slate-400 mt-0.5">{totalSkills} skills added</p>
          )}
        </div>
        {totalSkills > 0 && (
          confirmClear ? (
            <div className="flex items-center gap-2 text-xs">
              <span className="text-red-500">Clear all skills?</span>
              <button onClick={() => { clearSkills(); setConfirmClear(false); }}
                className="font-semibold text-red-600 hover:underline">Yes</button>
              <button onClick={() => setConfirmClear(false)} className="text-slate-400 hover:underline">Cancel</button>
            </div>
          ) : (
            <button onClick={() => setConfirmClear(true)} className="btn-ghost text-xs py-1 px-2">
              <RotateCcw className="w-3 h-3" /> Clear section
            </button>
          )
        )}
      </div>
      <p className="text-sm text-slate-500 mb-2">
        Press <kbd className="px-1.5 py-0.5 rounded-md bg-slate-100 text-xs font-mono border border-slate-200">Enter</kbd> or{" "}
        <kbd className="px-1.5 py-0.5 rounded-md bg-slate-100 text-xs font-mono border border-slate-200">,</kbd> to add each skill.
        Paste a comma-separated list too.
      </p>
      <p className="text-xs text-slate-400 mb-6">
        We'll suggest the right category if you add a skill to the wrong one.
      </p>

      <div className="space-y-4">
        <TagInput category="languages" label="Languages" placeholder="Java, Python, SQL, TypeScript..."
          values={skills.languages} onChange={update("languages")}
          hint="Programming languages you code in"
          onSuggest={handleSuggest} />
        <TagInput category="frameworks" label="Frameworks & Libraries" placeholder="Spring Boot, React, Next.js..."
          values={skills.frameworks} onChange={update("frameworks")}
          onSuggest={handleSuggest} />
        <TagInput category="databases" label="Databases" placeholder="PostgreSQL, MySQL, Redis, MongoDB..."
          values={skills.databases} onChange={update("databases")}
          onSuggest={handleSuggest} />
        <TagInput category="cloud" label="Cloud & DevOps" placeholder="AWS, Docker, CI/CD, Kubernetes..."
          values={skills.cloud} onChange={update("cloud")}
          onSuggest={handleSuggest} />
        <TagInput category="tools" label="Tools & Practices" placeholder="Git, Jira, Agile, JUnit, Scrum..."
          values={skills.tools} onChange={update("tools")}
          hint="Version control, project management, testing, IDEs"
          onSuggest={handleSuggest} />
      </div>
    </div>
  );
}
