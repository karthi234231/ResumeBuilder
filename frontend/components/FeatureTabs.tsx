"use client";
import { useState } from "react";
import CompletenessScore from "@/components/CompletenessScore";
import ATSScorecard from "@/components/ATSScorecard";
import JDAnalysisPanel from "@/components/JDAnalysisPanel";
import ResumeHealthPanel from "@/components/ResumeHealthPanel";
import PlainTextExportPanel from "@/components/PlainTextExportPanel";
import ShareableResumePanel from "@/components/ShareableResumePanel";
import SkillsGapAnalyzer from "@/components/SkillsGapAnalyzer";
import { BarChart3, Shield, ClipboardList, Activity, Share2 } from "lucide-react";
import { ResumeData } from "@/types/resume";

// ─────────────────────────────────────────
// Types
// ─────────────────────────────────────────
type TabId = "score" | "ats" | "jd" | "health" | "export";

interface FeatureTabsProps {
  resume: ResumeData;
  onJumpToStep: (step: number) => void;
  senderName?: string;
  userSkills: string[];
}

// ─────────────────────────────────────────
// Tab definitions
// ─────────────────────────────────────────
const TABS: {
  id: TabId;
  label: string;
  Icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: "score",  label: "Score",    Icon: BarChart3 },
  { id: "ats",    label: "ATS",      Icon: Shield },
  { id: "jd",     label: "JD Match", Icon: ClipboardList },
  { id: "health", label: "Health",   Icon: Activity },
  { id: "export", label: "Export",   Icon: Share2 },
];

// ─────────────────────────────────────────
// Component
// ─────────────────────────────────────────
export default function FeatureTabs({
  resume,
  onJumpToStep,
  senderName,
  userSkills,
}: FeatureTabsProps) {
  const [activeTab, setActiveTab] = useState<TabId>("score");

  return (
    <div className="flex flex-col bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden">
      {/* Tab bar */}
      {/* A11Y-01: Added role="tablist" and per-button role="tab"/aria-selected/aria-controls */}
      <div role="tablist" aria-label="Resume analysis tools" className="flex border-b border-slate-200 dark:border-slate-700 overflow-x-auto scrollbar-none bg-white dark:bg-slate-800">
        {TABS.map(({ id, label, Icon }) => (
          <button
            key={id}
            role="tab"
            aria-selected={activeTab === id}
            aria-controls={`tabpanel-${id}`}
            id={`tab-${id}`}
            onClick={() => setActiveTab(id)}
            className={`flex items-center gap-1.5 px-3 py-2.5 text-xs font-medium transition-colors whitespace-nowrap border-b-2 ${
              activeTab === id
                ? "border-indigo-600 text-indigo-600 dark:text-indigo-400"
                : "border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-300"
            }`}
          >
            <Icon className="w-3.5 h-3.5" />
            {label}
          </button>
        ))}
      </div>

      {/* Tab content */}
      {/* A11Y-01: Added role="tabpanel"/id/aria-labelledby to panel container */}
      <div role="tabpanel" id={`tabpanel-${activeTab}`} aria-labelledby={`tab-${activeTab}`} className="overflow-y-auto max-h-[500px] scrollbar-none">
        {activeTab === "score" && <CompletenessScore />}

        {activeTab === "ats" && (
          <div className="space-y-0">
            <ATSScorecard />
            <div className="px-3 pb-3">
              <SkillsGapAnalyzer userSkills={userSkills} />
            </div>
          </div>
        )}

        {activeTab === "jd" && <JDAnalysisPanel resume={resume} />}

        {activeTab === "health" && (
          <ResumeHealthPanel resume={resume} onJumpToStep={onJumpToStep} />
        )}

        {activeTab === "export" && (
          <div className="space-y-3 p-3">
            <PlainTextExportPanel resume={resume} />
            <ShareableResumePanel resumeData={resume} senderName={senderName} />
          </div>
        )}
      </div>
    </div>
  );
}
