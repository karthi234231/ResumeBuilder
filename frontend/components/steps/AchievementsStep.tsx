"use client";
import { useState } from "react";
import { useResumeStore } from "@/store/resumeStore";
import { Plus, Trash2, RotateCcw, Copy } from "lucide-react";

export default function AchievementsStep() {
  const {
    resume,
    addAchievement, updateAchievement, removeAchievement,
    duplicateAchievement, clearAchievements,
  } = useResumeStore();
  const { achievements } = resume;
  const [confirmClear, setConfirmClear] = useState(false);

  return (
    <div className="animate-fade-in">
      <div className="flex items-start justify-between mb-1">
        <h2 className="section-title">Achievements & Awards</h2>
        {achievements.length > 0 && (
          confirmClear ? (
            <div className="flex items-center gap-2 text-xs">
              <span className="text-red-500 dark:text-red-400">Clear all?</span>
              <button onClick={() => { clearAchievements(); setConfirmClear(false); }}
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
      <p className="text-sm text-slate-500 dark:text-slate-400 mb-6">
        Competitive rankings, hackathon wins, academic distinctions, and recognition awards.
      </p>

      <div className="space-y-4">
        {achievements.length === 0 && (
          <div className="opacity-50 pointer-events-none select-none card p-4 space-y-1 mb-4">
            <div className="text-xs font-semibold text-indigo-500 uppercase tracking-wider">Example</div>
            <ul className="mt-1 space-y-1 pl-1">
              <li className="text-xs text-slate-500">• Ranked top 500 globally in Google Kickstart 2023</li>
              <li className="text-xs text-slate-500">• Published paper in IEEE conference on ML optimization</li>
            </ul>
            <p className="text-[10px] text-slate-400 mt-2 italic">Add your first achievement below ↓</p>
          </div>
        )}

        {achievements.map((ach, idx) => (
          <div key={ach.id} className="card p-5">
            <div className="flex items-center justify-between mb-4">
              <span className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 uppercase tracking-wider">
                Entry {idx + 1}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => duplicateAchievement(ach.id)}
                  className="btn-ghost text-xs py-1 px-2 gap-1"
                  title="Duplicate entry"
                >
                  <Copy className="w-3 h-3" /> Duplicate
                </button>
                <button onClick={() => removeAchievement(ach.id)} className="btn-danger">
                  <Trash2 className="w-3.5 h-3.5" /> Remove
                </button>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                {/* A11Y-09: Explicit htmlFor/id association for screen readers */}
                <label htmlFor={`ach-${ach.id}-title`} className="label-base">Award / Achievement Title</label>
                <input id={`ach-${ach.id}-title`} className="input-base" placeholder="1st Place — National Hackathon"
                  value={ach.title}
                  onChange={(e) => updateAchievement(ach.id, { title: e.target.value })} />
              </div>
              <div>
                <label htmlFor={`ach-${ach.id}-issuer`} className="label-base">Issuer / Organisation</label>
                <input id={`ach-${ach.id}-issuer`} className="input-base" placeholder="Google, AICTE, IEEE…"
                  value={ach.issuer}
                  onChange={(e) => updateAchievement(ach.id, { issuer: e.target.value })} />
              </div>
              <div>
                {/* CQ-10: Added dark:text-slate-500 to fix missing dark mode variant */}
                <label htmlFor={`ach-${ach.id}-date`} className="label-base">
                  Date <span className="text-slate-400 dark:text-slate-500 font-normal">(optional)</span>
                </label>
                <input id={`ach-${ach.id}-date`} className="input-base" placeholder="Mar 2024"
                  value={ach.date}
                  onChange={(e) => updateAchievement(ach.id, { date: e.target.value })} />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor={`ach-${ach.id}-desc`} className="label-base">
                  Description <span className="text-slate-400 dark:text-slate-500 font-normal">(optional)</span>
                </label>
                <textarea
                  id={`ach-${ach.id}-desc`}
                  className="input-base resize-none"
                  rows={2}
                  placeholder="Brief context — competing teams, prize value, scope…"
                  value={ach.description}
                  onChange={(e) => updateAchievement(ach.id, { description: e.target.value })}
                />
              </div>
            </div>
          </div>
        ))}

        <button onClick={addAchievement} className="btn-secondary w-full py-3">
          <Plus className="w-4 h-4" /> Add Achievement
        </button>
      </div>

      <div className="mt-6 info-box">
        <p className="text-xs font-medium text-indigo-700 dark:text-indigo-300 mb-1.5">💡 What belongs here vs Certifications</p>
        <ul className="text-xs text-indigo-600 dark:text-indigo-400 space-y-1 list-disc list-inside">
          <li><strong>Achievements</strong> — rankings, wins, distinctions, prizes, fellowships</li>
          <li><strong>Certifications</strong> — formal certs (AWS, GCP), courses (Coursera, NPTEL)</li>
          <li>Hackathon placements, competitive programming ranks (LeetCode, Codeforces)</li>
          <li>Academic distinctions — Dean&apos;s list, gold medals, scholarships</li>
        </ul>
      </div>
    </div>
  );
}
