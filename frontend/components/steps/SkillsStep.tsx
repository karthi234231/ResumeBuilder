"use client";
import { useState, useMemo } from "react";
import { useResumeStore } from "@/store/resumeStore";
import { Skills } from "@/types/resume";
import { RotateCcw } from "lucide-react";
import SkillTagInput from "@/components/ui/SkillTagInput";

export default function SkillsStep() {
  const { resume, setSkillCategory, clearSkills } = useResumeStore();
  const { skills } = resume;
  const [confirmClear, setConfirmClear] = useState(false);

  const update = (key: keyof Skills) => (values: string[]) => setSkillCategory(key, values);

  // PERF-07: Build a reverse lookup map so handleSuggest is O(1) instead of O(C*N)
  const skillToCategory = useMemo(() => {
    const map = new Map<string, keyof Skills>();
    for (const [cat, list] of Object.entries(skills)) {
      for (const s of list) map.set(s.toLowerCase(), cat as keyof Skills);
    }
    return map;
  }, [skills]);

  const handleSuggest = (skill: string, targetCategory: keyof Skills) => {
    // BUG-02: Apply both changes atomically via a single setState call to avoid
    // reading stale state across two separate setSkillCategory calls.
    // PERF-07: Use the memoized reverse lookup map instead of iterating all categories.
    useResumeStore.setState((state) => {
      const currentSkills = state.resume.skills;
      // Use the pre-built reverse map for O(1) source category lookup
      const sourceCategory = skillToCategory.get(skill.toLowerCase()) ?? null;
      if (sourceCategory === targetCategory) return state; // already in right place
      const newSkills = { ...currentSkills };
      if (sourceCategory) {
        newSkills[sourceCategory] = currentSkills[sourceCategory].filter((s) => s !== skill);
      }
      if (!newSkills[targetCategory].includes(skill)) {
        newSkills[targetCategory] = [...newSkills[targetCategory], skill];
      }
      return { resume: { ...state.resume, skills: newSkills } };
    });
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
              <span className="text-red-500 dark:text-red-400">Clear all skills?</span>
              <button onClick={() => { clearSkills(); setConfirmClear(false); }}
                className="font-semibold text-red-600 dark:text-red-400 hover:underline">Yes</button>
              <button onClick={() => setConfirmClear(false)} className="text-slate-400 dark:text-slate-500 hover:underline">Cancel</button>
            </div>
          ) : (
            <button onClick={() => setConfirmClear(true)} className="btn-ghost text-xs py-1 px-2">
              <RotateCcw className="w-3 h-3" /> Clear section
            </button>
          )
        )}
      </div>
      {/* CQ-10: Added dark:text-slate-400 to fix missing dark mode variant */}
      <p className="text-sm text-slate-500 dark:text-slate-400 mb-2">
        Press <kbd className="px-1.5 py-0.5 rounded-md bg-slate-100 dark:bg-slate-700 text-xs font-mono border border-slate-200 dark:border-slate-600 dark:text-slate-300">Enter</kbd> or{" "}
        <kbd className="px-1.5 py-0.5 rounded-md bg-slate-100 dark:bg-slate-700 text-xs font-mono border border-slate-200 dark:border-slate-600 dark:text-slate-300">,</kbd> to add each skill.
        Paste a comma-separated list too.
      </p>
      <p className="text-xs text-slate-400 mb-6">
        We'll suggest the right category if you add a skill to the wrong one.
      </p>

      <div className="space-y-4">
        <SkillTagInput category="languages" label="Languages" placeholder="Java, Python, SQL, TypeScript..."
          values={skills.languages} onChange={update("languages")}
          hint="Programming languages you code in"
          onSuggest={handleSuggest} />
        <SkillTagInput category="frameworks" label="Frameworks & Libraries" placeholder="Spring Boot, React, Next.js..."
          values={skills.frameworks} onChange={update("frameworks")}
          onSuggest={handleSuggest} />
        <SkillTagInput category="databases" label="Databases" placeholder="PostgreSQL, MySQL, Redis, MongoDB..."
          values={skills.databases} onChange={update("databases")}
          onSuggest={handleSuggest} />
        <SkillTagInput category="cloud" label="Cloud & DevOps" placeholder="AWS, Docker, CI/CD, Kubernetes..."
          values={skills.cloud} onChange={update("cloud")}
          onSuggest={handleSuggest} />
        <SkillTagInput category="tools" label="Tools & Practices" placeholder="Git, Jira, Agile, JUnit, Scrum..."
          values={skills.tools} onChange={update("tools")}
          hint="Version control, project management, testing, IDEs"
          onSuggest={handleSuggest} />
      </div>
    </div>
  );
}
