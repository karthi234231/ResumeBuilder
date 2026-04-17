"use client";
import { useResumeStore } from "@/store/resumeStore";

const EXAMPLE =
  "Backend engineer skilled in designing scalable RESTful services using Spring Boot, with a strong focus on performance and system reliability. Experienced in Agile teams and cloud deployments.";

export default function SummaryStep() {
  const { resume, setSummary } = useResumeStore();

  return (
    <div>
      <h2 className="section-title mb-1">Professional Summary</h2>
      <p className="text-sm text-slate-500 mb-6">
        2–4 sentences. Focus on your role, key strengths, and what you bring to the table.
      </p>

      <label className="label-base">Summary</label>
      <textarea
        rows={5}
        className="input-base resize-none leading-relaxed"
        placeholder={EXAMPLE}
        value={resume.summary}
        onChange={(e) => setSummary(e.target.value)}
      />
      <p className="mt-2 text-xs text-slate-400">
        {resume.summary.length} characters · Recommended: 300–600
      </p>

      <div className="mt-4 p-4 rounded-lg bg-indigo-50 border border-indigo-100">
        <p className="text-xs font-medium text-indigo-700 mb-1">💡 Tips for a strong summary</p>
        <ul className="text-xs text-indigo-600 space-y-1 list-disc list-inside">
          <li>Mention your job title and years of experience</li>
          <li>Include 2–3 key technical strengths</li>
          <li>Avoid "I" — write in third person implicitly</li>
          <li>Skip objectives — focus on what you offer</li>
        </ul>
      </div>
    </div>
  );
}
