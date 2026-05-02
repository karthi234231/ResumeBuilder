"use client";
import { useState, useRef, useCallback } from "react";
import { useCoverLetterStore } from "@/lib/coverLetterStore";
import { useResumeStore } from "@/store/resumeStore";
import CoverLetterPreview from "@/components/CoverLetterPreview";
import {
  FileText, User, Building2, AlignLeft, Palette,
  Download, ArrowLeft, Wand2, ZoomIn, ZoomOut, Sparkles,
  CheckCircle, XCircle, ChevronDown, ChevronUp, Loader2,
  Copy, Check,
} from "lucide-react";
import Link from "next/link";

const TABS = [
  { id: "sender",   label: "Your Info",  icon: User },
  { id: "recipient",label: "Recipient",  icon: Building2 },
  { id: "content",  label: "Content",    icon: AlignLeft },
  { id: "style",    label: "Style",      icon: Palette },
  { id: "ai",       label: "AI Generate",icon: Sparkles },
] as const;

type TabId = typeof TABS[number]["id"];

const TEMPLATES = [
  { id: "modern"  as const, name: "Modern",  description: "Clean with accent bar" },
  { id: "classic" as const, name: "Classic", description: "Traditional centered" },
  { id: "minimal" as const, name: "Minimal", description: "Stark and focused" },
];

const ACCENT_COLORS = [
  "#4F46E5", "#2563EB", "#0D9488", "#059669", "#E11D48",
  "#D97706", "#7C3AED", "#1F2937",
];

const AI_STARTERS = {
  opening: [
    "I am writing to express my strong interest in the {jobTitle} position at {company}. With my background in software development, I am confident I can contribute meaningfully to your team.",
    "Having followed {company}'s growth with great admiration, I was excited to discover the {jobTitle} opening. My experience aligns perfectly with your mission.",
  ],
  body: [
    "In my previous role, I successfully led initiatives that resulted in measurable improvements. I bring strong analytical and communication skills along with hands-on technical experience.",
    "My expertise spans multiple areas directly relevant to this role. I have a proven track record of delivering high-quality results under tight deadlines.",
  ],
  closing: [
    "I would welcome the opportunity to discuss how my background can contribute to {company}'s continued success. Thank you for considering my application.",
    "I am excited about the prospect of joining your team and would love to schedule a conversation at your earliest convenience.",
  ],
};

// ─── AI Generation types ──────────────────────────────────────────────────────
interface AIVariant {
  mode:     "formal" | "startup" | "technical";
  content:  string;
  pdf_b64:  string | null;
  docx_b64: string;
  latex:    string;
}

interface AIResult {
  variants:             AIVariant[];
  highlights:           string[];
  matched_requirements: string[];
  missing_requirements: string[];
  candidate_name:       string;
  company_name:         string;
  job_title:            string;
}

// ─── Download helper ──────────────────────────────────────────────────────────
function downloadBase64(b64: string, filename: string, mimeType: string) {
  const bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
  const blob  = new Blob([bytes], { type: mimeType });
  const url   = URL.createObjectURL(blob);
  const a     = document.createElement("a");
  a.href      = url;
  a.download  = filename;
  a.click();
  URL.revokeObjectURL(url);
}

// ─── Mode badge colors ─────────────────────────────────────────────────────────
const MODE_STYLES: Record<string, { bg: string; text: string; border: string }> = {
  formal:    { bg: "bg-blue-950/40",   text: "text-blue-300",   border: "border-blue-700" },
  startup:   { bg: "bg-emerald-950/40",text: "text-emerald-300",border: "border-emerald-700" },
  technical: { bg: "bg-violet-950/40", text: "text-violet-300", border: "border-violet-700" },
};

