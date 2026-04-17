"use client";
import { useState } from "react";
import { useResumeStore } from "@/store/resumeStore";
import { Skills } from "@/types/resume";
import { X } from "lucide-react";

interface TagInputProps {
  label: string;
  placeholder: string;
  values: string[];
  onChange: (values: string[]) => void;
  hint?: string;
}

function TagInput({ label, placeholder, values, onChange, hint }: TagInputProps) {
  const [draft, setDraft] = useState("");

  const addTag = (raw: string) => {
    const tags = raw.split(",").map((t) => t.trim()).filter(Boolean);
    const unique = tags.filter((t) => !values.includes(t));
    if (unique.length) onChange([...values, ...unique]);
    setDraft("");
  };

  const handleKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      addTag(draft);
    }
    if (e.key === "Backspace" && !draft && values.length) {
      onChange(values.slice(0, -1));
    }
  };

  const removeTag = (idx: number) => onChange(values.filter((_, i) => i !== idx));

  return (
    <div>
      <label className="label-base">{label}</label>
      {hint && <p className="text-xs text-slate-400 mb-2">{hint}</p>}
      <div
        className="min-h-[44px] w-full rounded-lg border border-slate-200 bg-white px-3 py-2
                   flex flex-wrap gap-1.5 items-center cursor-text focus-within:ring-2
                   focus-within:ring-indigo-500 focus-within:border-indigo-500 transition-all"
        onClick={() => document.getElementById(`tag-input-${label}`)?.focus()}
      >
        {values.map((v, i) => (
          <span
            key={i}
            className="inline-flex items-center gap-1 bg-indigo-50 text-indigo-700 text-xs
                       font-medium px-2.5 py-1 rounded-full border border-indigo-100"
          >
            {v}
            <button onClick={() => removeTag(i)} className="hover:text-indigo-900 transition-colors">
              <X className="w-3 h-3" />
            </button>
          </span>
        ))}
        <input
          id={`tag-input-${label}`}
          className="flex-1 min-w-[120px] text-sm outline-none bg-transparent placeholder:text-slate-400"
          placeholder={values.length === 0 ? placeholder : "Add more..."}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={handleKey}
          onBlur={() => draft.trim() && addTag(draft)}
        />
      </div>
    </div>
  );
}

export default function SkillsStep() {
  const { resume, setSkillCategory } = useResumeStore();
  const { skills } = resume;

  const update = (key: keyof Skills) => (values: string[]) => setSkillCategory(key, values);

  return (
    <div>
      <h2 className="section-title mb-1">Technical Skills</h2>
      <p className="text-sm text-slate-500 mb-2">
        Type a skill and press <kbd className="px-1.5 py-0.5 rounded bg-slate-100 text-xs font-mono">Enter</kbd> or <kbd className="px-1.5 py-0.5 rounded bg-slate-100 text-xs font-mono">,</kbd> to add it.
      </p>
      <p className="text-xs text-slate-400 mb-6">You can also paste a comma-separated list.</p>

      <div className="space-y-5">
        <TagInput
          label="Languages"
          placeholder="Java, Python, SQL..."
          values={skills.languages}
          onChange={update("languages")}
          hint="Programming languages you write in"
        />
        <TagInput
          label="Frameworks & Libraries"
          placeholder="Spring Boot, React, Next.js..."
          values={skills.frameworks}
          onChange={update("frameworks")}
        />
        <TagInput
          label="Databases"
          placeholder="PostgreSQL, MySQL, Redis..."
          values={skills.databases}
          onChange={update("databases")}
        />
        <TagInput
          label="Cloud & DevOps"
          placeholder="AWS, Docker, CI/CD..."
          values={skills.cloud}
          onChange={update("cloud")}
        />
        <TagInput
          label="Tools & Practices"
          placeholder="Git, Jira, Agile, JUnit..."
          values={skills.tools}
          onChange={update("tools")}
          hint="IDEs, version control, project management, testing"
        />
      </div>
    </div>
  );
}
