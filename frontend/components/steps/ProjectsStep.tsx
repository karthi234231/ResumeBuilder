"use client";
import { useState } from "react";
import { useResumeStore } from "@/store/resumeStore";
import { Plus, Trash2, PlusCircle, XCircle, X } from "lucide-react";

function TechTags({
  values,
  onChange,
}: {
  values: string[];
  onChange: (v: string[]) => void;
}) {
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
    <div
      className="min-h-[40px] w-full rounded-lg border border-slate-200 bg-white px-3 py-2
                 flex flex-wrap gap-1.5 items-center focus-within:ring-2
                 focus-within:ring-indigo-500 focus-within:border-indigo-500 transition-all"
    >
      {values.map((v, i) => (
        <span key={i} className="inline-flex items-center gap-1 bg-slate-100 text-slate-600 text-xs font-medium px-2 py-0.5 rounded-full">
          {v}
          <button onClick={() => onChange(values.filter((_, j) => j !== i))}>
            <X className="w-3 h-3 hover:text-red-500" />
          </button>
        </span>
      ))}
      <input
        className="flex-1 min-w-[100px] text-sm outline-none bg-transparent placeholder:text-slate-400"
        placeholder={values.length === 0 ? "Spring Boot, React..." : "Add more..."}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={handleKey}
        onBlur={() => draft.trim() && add(draft)}
      />
    </div>
  );
}

export default function ProjectsStep() {
  const {
    resume,
    addProject,
    updateProject,
    removeProject,
    addProjectBullet,
    updateProjectBullet,
    removeProjectBullet,
  } = useResumeStore();

  const { projects } = resume;

  return (
    <div>
      <h2 className="section-title mb-1">Projects</h2>
      <p className="text-sm text-slate-500 mb-6">
        Showcase your best work. Add metrics and outcomes to each bullet.
      </p>

      <div className="space-y-6">
        {projects.length === 0 && (
          <div className="text-center py-10 border-2 border-dashed border-slate-200 rounded-xl text-slate-400 text-sm">
            No projects added yet. Click below to add one.
          </div>
        )}

        {projects.map((proj, idx) => (
          <div key={proj.id} className="card p-5 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-indigo-600 uppercase tracking-wider">
                Project {idx + 1}
              </span>
              <button onClick={() => removeProject(proj.id)} className="btn-danger">
                <Trash2 className="w-3.5 h-3.5" /> Remove
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="label-base">Project Name</label>
                <input
                  className="input-base"
                  placeholder="Edify E-Learning Platform"
                  value={proj.name}
                  onChange={(e) => updateProject(proj.id, { name: e.target.value })}
                />
              </div>
              <div>
                <label className="label-base">Live Link <span className="text-slate-400 font-normal">(optional)</span></label>
                <input
                  className="input-base"
                  placeholder="github.com/user/project"
                  value={proj.link}
                  onChange={(e) => updateProject(proj.id, { link: e.target.value })}
                />
              </div>
              <div className="sm:col-span-2">
                <label className="label-base">Tech Stack</label>
                <TechTags
                  values={proj.tech}
                  onChange={(v) => updateProject(proj.id, { tech: v })}
                />
              </div>
              <div className="sm:col-span-2">
                <label className="label-base">Short Description <span className="text-slate-400 font-normal">(optional)</span></label>
                <input
                  className="input-base"
                  placeholder="Full-stack e-learning platform supporting 5K+ users"
                  value={proj.description}
                  onChange={(e) => updateProject(proj.id, { description: e.target.value })}
                />
              </div>
            </div>

            {/* Bullets */}
            <div>
              <label className="label-base">Key Highlights</label>
              <div className="space-y-2">
                {proj.bullets.map((bullet, bIdx) => (
                  <div key={bIdx} className="flex items-start gap-2">
                    <span className="mt-3 text-slate-300 text-sm">•</span>
                    <input
                      className="input-base flex-1"
                      placeholder="Reduced API calls by 40% via WebSocket integration..."
                      value={bullet}
                      onChange={(e) => updateProjectBullet(proj.id, bIdx, e.target.value)}
                    />
                    {proj.bullets.length > 1 && (
                      <button
                        onClick={() => removeProjectBullet(proj.id, bIdx)}
                        className="mt-2.5 text-slate-300 hover:text-red-400 transition-colors"
                      >
                        <XCircle className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
              <button onClick={() => addProjectBullet(proj.id)} className="btn-ghost mt-2 text-xs">
                <PlusCircle className="w-3.5 h-3.5" /> Add bullet
              </button>
            </div>
          </div>
        ))}

        <button onClick={addProject} className="btn-secondary w-full justify-center py-3">
          <Plus className="w-4 h-4" /> Add Project
        </button>
      </div>
    </div>
  );
}
