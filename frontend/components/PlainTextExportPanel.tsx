"use client";
import { useState } from "react";
import { Copy, Check, Download, FileText, ChevronDown, ChevronUp } from "lucide-react";

interface Props {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  resume: Record<string, any>;
}

function buildPlainText(resume: Record<string, unknown>): string {
  const lines: string[] = [];
  const sep = (char = "─", len = 60) => char.repeat(len);

  // Personal
  const p = (resume.personal ?? {}) as Record<string, string>;
  if (p.name) lines.push(p.name.toUpperCase());
  const contact = [p.email, p.phone, p.location].filter(Boolean).join(" | ");
  if (contact) lines.push(contact);
  const links = [p.linkedin, p.portfolio, p.github].filter(Boolean).join(" | ");
  if (links) lines.push(links);
  lines.push("");

  // Summary
  if (resume.summary) {
    lines.push("PROFESSIONAL SUMMARY");
    lines.push(sep());
    lines.push(resume.summary as string);
    lines.push("");
  }

  // Experience
  const exp = (resume.experience as Record<string, unknown>[]) ?? [];
  if (exp.length > 0) {
    lines.push("WORK EXPERIENCE");
    lines.push(sep());
    for (const e of exp) {
      const header = [e.title, e.company].filter(Boolean).join(" | ");
      const dateRange = [e.startDate, e.endDate || (e.current ? "Present" : "")]
        .filter(Boolean)
        .join(" – ");
      lines.push(header + (dateRange ? ` | ${dateRange}` : ""));
      if (e.location) lines.push(e.location as string);
      for (const b of (e.bullets as string[]) ?? []) {
        if (b.trim()) lines.push(`• ${b}`);
      }
      lines.push("");
    }
  }

  // Education
  const edu = (resume.education as Record<string, unknown>[]) ?? [];
  if (edu.length > 0) {
    lines.push("EDUCATION");
    lines.push(sep());
    for (const e of edu) {
      const degree = [e.degree].filter(Boolean).join(" in ");
      const dateRange = [e.startDate, e.endDate].filter(Boolean).join(" – ");
      lines.push(`${degree} | ${e.institution ?? ""}${dateRange ? ` | ${dateRange}` : ""}`);
      if (e.gpa) lines.push(`GPA: ${e.gpa}`);
      lines.push("");
    }
  }

  // Skills
  const skills = (resume.skills ?? {}) as Record<string, string[]>;
  const skillSections = [
    { label: "Languages", key: "languages" },
    { label: "Frameworks", key: "frameworks" },
    { label: "Tools", key: "tools" },
    { label: "Databases", key: "databases" },
    { label: "Cloud", key: "cloud" },
    { label: "Soft Skills", key: "softSkills" },
  ].filter(({ key }) => (skills[key] ?? []).length > 0);

  if (skillSections.length > 0) {
    lines.push("SKILLS");
    lines.push(sep());
    for (const { label, key } of skillSections) {
      lines.push(`${label}: ${(skills[key] ?? []).join(", ")}`);
    }
    lines.push("");
  }

  // Projects
  const projects = (resume.projects as Record<string, unknown>[]) ?? [];
  if (projects.length > 0) {
    lines.push("PROJECTS");
    lines.push(sep());
    for (const proj of projects) {
      lines.push((proj.name ?? "Untitled Project") as string);
      if (proj.description) lines.push(proj.description as string);
      if (Array.isArray(proj.tech) && (proj.tech as string[]).length > 0) {
        lines.push(`Tech: ${(proj.tech as string[]).join(", ")}`);
      }
      if (Array.isArray(proj.bullets)) {
        for (const b of proj.bullets as string[]) {
          if (b.trim()) lines.push(`• ${b}`);
        }
      }
      if (proj.link) lines.push(`URL: ${proj.link}`);
      lines.push("");
    }
  }

  // Certifications
  const certs = (resume.certifications as Record<string, unknown>[]) ?? [];
  if (certs.length > 0) {
    lines.push("CERTIFICATIONS");
    lines.push(sep());
    for (const c of certs) {
      const parts = [c.name, c.issuer, c.date].filter(Boolean).join(" | ");
      lines.push(parts);
    }
    lines.push("");
  }

  // Achievements
  const achievements = (resume.achievements as Record<string, unknown>[]) ?? [];
  if (achievements.length > 0) {
    lines.push("ACHIEVEMENTS & AWARDS");
    lines.push(sep());
    for (const a of achievements) {
      const parts = [a.title, a.issuer, a.date].filter(Boolean).join(" | ");
      lines.push(parts);
      if (a.description) lines.push(`  ${a.description}`);
    }
    lines.push("");
  }

  return lines.join("\n").trim();
}

export default function PlainTextExportPanel({ resume }: Props) {
  const [expanded, setExpanded] = useState(false);
  const [copied, setCopied] = useState(false);

  const text = buildPlainText(resume as Record<string, unknown>);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Clipboard API not available (e.g. insecure context) — silently fail
    }
  };

  const handleDownload = () => {
    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.style.display = "none";
    const name = ((resume.personal as Record<string, string>)?.name ?? "resume")
      .toLowerCase()
      .replace(/\s+/g, "_");
    a.download = `${name}_resume.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm overflow-hidden">
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center justify-between px-5 py-4 hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-colors"
      >
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-700 flex items-center justify-center">
            <FileText className="w-4 h-4 text-slate-600 dark:text-slate-400" />
          </div>
          <div className="text-left">
            <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">Plain Text Export</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">ATS-safe, copy-paste ready</p>
          </div>
        </div>
        {expanded ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
      </button>

      {expanded && (
        <div className="px-5 pb-5 space-y-3 border-t border-slate-100 dark:border-slate-700 pt-4">
          <div className="flex gap-2">
            <button
              onClick={handleCopy}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium transition-all ${
                copied
                  ? "bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400"
                  : "bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-600"
              }`}
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? "Copied!" : "Copy text"}
            </button>
            <button
              onClick={handleDownload}
              className="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-300 px-3 py-2 rounded-lg text-xs font-medium transition-all"
            >
              <Download className="w-3.5 h-3.5" /> Download .txt
            </button>
          </div>

          <pre className="text-xs text-slate-600 dark:text-slate-400 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-4 max-h-64 overflow-y-auto font-mono leading-relaxed whitespace-pre-wrap">
            {text || "Fill in your resume to generate plain text output."}
          </pre>

          <div className="bg-blue-50 dark:bg-blue-950/30 border border-blue-100 dark:border-blue-900 rounded-lg px-3 py-2">
            <p className="text-xs text-blue-600 dark:text-blue-400">
              Use this when pasting into LinkedIn Easy Apply, email bodies, or ATS systems that strip formatting.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
