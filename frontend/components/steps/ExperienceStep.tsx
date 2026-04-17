"use client";
import { useResumeStore } from "@/store/resumeStore";
import { Plus, Trash2, PlusCircle, XCircle } from "lucide-react";

export default function ExperienceStep() {
  const {
    resume,
    addExperience,
    updateExperience,
    removeExperience,
    addExperienceBullet,
    updateExperienceBullet,
    removeExperienceBullet,
  } = useResumeStore();

  const { experience } = resume;

  return (
    <div>
      <h2 className="section-title mb-1">Work Experience</h2>
      <p className="text-sm text-slate-500 mb-6">
        Add your jobs in reverse chronological order (most recent first).
      </p>

      <div className="space-y-6">
        {experience.length === 0 && (
          <div className="text-center py-10 border-2 border-dashed border-slate-200 rounded-xl text-slate-400 text-sm">
            No experience added yet. Click below to add your first role.
          </div>
        )}

        {experience.map((job, jobIdx) => (
          <div key={job.id} className="card p-5 space-y-4">
            {/* Header row */}
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-indigo-600 uppercase tracking-wider">
                Role {jobIdx + 1}
              </span>
              <button onClick={() => removeExperience(job.id)} className="btn-danger">
                <Trash2 className="w-3.5 h-3.5" /> Remove
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="label-base">Job Title</label>
                <input
                  className="input-base"
                  placeholder="Junior Software Engineer"
                  value={job.title}
                  onChange={(e) => updateExperience(job.id, { title: e.target.value })}
                />
              </div>
              <div>
                <label className="label-base">Company</label>
                <input
                  className="input-base"
                  placeholder="Cognizant"
                  value={job.company}
                  onChange={(e) => updateExperience(job.id, { company: e.target.value })}
                />
              </div>
              <div>
                <label className="label-base">Location</label>
                <input
                  className="input-base"
                  placeholder="Hyderabad, India"
                  value={job.location}
                  onChange={(e) => updateExperience(job.id, { location: e.target.value })}
                />
              </div>
              <div className="flex items-end gap-3">
                <div className="flex-1">
                  <label className="label-base">Start Date</label>
                  <input
                    className="input-base"
                    placeholder="Jul 2025"
                    value={job.startDate}
                    onChange={(e) => updateExperience(job.id, { startDate: e.target.value })}
                  />
                </div>
                {!job.current && (
                  <div className="flex-1">
                    <label className="label-base">End Date</label>
                    <input
                      className="input-base"
                      placeholder="Dec 2025"
                      value={job.endDate}
                      onChange={(e) => updateExperience(job.id, { endDate: e.target.value })}
                    />
                  </div>
                )}
              </div>
            </div>

            {/* Currently working here */}
            <label className="flex items-center gap-2 cursor-pointer w-fit">
              <input
                type="checkbox"
                checked={job.current}
                onChange={(e) => updateExperience(job.id, { current: e.target.checked })}
                className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              />
              <span className="text-sm text-slate-600">I currently work here</span>
            </label>

            {/* Bullet points */}
            <div>
              <label className="label-base">Achievements / Responsibilities</label>
              <p className="text-xs text-slate-400 mb-2">
                Start each bullet with a strong action verb. Add numbers where possible.
              </p>
              <div className="space-y-2">
                {job.bullets.map((bullet, bIdx) => (
                  <div key={bIdx} className="flex items-start gap-2">
                    <span className="mt-3 text-slate-300 text-sm">•</span>
                    <input
                      className="input-base flex-1"
                      placeholder="Reduced API response time by 30% by optimizing database queries..."
                      value={bullet}
                      onChange={(e) => updateExperienceBullet(job.id, bIdx, e.target.value)}
                    />
                    {job.bullets.length > 1 && (
                      <button
                        onClick={() => removeExperienceBullet(job.id, bIdx)}
                        className="mt-2.5 text-slate-300 hover:text-red-400 transition-colors"
                      >
                        <XCircle className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
              <button
                onClick={() => addExperienceBullet(job.id)}
                className="btn-ghost mt-2 text-xs"
              >
                <PlusCircle className="w-3.5 h-3.5" /> Add bullet
              </button>
            </div>
          </div>
        ))}

        <button onClick={addExperience} className="btn-secondary w-full justify-center py-3">
          <Plus className="w-4 h-4" /> Add Experience
        </button>
      </div>
    </div>
  );
}
