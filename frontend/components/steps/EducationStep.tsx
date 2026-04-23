"use client";
import { useState } from "react";
import { useResumeStore } from "@/store/resumeStore";
import { Plus, Trash2, RotateCcw, Copy } from "lucide-react";

export default function EducationStep() {
  const {
    resume,
    addEducation, updateEducation, removeEducation, duplicateEducation, clearEducation,
  } = useResumeStore();
  const { education } = resume;
  const [confirmClear, setConfirmClear] = useState(false);

  return (
    <div className="animate-fade-in">
      <div className="flex items-start justify-between mb-1">
        <h2 className="section-title">Education</h2>
        {education.length > 0 && (
          confirmClear ? (
            <div className="flex items-center gap-2 text-xs">
              <span className="text-red-500 dark:text-red-400">Clear all?</span>
              <button onClick={() => { clearEducation(); setConfirmClear(false); }}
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
          <div className="empty-state">
            <p className="font-medium text-slate-500 dark:text-slate-400 mb-1">No education added yet</p>
            <p className="text-xs">Click below to add your degree</p>
          </div>
        )}

        {education.map((edu, idx) => (
          <div key={edu.id} className="card p-5">
            <div className="flex items-center justify-between mb-4">
              <span className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 uppercase tracking-wider">
                Degree {idx + 1}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => duplicateEducation(edu.id)}
                  className="btn-ghost text-xs py-1 px-2 gap-1"
                  title="Duplicate entry"
                >
                  <Copy className="w-3 h-3" /> Duplicate
                </button>
                <button onClick={() => removeEducation(edu.id)} className="btn-danger">
                  <Trash2 className="w-3.5 h-3.5" /> Remove
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="label-base">Degree / Qualification</label>
                <input className="input-base"
                  placeholder="B.Tech in Computer Science and Engineering"
                  value={edu.degree}
                  onChange={(e) => updateEducation(edu.id, { degree: e.target.value })} />
              </div>
              <div>
                <label className="label-base">Institution</label>
                <input className="input-base" placeholder="Vishnu Institute of Technology"
                  value={edu.institution}
                  onChange={(e) => updateEducation(edu.id, { institution: e.target.value })} />
              </div>
              <div>
                <label className="label-base">
                  Location <span className="text-slate-400 dark:text-slate-500 font-normal">(optional)</span>
                </label>
                <input className="input-base" placeholder="Bhimavaram, India"
                  value={edu.location}
                  onChange={(e) => updateEducation(edu.id, { location: e.target.value })} />
              </div>
              <div>
                <label className="label-base">Start Year</label>
                <input className="input-base" placeholder="2021"
                  value={edu.startDate}
                  onChange={(e) => updateEducation(edu.id, { startDate: e.target.value })} />
              </div>
              <div>
                <label className="label-base">End Year (or Expected)</label>
                <input className="input-base" placeholder="2025"
                  value={edu.endDate}
                  onChange={(e) => updateEducation(edu.id, { endDate: e.target.value })} />
              </div>
              <div>
                <label className="label-base">
                  GPA / Percentage <span className="text-slate-400 dark:text-slate-500 font-normal">(optional)</span>
                </label>
                <input className="input-base" placeholder="9.1 / 10"
                  value={edu.gpa}
                  onChange={(e) => updateEducation(edu.id, { gpa: e.target.value })} />
              </div>
              <div>
                <label className="label-base">
                  Honors / Specialization <span className="text-slate-400 dark:text-slate-500 font-normal">(optional)</span>
                </label>
                <input className="input-base" placeholder="Honors in Artificial Intelligence"
                  value={edu.honors}
                  onChange={(e) => updateEducation(edu.id, { honors: e.target.value })} />
              </div>
            </div>
          </div>
        ))}

        <button onClick={addEducation} className="btn-secondary w-full py-3">
          <Plus className="w-4 h-4" /> Add Education
        </button>
      </div>
    </div>
  );
}
