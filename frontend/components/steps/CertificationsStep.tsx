"use client";
import { useResumeStore } from "@/store/resumeStore";
import { Plus, Trash2 } from "lucide-react";

export default function CertificationsStep() {
  const { resume, addCertification, updateCertification, removeCertification } = useResumeStore();
  const { certifications } = resume;

  return (
    <div>
      <h2 className="section-title mb-1">Certifications & Achievements</h2>
      <p className="text-sm text-slate-500 mb-6">
        Include certifications, awards, hackathon wins, and competitive rankings.
      </p>

      <div className="space-y-4">
        {certifications.length === 0 && (
          <div className="text-center py-10 border-2 border-dashed border-slate-200 rounded-xl text-slate-400 text-sm">
            No certifications added yet. Click below to add one.
          </div>
        )}

        {certifications.map((cert, idx) => (
          <div key={cert.id} className="card p-5">
            <div className="flex items-center justify-between mb-4">
              <span className="text-xs font-semibold text-indigo-600 uppercase tracking-wider">
                Entry {idx + 1}
              </span>
              <button onClick={() => removeCertification(cert.id)} className="btn-danger">
                <Trash2 className="w-3.5 h-3.5" /> Remove
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="label-base">Certification / Achievement Name</label>
                <input
                  className="input-base"
                  placeholder="AWS Certified Developer Associate"
                  value={cert.name}
                  onChange={(e) => updateCertification(cert.id, { name: e.target.value })}
                />
              </div>
              <div>
                <label className="label-base">Issuer / Platform</label>
                <input
                  className="input-base"
                  placeholder="Amazon Web Services"
                  value={cert.issuer}
                  onChange={(e) => updateCertification(cert.id, { issuer: e.target.value })}
                />
              </div>
              <div>
                <label className="label-base">Date <span className="text-slate-400 font-normal">(optional)</span></label>
                <input
                  className="input-base"
                  placeholder="Jan 2025"
                  value={cert.date}
                  onChange={(e) => updateCertification(cert.id, { date: e.target.value })}
                />
              </div>
            </div>
          </div>
        ))}

        <button onClick={addCertification} className="btn-secondary w-full justify-center py-3">
          <Plus className="w-4 h-4" /> Add Certification
        </button>
      </div>

      <div className="mt-6 p-4 rounded-lg bg-indigo-50 border border-indigo-100">
        <p className="text-xs font-medium text-indigo-700 mb-1">💡 What to include here</p>
        <ul className="text-xs text-indigo-600 space-y-1 list-disc list-inside">
          <li>Cloud certifications (AWS, GCP, Azure)</li>
          <li>Online course completions (Coursera, NPTEL, Udemy)</li>
          <li>Competitive rankings (HackerRank stars, GFG top %)</li>
          <li>Hackathon placements and awards</li>
        </ul>
      </div>
    </div>
  );
}