// ─── AI Tab Component ─────────────────────────────────────────────────────────
function AIGenerateTab({
  letterCompanyName,
  letterJobTitle,
  onApplyVariant,
}: {
  letterCompanyName: string;
  letterJobTitle:    string;
  onApplyVariant:    (content: string) => void;
}) {
  const resume = useResumeStore((s) => s.resume);

  const [jd,             setJD]             = useState("");
  const [companyOverride,setCompanyOverride] = useState(letterCompanyName);
  const [status,         setStatus]         = useState<"idle" | "loading" | "done" | "error">("idle");
  const [error,          setError]          = useState("");
  const [result,         setResult]         = useState<AIResult | null>(null);
  const [activeMode,     setActiveMode]     = useState<"formal" | "startup" | "technical">("formal");
  const [editedContent,  setEditedContent]  = useState<Record<string, string>>({});
  const [showHighlights, setShowHighlights] = useState(false);
  const [copied,         setCopied]         = useState(false);

  // Build resume_json from the Zustand resume store
  const buildResumeJson = useCallback(() => {
    const r = resume;
    return {
      name:     r.personal.name,
      email:    r.personal.email,
      phone:    r.personal.phone,
      location: r.personal.location,
      summary:  r.summary,
      experience: (r.experience || []).map(e => ({
        role:    e.title,
        company: e.company,
        dates:   `${e.startDate} – ${e.current ? "Present" : e.endDate}`,
        bullets: e.bullets,
      })),
      education: (r.education || []).map(ed => ({
        degree:      ed.degree,
        institution: ed.institution,
        endDate:     ed.endDate,
      })),
      skills: r.skills,
      projects: (r.projects || []).map(p => ({
        name:        p.name,
        description: p.description,
        tech:        p.tech,
      })),
      certifications: (r.certifications || []).map(c => c.name),
    };
  }, [resume]);

  const hasResumeData = Boolean(
    resume.personal.name ||
    (resume.experience && resume.experience.length > 0) ||
    resume.summary
  );

  const handleGenerate = async () => {
    if (!jd.trim() || jd.trim().length < 50) {
      setError("Please paste a job description (at least 50 characters).");
      return;
    }
    const company = companyOverride.trim() || letterCompanyName.trim() || "the company";
    setStatus("loading");
    setError("");
    setResult(null);

    try {
      const apiBase = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";
      const resp = await fetch(`${apiBase}/api/cover-letter/generate`, {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({
          resume_json:     hasResumeData ? buildResumeJson() : { name: "Applicant" },
          job_description: jd.trim(),
          company_name:    company,
          job_title:       letterJobTitle.trim(),
        }),
      });

      if (!resp.ok) {
        const err = await resp.json();
        throw new Error(err.detail ?? `Server error ${resp.status}`);
      }

      const data: AIResult = await resp.json();
      setResult(data);
      // Seed editable content with generated text
      const map: Record<string, string> = {};
      for (const v of data.variants) map[v.mode] = v.content;
      setEditedContent(map);
      setStatus("done");
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Generation failed. Please try again.");
      setStatus("error");
    }
  };

  const handleCopy = () => {
    const content = editedContent[activeMode] ?? "";
    navigator.clipboard.writeText(content).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  };

  const activeVariant = result?.variants.find(v => v.mode === activeMode);

  return (
    <div className="space-y-5">
      {/* Resume data status */}
      {!hasResumeData && (
        <div className="bg-amber-950/30 border border-amber-700 rounded-xl p-3 flex items-start gap-2">
          <span className="text-amber-400 mt-0.5">⚠</span>
          <div>
            <p className="text-xs font-semibold text-amber-300">No resume data found</p>
            <p className="text-xs text-amber-400 mt-0.5">
              Fill in your resume in the{" "}
              <Link href="/builder" className="underline hover:text-amber-200">Builder</Link>{" "}
              for better results. The AI will still generate using the info below.
            </p>
          </div>
        </div>
      )}

      {hasResumeData && (
        <div className="bg-emerald-950/30 border border-emerald-700 rounded-xl p-3 flex items-center gap-2">
          <CheckCircle className="w-4 h-4 text-emerald-400 flex-shrink-0" />
          <p className="text-xs text-emerald-300">
            Using <span className="font-semibold">{resume.personal.name || "your resume"}</span> data
            ({(resume.experience ?? []).length} jobs, {
              Object.values(resume.skills ?? {}).flat().length
            } skills)
          </p>
        </div>
      )}

      {/* Company */}
      <div>
        <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider block mb-1.5">
          Company Name
        </label>
        <input
          className="w-full px-3 py-2.5 border border-slate-600 rounded-lg bg-slate-800 text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
          placeholder="e.g. Stripe, Google, Acme Corp"
          value={companyOverride}
          onChange={(e) => setCompanyOverride(e.target.value)}
        />
      </div>

      {/* JD */}
      <div>
        <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider block mb-1.5">
          Job Description <span className="text-red-400">*</span>
        </label>
        <textarea
          rows={8}
          className="w-full px-3 py-2.5 border border-slate-600 rounded-lg bg-slate-800 text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none font-mono text-xs"
          placeholder="Paste the full job description here…"
          value={jd}
          onChange={(e) => setJD(e.target.value)}
        />
        <p className="text-xs text-slate-500 mt-1">{jd.length} characters{jd.length < 50 && jd.length > 0 ? " (need 50+)" : ""}</p>
      </div>

      {/* Generate button */}
      <button
        onClick={handleGenerate}
        disabled={status === "loading" || jd.trim().length < 50}
        className="w-full flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-700 disabled:text-slate-500 text-white px-4 py-3 rounded-xl text-sm font-semibold transition-all"
      >
        {status === "loading" ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin" />
            Generating 3 variants…
          </>
        ) : (
          <>
            <Sparkles className="w-4 h-4" />
            Generate with AI
          </>
        )}
      </button>

      {/* Error */}
      {status === "error" && (
        <div className="bg-red-950/40 border border-red-700 rounded-xl p-3 flex items-center gap-2">
          <XCircle className="w-4 h-4 text-red-400 flex-shrink-0" />
          <p className="text-xs text-red-300">{error}</p>
        </div>
      )}

      {/* Results */}
      {status === "done" && result && (
        <div className="space-y-4">
          {/* Summary row */}
          <div className="flex flex-wrap gap-2">
            <span className="text-xs bg-slate-700 text-slate-300 px-2 py-1 rounded-full">
              {result.matched_requirements.length} requirements matched
            </span>
            {result.missing_requirements.length > 0 && (
              <span className="text-xs bg-red-950/50 text-red-300 border border-red-800 px-2 py-1 rounded-full">
                {result.missing_requirements.length} gaps
              </span>
            )}
            <span className="text-xs bg-slate-700 text-slate-300 px-2 py-1 rounded-full">
              Job: {result.job_title}
            </span>
          </div>

          {/* Highlights accordion */}
          {result.highlights.length > 0 && (
            <div className="border border-slate-700 rounded-xl overflow-hidden">
              <button
                className="w-full flex items-center justify-between px-4 py-3 bg-slate-800/50 text-sm text-slate-300 hover:bg-slate-700/50 transition-colors"
                onClick={() => setShowHighlights(!showHighlights)}
              >
                <span className="font-medium">Top highlights used in generation</span>
                {showHighlights ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>
              {showHighlights && (
                <ul className="px-4 py-3 space-y-1.5">
                  {result.highlights.map((h, i) => (
                    <li key={i} className="text-xs text-slate-400 flex items-start gap-2">
                      <span className="text-indigo-400 mt-0.5">•</span>
                      {h}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {/* Mode selector */}
          <div className="flex rounded-xl overflow-hidden border border-slate-700">
            {(["formal", "startup", "technical"] as const).map((mode) => (
              <button
                key={mode}
                onClick={() => setActiveMode(mode)}
                className={`flex-1 py-2.5 text-xs font-semibold transition-all capitalize ${
                  activeMode === mode
                    ? "bg-indigo-600 text-white"
                    : "bg-slate-800 text-slate-400 hover:bg-slate-700"
                }`}
              >
                {mode}
              </button>
            ))}
          </div>

          {/* Active variant content */}
          {activeVariant && (
            <div className={`border rounded-xl overflow-hidden ${MODE_STYLES[activeMode].border}`}>
              <div className={`flex items-center justify-between px-4 py-2.5 ${MODE_STYLES[activeMode].bg}`}>
                <span className={`text-xs font-semibold capitalize ${MODE_STYLES[activeMode].text}`}>
                  {activeMode} tone
                </span>
                <div className="flex items-center gap-2">
                  <button
                    onClick={handleCopy}
                    className="flex items-center gap-1 text-xs text-slate-400 hover:text-white transition-colors"
                  >
                    {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                    {copied ? "Copied" : "Copy"}
                  </button>
                </div>
              </div>

              <textarea
                rows={12}
                className="w-full px-4 py-3 bg-slate-900 text-sm text-slate-200 focus:outline-none resize-none font-mono text-xs leading-relaxed"
                value={editedContent[activeMode] ?? activeVariant.content}
                onChange={(e) => setEditedContent(prev => ({ ...prev, [activeMode]: e.target.value }))}
              />

              {/* Action buttons */}
              <div className="px-4 py-3 bg-slate-800/50 border-t border-slate-700 space-y-2">
                <button
                  onClick={() => onApplyVariant(editedContent[activeMode] ?? activeVariant.content)}
                  className="w-full flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-2 rounded-lg text-xs font-semibold transition-colors"
                >
                  <Wand2 className="w-3.5 h-3.5" />
                  Apply to Cover Letter Form
                </button>

                <div className="flex gap-2">
                  {activeVariant.pdf_b64 && (
                    <button
                      onClick={() => downloadBase64(activeVariant.pdf_b64!, `cover-letter-${activeMode}.pdf`, "application/pdf")}
                      className="flex-1 flex items-center justify-center gap-1.5 bg-slate-700 hover:bg-slate-600 text-slate-200 px-3 py-2 rounded-lg text-xs font-medium transition-colors"
                    >
                      <Download className="w-3.5 h-3.5" /> PDF
                    </button>
                  )}
                  <button
                    onClick={() => downloadBase64(activeVariant.docx_b64, `cover-letter-${activeMode}.docx`, "application/vnd.openxmlformats-officedocument.wordprocessingml.document")}
                    className="flex-1 flex items-center justify-center gap-1.5 bg-slate-700 hover:bg-slate-600 text-slate-200 px-3 py-2 rounded-lg text-xs font-medium transition-colors"
                  >
                    <Download className="w-3.5 h-3.5" /> DOCX
                  </button>
                  <button
                    onClick={() => {
                      const blob = new Blob([activeVariant.latex], { type: "text/plain" });
                      const url  = URL.createObjectURL(blob);
                      const a    = document.createElement("a");
                      a.href = url; a.download = `cover-letter-${activeMode}.tex`; a.click();
                      URL.revokeObjectURL(url);
                    }}
                    className="flex-1 flex items-center justify-center gap-1.5 bg-slate-700 hover:bg-slate-600 text-slate-200 px-3 py-2 rounded-lg text-xs font-medium transition-colors"
                  >
                    <FileText className="w-3.5 h-3.5" /> LaTeX
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Requirements breakdown */}
          {(result.matched_requirements.length > 0 || result.missing_requirements.length > 0) && (
            <div className="grid grid-cols-1 gap-3">
              {result.matched_requirements.length > 0 && (
                <div className="border border-emerald-800 rounded-xl p-3">
                  <p className="text-xs font-semibold text-emerald-400 mb-2 flex items-center gap-1.5">
                    <CheckCircle className="w-3.5 h-3.5" /> Matched Requirements
                  </p>
                  <ul className="space-y-1">
                    {result.matched_requirements.slice(0, 5).map((r, i) => (
                      <li key={i} className="text-xs text-slate-400 flex items-start gap-1.5">
                        <span className="text-emerald-500 mt-0.5 flex-shrink-0">✓</span>
                        <span className="line-clamp-2">{r}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {result.missing_requirements.length > 0 && (
                <div className="border border-red-900 rounded-xl p-3">
                  <p className="text-xs font-semibold text-red-400 mb-2 flex items-center gap-1.5">
                    <XCircle className="w-3.5 h-3.5" /> Skill Gaps (address in cover letter)
                  </p>
                  <ul className="space-y-1">
                    {result.missing_requirements.slice(0, 4).map((r, i) => (
                      <li key={i} className="text-xs text-slate-400 flex items-start gap-1.5">
                        <span className="text-red-500 mt-0.5 flex-shrink-0">✗</span>
                        <span className="line-clamp-2">{r}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function CoverLetterPage() {
  const { letter, update, reset } = useCoverLetterStore();
  const resume = useResumeStore((s) => s.resume);
  const [activeTab, setActiveTab] = useState<TabId>("sender");
  const [zoom, setZoom] = useState(0.7);
  const [importDismissed, setImportDismissed] = useState(false);

  // Detect if resume has personal data we can auto-populate into sender fields
  const hasResumePersonal = Boolean(
    resume.personal.name || resume.personal.email || resume.personal.phone || resume.personal.location
  );
  const senderFieldsEmpty =
    !letter.senderName && !letter.senderEmail && !letter.senderPhone && !letter.senderLocation;
  const showImportBanner = hasResumePersonal && !importDismissed && activeTab === "sender";

  const handleImportFromResume = () => {
    update({
      senderName:     resume.personal.name     || letter.senderName,
      senderEmail:    resume.personal.email    || letter.senderEmail,
      senderPhone:    resume.personal.phone    || letter.senderPhone,
      senderLocation: resume.personal.location || letter.senderLocation,
    });
    setImportDismissed(true);
  };

  const handleAIStarter = (field: keyof typeof AI_STARTERS) => {
    const options = AI_STARTERS[field];
    const text = options[Math.floor(Math.random() * options.length)]
      .replace("{jobTitle}", letter.jobTitle || "the position")
      .replace("{company}", letter.companyName || "your company");
    if (field === "opening") update({ openingParagraph: text });
    else if (field === "body") update({ bodyParagraph1: text });
    else update({ closingParagraph: text });
  };

  // Apply AI variant — split content into opening/body/closing paragraphs
  const handleApplyVariant = (content: string) => {
    const paras = content.split("\n\n").map(p => p.trim()).filter(Boolean);
    const [opening, body1, body2, ...rest] = paras;
    const closing = rest.length ? rest[rest.length - 1] : (body2 ?? "");
    update({
      openingParagraph: opening ?? "",
      bodyParagraph1:   body1 ?? "",
      bodyParagraph2:   rest.length > 0 ? body2 ?? "" : "",
      closingParagraph: closing,
    });
    setActiveTab("content");
  };

  const handleDownload = () => {
    const printWindow = window.open("", "_blank");
    if (!printWindow) return;
    const previewHTML = document.getElementById("cl-preview-content")?.innerHTML;
    printWindow.document.write(`<!DOCTYPE html><html><head><title>Cover Letter - ${letter.senderName}</title><style>*{margin:0;padding:0;box-sizing:border-box;}body{background:white;}@media print{@page{size:A4;margin:0;}}</style></head><body>${previewHTML || ""}</body></html>`);
    printWindow.document.close();
    setTimeout(() => { printWindow.print(); printWindow.close(); }, 500);
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col">
      {/* Top bar */}
      <div className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-700 px-6 py-3 flex items-center justify-between sticky top-0 z-40 shadow-sm">
        <div className="flex items-center gap-4">
          <Link href="/builder" className="flex items-center gap-1.5 text-slate-500 hover:text-slate-800 dark:hover:text-white text-sm transition-colors">
            <ArrowLeft className="w-4 h-4" /> Back to Resume
          </Link>
          <div className="w-px h-5 bg-slate-200 dark:bg-slate-700" />
          <div className="flex items-center gap-2">
            <FileText className="w-5 h-5 text-indigo-600" />
            <h1 className="text-base font-semibold text-slate-800 dark:text-white">Cover Letter Builder</h1>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <button onClick={reset} className="text-xs text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 transition-colors">Reset</button>
          <button onClick={handleDownload} className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors">
            <Download className="w-4 h-4" /> Download PDF
          </button>
        </div>
      </div>

      <div className="flex flex-1 overflow-hidden">
        {/* Left: Form */}
        <div className="w-[420px] flex-shrink-0 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-700 flex flex-col overflow-hidden">
          {/* Tabs */}
          <div className="flex border-b border-slate-200 dark:border-slate-700 overflow-x-auto">
            {TABS.map((tab) => {
              const Icon = tab.icon;
              return (
                <button key={tab.id} onClick={() => setActiveTab(tab.id)}
                  className={`flex-1 flex flex-col items-center gap-1 py-3 text-xs font-medium transition-colors border-b-2 min-w-[72px] ${
                    activeTab === tab.id
                      ? "border-indigo-600 text-indigo-600 dark:text-indigo-400"
                      : "border-transparent text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
                  } ${tab.id === "ai" ? "relative" : ""}`}
                >
                  <Icon className="w-4 h-4" />
                  <span className="whitespace-nowrap">{tab.label}</span>
                  {tab.id === "ai" && (
                    <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-indigo-500" />
                  )}
                </button>
              );
            })}
          </div>

          {/* Form content */}
          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            {activeTab === "sender" && (
              <>
                {/* Import from Resume banner */}
                {showImportBanner && (
                  <div className="flex items-start gap-3 bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 rounded-xl p-3">
                    <div className="w-7 h-7 rounded-lg bg-indigo-100 dark:bg-indigo-900/60 flex items-center justify-center shrink-0 mt-0.5">
                      <User className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-semibold text-indigo-700 dark:text-indigo-300 mb-0.5">
                        Resume data detected
                      </p>
                      <p className="text-xs text-indigo-600 dark:text-indigo-400 leading-relaxed">
                        {resume.personal.name && <span className="font-medium">{resume.personal.name}</span>}
                        {resume.personal.email && <span> · {resume.personal.email}</span>}
                        {resume.personal.phone && <span> · {resume.personal.phone}</span>}
                      </p>
                      <div className="flex items-center gap-2 mt-2">
                        <button
                          onClick={handleImportFromResume}
                          className="flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors"
                        >
                          <Wand2 className="w-3 h-3" />
                          Import your info
                        </button>
                        <button
                          onClick={() => setImportDismissed(true)}
                          className="text-xs text-indigo-500 hover:text-indigo-700 dark:hover:text-indigo-300 transition-colors"
                        >
                          Dismiss
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {(["senderName:Full Name:Alex Johnson", "senderEmail:Email:alex@example.com", "senderPhone:Phone:+1 (555) 000-0000", "senderLocation:Location:San Francisco, CA", "date:Letter Date:April 22, 2026"] as const).map((spec) => {
                  const [field, label, placeholder] = spec.split(":");
                  return (
                    <div key={field}>
                      <label className="text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider block mb-1.5">{label}</label>
                      <input
                        className="w-full px-3 py-2.5 border border-slate-200 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:text-white"
                        placeholder={placeholder}
                        value={letter[field as keyof typeof letter] as string}
                        onChange={(e) => update({ [field]: e.target.value })}
                      />
                    </div>
                  );
                })}
              </>
            )}

            {activeTab === "recipient" && (
              <>
                {(["recipientName:Hiring Manager Name:Sarah Chen (or leave blank)", "recipientTitle:Recipient Title:Hiring Manager", "companyName:Company Name:Acme Corp", "companyLocation:Company Location:New York, NY", "jobTitle:Job Title Applying For:Senior Software Engineer"] as const).map((spec) => {
                  const [field, label, placeholder] = spec.split(":");
                  return (
                    <div key={field}>
                      <label className="text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider block mb-1.5">{label}</label>
                      <input
                        className="w-full px-3 py-2.5 border border-slate-200 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:text-white"
                        placeholder={placeholder}
                        value={letter[field as keyof typeof letter] as string}
                        onChange={(e) => update({ [field]: e.target.value })}
                      />
                    </div>
                  );
                })}
              </>
            )}

            {activeTab === "content" && (
              <>
                <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-lg p-3">
                  <p className="text-xs font-semibold text-amber-700 dark:text-amber-400 mb-1">Writing Tips</p>
                  <ul className="text-xs text-amber-600 dark:text-amber-500 space-y-1 list-disc list-inside">
                    <li>Keep it to 3–4 paragraphs max</li>
                    <li>Mirror keywords from the job description</li>
                    <li>Quantify achievements where possible</li>
                    <li>End with a clear call to action</li>
                  </ul>
                </div>

                {([
                  ["openingParagraph", "Opening Paragraph", "opening", "Express enthusiasm for the role and company…", 4],
                  ["bodyParagraph1", "Body Paragraph 1", "body", "Highlight your most relevant experience…", 4],
                  ["bodyParagraph2", "Body Paragraph 2 (optional)", null, "Add more context, skills, or cultural fit…", 4],
                  ["closingParagraph", "Closing Paragraph", "closing", "Thank the reader, express interest in interview…", 3],
                ] as const).map(([field, label, aiKey, placeholder, rows]) => (
                  <div key={field}>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider">{label}</label>
                      {aiKey && (
                        <button onClick={() => handleAIStarter(aiKey as keyof typeof AI_STARTERS)} className="flex items-center gap-1 text-xs text-indigo-600 dark:text-indigo-400 hover:underline">
                          <Wand2 className="w-3 h-3" /> AI starter
                        </button>
                      )}
                    </div>
                    <textarea
                      rows={rows}
                      className="w-full px-3 py-2.5 border border-slate-200 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:text-white resize-none"
                      placeholder={placeholder}
                      value={letter[field as keyof typeof letter] as string}
                      onChange={(e) => update({ [field]: e.target.value })}
                    />
                  </div>
                ))}

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider block mb-1.5">Salutation</label>
                    <select className="w-full px-3 py-2.5 border border-slate-200 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:text-white"
                      value={letter.salutation} onChange={(e) => update({ salutation: e.target.value })}>
                      {["Dear", "Hello", "Hi", "Greetings"].map((s) => <option key={s}>{s}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider block mb-1.5">Sign-off</label>
                    <select className="w-full px-3 py-2.5 border border-slate-200 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:text-white"
                      value={letter.signOff} onChange={(e) => update({ signOff: e.target.value })}>
                      {["Sincerely", "Best regards", "Kind regards", "Warm regards", "Respectfully", "Thank you"].map((s) => <option key={s}>{s}</option>)}
                    </select>
                  </div>
                </div>
              </>
            )}

            {activeTab === "style" && (
              <>
                <div>
                  <p className="text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-3">Template</p>
                  <div className="space-y-2">
                    {TEMPLATES.map((t) => (
                      <button key={t.id} onClick={() => update({ template: t.id })}
                        className={`w-full flex items-center justify-between px-4 py-3 rounded-xl border-2 transition-all text-left ${
                          letter.template === t.id ? "border-indigo-500 bg-indigo-50 dark:bg-indigo-950/30" : "border-slate-200 dark:border-slate-600 hover:border-slate-300"
                        }`}
                      >
                        <div>
                          <p className="text-sm font-semibold text-slate-800 dark:text-white">{t.name}</p>
                          <p className="text-xs text-slate-500">{t.description}</p>
                        </div>
                        {letter.template === t.id && (
                          <div className="w-5 h-5 rounded-full bg-indigo-600 flex items-center justify-center">
                            <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                            </svg>
                          </div>
                        )}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-3">Accent Color</p>
                  <div className="flex flex-wrap gap-2">
                    {ACCENT_COLORS.map((color) => (
                      <button key={color} onClick={() => update({ accentColor: color })}
                        className={`w-9 h-9 rounded-full border-2 transition-all hover:scale-110 ${letter.accentColor === color ? "border-slate-800 ring-2 ring-offset-2 ring-slate-400" : "border-white shadow"}`}
                        style={{ backgroundColor: color }}
                      />
                    ))}
                  </div>
                </div>

                <div>
                  <p className="text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-2">Font</p>
                  <select value={letter.fontFamily} onChange={(e) => update({ fontFamily: e.target.value })}
                    className="w-full px-3 py-2.5 border border-slate-200 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:text-white">
                    {[["Inter", "Inter (Modern)"], ["Merriweather", "Merriweather (Classic)"], ["Roboto", "Roboto (Clean)"], ["Georgia", "Georgia (Traditional)"]].map(([v, l]) => (
                      <option key={v} value={v}>{l}</option>
                    ))}
                  </select>
                </div>
              </>
            )}

            {activeTab === "ai" && (
              <AIGenerateTab
                letterCompanyName={letter.companyName}
                letterJobTitle={letter.jobTitle}
                onApplyVariant={handleApplyVariant}
              />
            )}
          </div>
        </div>

        {/* Right: Preview */}
        <div className="flex-1 flex flex-col overflow-hidden bg-slate-100 dark:bg-slate-950">
          <div className="flex items-center justify-between px-6 py-3 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-700">
            <div className="flex items-center gap-2">
              <button onClick={() => setZoom((z) => Math.max(0.4, z - 0.1))} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors">
                <ZoomOut className="w-4 h-4 text-slate-500" />
              </button>
              <span className="text-xs text-slate-500 w-12 text-center">{Math.round(zoom * 100)}%</span>
              <button onClick={() => setZoom((z) => Math.min(1.2, z + 0.1))} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors">
                <ZoomIn className="w-4 h-4 text-slate-500" />
              </button>
            </div>
            <span className="text-xs text-slate-400">A4 — Cover Letter</span>
          </div>

          <div className="flex-1 overflow-auto flex items-start justify-center p-8">
            <div style={{ transform: `scale(${zoom})`, transformOrigin: "top center", boxShadow: "0 20px 60px rgba(0,0,0,0.15)", borderRadius: "2px" }}>
              <div id="cl-preview-content">
                <CoverLetterPreview letter={letter} />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
