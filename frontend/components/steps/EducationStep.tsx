"use client";
import { useResumeStore } from "@/store/resumeStore";
import { Plus, Trash2 } from "lucide-react";

export default function EducationStep() {
  const { resume, addEducation, updateEducation, removeEducation } = useResumeStore();
  const { education } = resume;

  return (
    <div>
      <h2 className="section-title mb-1">Education</h2>
      <p className="text-sm text-slate-500 mb-6">
        Add your degrees in reverse chronological order.
      </p>

      <div className="space-y-6">
        {education.length === 0 && (
          <div className="text-center py-10 border-2 border-dashed border-slate-200 rounded-xl text-slate-400 text-sm">
            No education added yet. Click below to add your degree.
          </div>
        )}

        {education.map((edu, idx) => (
          <div key={edu.id} className="card p-5 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-indigo-600 uppercase tracking-wider">
                Degree {idx + 1}
              </span>
              <button onClick={() => removeEducation(edu.id)} className="btn-danger">
                <Trash2 className="w-3.5 h-3.5" /> Remove
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="label-base">Degree / Qualification</label>
                <input
                  className="input-base"
                  placeholder="B.Tech in Computer Science and Engineering"
                  value={edu.degree}
                  onChange={(e) => updateEducation(edu.id, { degree: e.target.value })}
                />
              </div>
              <div>
                <label className="label-base">Institution</label>
                <input
                  className="input-base"
                  placeholder="Vishnu Institute of Technology"
                  value={edu.institution}
                  onChange={(e) => updateEducation(edu.id, { institution: e.target.value })}
                />
              </div>
              <div>
                <label className="label-base">Location</label>
                <input
                  className="input-base"
                  placeholder="Bhimavaram, India"
                  value={edu.location}
                  onChange={(e) => updateEducation(edu.id, { location: e.target.value })}
                />
              </div>
              <div>
                <label className="label-base">GPA / Percentage</label>
                <input
                  className="input-base"
                  placeholder="9.1 / 10"
                  value={edu.gpa}
                  onChange={(e) => updateEducation(edu.id, { gpa: e.target.value })}
                />
              </div>
              <div>
                <label className="label-base">Start Year</label>
                <input
                  className="input-base"
                  placeholder="2021"
                  value={edu.startDate}
                  onChange={(e) => updateEducation(edu.id, { startDate: e.target.value })}
                />
              </div>
              <div>
                <label className="label-base">End Year</label>
                <input
                  className="input-base"
                  placeholder="2025"
                  value={edu.endDate}
                  onChange={(e) => updateEducation(edu.id, { endDate: e.target.value })}
                />
              </div>
              <div className="sm:col-span-2">
                <label className="label-base">Honors / Specialization <span className="text-slate-400 font-normal">(optional)</span></label>
                <input
                  className="input-base"
                  placeholder="Honors in Artificial Intelligence"
                  value={edu.honors}
                  onChange={(e) => updateEducation(edu.id, { honors: e.target.value })}
                />
              </div>
            </div>
          </div>
        ))}

        <button onClick={addEducation} className="btn-secondary w-full justify-center py-3">
          <Plus className="w-4 h-4" /> Add Education
        </button>
      </div>
    </div>
  );
}
