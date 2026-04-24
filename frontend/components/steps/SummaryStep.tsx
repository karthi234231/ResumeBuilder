"use client";
import { useResumeStore } from "@/store/resumeStore";

const MIN = 100;
const MAX = 600;

export default function SummaryStep() {
  const { resume, setSummary } = useResumeStore();
  const len = resume.summary.length;

  const color =
    len === 0     ? "text-slate-400" :
    len < MIN     ? "text-amber-500" :
    len <= MAX    ? "text-emerald-600" :
                    "text-red-500";

  const barPct = Math.min((len / MAX) * 100, 100);
  const barColor =
    len < MIN  ? "bg-amber-400" :
    len <= MAX ? "bg-emerald-500" : "bg-red-500";

  return (
    <div className="animate-fade-in">
      <h2 className="section-title mb-1">Professional Summary</h2>
      <p className="text-sm text-slate-500 dark:text-slate-400 mb-6">
        2–4 sentences. Focus on your role, key strengths, and impact.
      </p>

      {/* A11Y-10: Explicit htmlFor/id link between label and textarea */}
      <label htmlFor="summary-textarea" className="label-base">Summary</label>
      <textarea
        id="summary-textarea"
        rows={6}
        className="input-base resize-none leading-relaxed"
        placeholder="Full Stack Developer with 2+ years of experience building scalable web applications using Spring Boot and React. Strong focus on performance, clean architecture, and delivering production-ready features in Agile teams."
        value={resume.summary}
        onChange={(e) => setSummary(e.target.value)}
      />

      {/* Progress bar + count */}
      <div className="mt-2 flex items-center gap-3">
        <div className="flex-1 h-1.5 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-300 ${barColor}`}
            style={{ width: `${barPct}%` }}
          />
        </div>
        <span className={`text-xs font-medium tabular-nums ${color}`}>
          {len} / {MAX}
        </span>
      </div>
      <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">
        {len === 0    ? "Start writing your summary above" :
         len < MIN    ? `Add ${MIN - len} more characters for a good summary` :
         len <= MAX   ? "Great length ✓" :
                        `${len - MAX} characters over recommended limit`}
      </p>
      {len === 0 && (
        <p className="mt-2 text-xs text-slate-400 dark:text-slate-500 italic">
          Try: Results-driven Software Engineer with 3+ years of experience building scalable systems. Expert in Java, Spring Boot, and cloud infrastructure.
        </p>
      )}

      <div className="mt-5 info-box">
        <p className="text-xs font-medium text-indigo-700 dark:text-indigo-300 mb-1.5">💡 Strong summary formula</p>
        <ul className="text-xs text-indigo-600 dark:text-indigo-400 space-y-1 list-disc list-inside">
          <li><strong>Who you are</strong> — job title + years of experience</li>
          <li><strong>What you do</strong> — 2–3 core technical skills</li>
          <li><strong>Your impact</strong> — what you bring to a team</li>
          <li>Avoid "I" — write in implicit third person</li>
        </ul>
      </div>
    </div>
  );
}
