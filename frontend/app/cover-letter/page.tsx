"use client";
import { useState, useRef } from "react";
import { useCoverLetterStore } from "@/lib/coverLetterStore";
import CoverLetterPreview from "@/components/CoverLetterPreview";
import {
  FileText, User, Building2, AlignLeft, Palette,
  Download, ArrowLeft, Wand2, ZoomIn, ZoomOut,
} from "lucide-react";
import Link from "next/link";

const TABS = [
  { id: "sender", label: "Your Info", icon: User },
  { id: "recipient", label: "Recipient", icon: Building2 },
  { id: "content", label: "Content", icon: AlignLeft },
  { id: "style", label: "Style", icon: Palette },
] as const;

type TabId = typeof TABS[number]["id"];

const TEMPLATES = [
  { id: "modern" as const, name: "Modern", description: "Clean with accent bar" },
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

export default function CoverLetterPage() {
  const { letter, update, reset } = useCoverLetterStore();
  const [activeTab, setActiveTab] = useState<TabId>("sender");
  const [zoom, setZoom] = useState(0.7);

  const handleAIStarter = (field: keyof typeof AI_STARTERS) => {
    const options = AI_STARTERS[field];
    const text = options[Math.floor(Math.random() * options.length)]
      .replace("{jobTitle}", letter.jobTitle || "the position")
      .replace("{company}", letter.companyName || "your company");
    if (field === "opening") update({ openingParagraph: text });
    else if (field === "body") update({ bodyParagraph1: text });
    else update({ closingParagraph: text });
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
          <div className="flex border-b border-slate-200 dark:border-slate-700">
            {TABS.map((tab) => {
              const Icon = tab.icon;
              return (
                <button key={tab.id} onClick={() => setActiveTab(tab.id)}
                  className={`flex-1 flex flex-col items-center gap-1 py-3 text-xs font-medium transition-colors border-b-2 ${
                    activeTab === tab.id
                      ? "border-indigo-600 text-indigo-600 dark:text-indigo-400"
                      : "border-transparent text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Form content */}
          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            {activeTab === "sender" && (
              <>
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
