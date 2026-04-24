"use client";
import { useState } from "react";
import { useResumeStore } from "@/store/resumeStore";
import { Plus, Trash2, RotateCcw, Copy } from "lucide-react";

export default function CertificationsStep() {
  const {
    resume,
    addCertification, updateCertification, removeCertification,
    duplicateCertification, clearCertifications,
  } = useResumeStore();
  const { certifications } = resume;
  const [confirmClear, setConfirmClear] = useState(false);

  return (
    <div className="animate-fade-in">
      <div className="flex items-start justify-between mb-1">
        <h2 className="section-title">Certifications & Achievements</h2>
        {certifications.length > 0 && (
          confirmClear ? (
            <div className="flex items-center gap-2 text-xs">
              <span className="text-red-500 dark:text-red-400">Clear all?</span>
              <button onClick={() => { clearCertifications(); setConfirmClear(false); }}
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
        Certifications, competitive rankings, awards, and hackathon wins.
      </p>

      <div className="space-y-4">
        {certifications.length === 0 && (
          <div className="opacity-50 pointer-events-none select-none card p-4 space-y-1 mb-4">
            <div className="text-xs font-semibold text-indigo-500 uppercase tracking-wider">Example</div>
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">AWS Solutions Architect</p>
            <p className="text-xs text-slate-400">Amazon Web Services · Jun 2023</p>
            <p className="text-xs text-slate-500">credential.credly.com/badges/aws-solutions-architect...</p>
            <p className="text-[10px] text-slate-400 mt-2 italic">Add your first certification below ↓</p>
          </div>
        )}

        {certifications.map((cert, idx) => (
          <div key={cert.id} className="card p-5">
            <div className="flex items-center justify-between mb-4">
              <span className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 uppercase tracking-wider">
                Entry {idx + 1}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => duplicateCertification(cert.id)}
                  className="btn-ghost text-xs py-1 px-2 gap-1"
                  title="Duplicate entry"
                >
                  <Copy className="w-3 h-3" /> Duplicate
                </button>
                <button onClick={() => removeCertification(cert.id)} className="btn-danger">
                  <Trash2 className="w-3.5 h-3.5" /> Remove
                </button>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                {/* A11Y-09: Explicit htmlFor/id association for screen readers */}
                <label htmlFor={`cert-${cert.id}-name`} className="label-base">Name</label>
                <input id={`cert-${cert.id}-name`} className="input-base" placeholder="AWS Certified Developer Associate"
                  value={cert.name}
                  onChange={(e) => updateCertification(cert.id, { name: e.target.value })} />
              </div>
              <div>
                <label htmlFor={`cert-${cert.id}-issuer`} className="label-base">Issuer / Platform</label>
                <input id={`cert-${cert.id}-issuer`} className="input-base" placeholder="Amazon Web Services"
                  value={cert.issuer}
                  onChange={(e) => updateCertification(cert.id, { issuer: e.target.value })} />
              </div>
              <div>
                <label htmlFor={`cert-${cert.id}-date`} className="label-base">
                  Date <span className="text-slate-400 dark:text-slate-500 font-normal">(optional)</span>
                </label>
                <input id={`cert-${cert.id}-date`} className="input-base" placeholder="Jan 2025"
                  value={cert.date}
                  onChange={(e) => updateCertification(cert.id, { date: e.target.value })} />
              </div>
              {/* MISSING-04: Add credential URL field — the store has a `link` field that was not rendered */}
              <div className="sm:col-span-2">
                <label htmlFor={`cert-${cert.id}-link`} className="label-base">
                  Credential URL <span className="text-slate-400 dark:text-slate-500 font-normal">(optional)</span>
                </label>
                <input
                  id={`cert-${cert.id}-link`}
                  className="input-base"
                  placeholder="https://www.credly.com/badges/..."
                  value={cert.link ?? ""}
                  onChange={(e) => updateCertification(cert.id, { link: e.target.value })}
                />
              </div>
            </div>
          </div>
        ))}

        <button onClick={addCertification} className="btn-secondary w-full py-3">
          <Plus className="w-4 h-4" /> Add Certification
        </button>
      </div>

      <div className="mt-6 info-box">
        <p className="text-xs font-medium text-indigo-700 dark:text-indigo-300 mb-1.5">💡 What to include</p>
        <ul className="text-xs text-indigo-600 dark:text-indigo-400 space-y-1 list-disc list-inside">
          <li>Cloud certifications — AWS, GCP, Azure</li>
          <li>Course completions — Coursera, NPTEL, Udemy</li>
          <li>Competitive rankings — HackerRank stars, GFG Top 1%</li>
          <li>Hackathon placements and awards</li>
        </ul>
      </div>
    </div>
  );
}
