"use client";
import { useState, useEffect, useCallback, useRef } from "react";
import { useResumeStore } from "@/store/resumeStore";
import FormNavigation       from "@/components/FormNavigation";
import PersonalStep         from "@/components/steps/PersonalStep";
import SummaryStep          from "@/components/steps/SummaryStep";
import ExperienceStep       from "@/components/steps/ExperienceStep";
import EducationStep        from "@/components/steps/EducationStep";
import SkillsStep           from "@/components/steps/SkillsStep";
import ProjectsStep         from "@/components/steps/ProjectsStep";
import CertificationsStep   from "@/components/steps/CertificationsStep";
import AchievementsStep     from "@/components/steps/AchievementsStep";
import CustomSectionsStep   from "@/components/steps/CustomSectionsStep";
import TemplateGate         from "@/components/TemplateGate";
import LivePreview          from "@/components/LivePreview";
import CompletenessScore    from "@/components/CompletenessScore";
import ScoreBar             from "@/components/ScoreBar";
import SectionOrderPanel    from "@/components/SectionOrderPanel";
import ThemeToggle          from "@/components/ThemeToggle";
import AnonymousModeBadge   from "@/components/AnonymousModeBadge";
import BuilderSidebar       from "@/components/BuilderSidebar";
import FeatureTabs          from "@/components/FeatureTabs";
import { AnimatePresence, motion } from "framer-motion";
import { TEMPLATES, TemplateId, ResumeData } from "@/types/resume";
import {
  FileText, Upload, X, History, RefreshCcw, Download,
  Loader2, CheckCircle2, AlertCircle, Eye, Palette, ChevronDown,
  Undo2, Redo2, FileJson, FolderOpen, AlignJustify,
  LayoutDashboard, Mail, Brain, Menu, ChevronLeft, ChevronRight,
} from "lucide-react";

const API_URL_RAW    = process.env.NEXT_PUBLIC_API_URL;
const API_URL        = API_URL_RAW && API_URL_RAW.trim() ? API_URL_RAW.trim() : "http://localhost:8000";
const API_CONFIGURED = !!(API_URL_RAW && API_URL_RAW.trim());
// SEC-04: Warn loudly when NEXT_PUBLIC_API_URL is not set in a non-localhost environment
if (typeof window !== "undefined" && !API_CONFIGURED && !window.location.hostname.includes("localhost") && !window.location.hostname.includes("127.0.0.1")) {
  console.warn("[ResumeForge] NEXT_PUBLIC_API_URL is not configured. PDF generation and resume parsing will not work.");
}
const PDF_TIMEOUT_MS = 50_000;
const MAX_HISTORY    = 30;

// CQ-09: Shared utility for the blob → anchor → click → revoke pattern
function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

// BUG-06: Validate JSON backup structure before calling loadFromParsed to prevent
// malformed data from corrupting the store.
function isValidResumeShape(r: unknown): boolean {
  if (!r || typeof r !== "object") return false;
  const obj = r as Record<string, unknown>;
  if (obj.experience !== undefined && !Array.isArray(obj.experience)) return false;
  if (obj.education !== undefined && !Array.isArray(obj.education)) return false;
  if (obj.projects !== undefined && !Array.isArray(obj.projects)) return false;
  return true;
}

// ── Step → Component map ─────────────────────────────────────────────────────
// BUG-04: Use component references (not JSX elements) to avoid mounting all
// 9 step components on page load and running all their useEffects eagerly.
const STEP_COMPONENTS: Record<number, React.ComponentType> = {
  1: PersonalStep,
  2: SummaryStep,
  3: ExperienceStep,
  4: EducationStep,
  5: SkillsStep,
  6: ProjectsStep,
  7: CertificationsStep,
  8: AchievementsStep,
  9: CustomSectionsStep,
};

const STEP_NAMES: Record<number, string> = {
  1: "Personal", 2: "Summary", 3: "Experience", 4: "Education",
  5: "Skills",   6: "Projects", 7: "Certifications", 8: "Achievements", 9: "Custom",
};

// ── Custom undo/redo hook ────────────────────────────────────────────────────
function useResumeHistory(resume: ResumeData, setResume: (r: ResumeData) => void) {
  const pastRef   = useRef<string[]>([]);
  const futureRef = useRef<string[]>([]);
  const prevRef   = useRef<string>(JSON.stringify(resume));
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);

  useEffect(() => {
    const current = JSON.stringify(resume);
    if (current !== prevRef.current) {
      pastRef.current.push(prevRef.current);
      if (pastRef.current.length > MAX_HISTORY) pastRef.current.shift();
      futureRef.current = [];
      prevRef.current   = current;
      setCanUndo(true);
      setCanRedo(false);
    }
  }, [resume]);

  const undo = useCallback(() => {
    if (!pastRef.current.length) return;
    futureRef.current.push(JSON.stringify(resume));
    const prev = pastRef.current.pop()!;
    prevRef.current = prev;
    setResume(JSON.parse(prev) as ResumeData);
    setCanUndo(pastRef.current.length > 0);
    setCanRedo(true);
  }, [resume, setResume]);

  const redo = useCallback(() => {
    if (!futureRef.current.length) return;
    pastRef.current.push(JSON.stringify(resume));
    const next = futureRef.current.pop()!;
    prevRef.current = next;
    setResume(JSON.parse(next) as ResumeData);
    setCanUndo(true);
    setCanRedo(futureRef.current.length > 0);
  }, [resume, setResume]);

  return { undo, redo, canUndo, canRedo };
}

// ── Upload modal ─────────────────────────────────────────────────────────────
function UploadModal({
  onClose,
  onConfirmReplace,
}: {
  onClose: () => void;
  onConfirmReplace: (file: File) => void;
}) {
  const { resume } = useResumeStore();
  const hasData    = !!(resume.personal.name || resume.experience.length > 0);
  const [pending, setPending] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);

  // A11Y-02: Focus first button on open
  const modalRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const firstButton = modalRef.current?.querySelector("button") as HTMLElement;
    firstButton?.focus();
  }, []);

  // A11Y-02: Close on Escape key
  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", handleEsc);
    return () => window.removeEventListener("keydown", handleEsc);
  }, [onClose]);

  const handleFile = (file: File) => {
    if (!hasData) { onConfirmReplace(file); return; }
    setPending(file);
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const f = e.dataTransfer.files?.[0];
    if (f) handleFile(f);
  };

  if (pending) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
        <div className="card p-6 max-w-sm w-full animate-fade-in">
          <h3 className="font-semibold text-slate-900 dark:text-slate-100 mb-2">Replace existing data?</h3>
          <p className="text-sm text-slate-500 dark:text-slate-400 mb-5">
            Uploading <strong>{pending.name}</strong> will replace all your current resume data.
          </p>
          <div className="flex gap-3">
            <button onClick={() => onConfirmReplace(pending)} className="btn-primary flex-1">
              Yes, replace all
            </button>
            <button onClick={() => { setPending(null); onClose(); }} className="btn-secondary flex-1">
              Cancel
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="upload-modal-title"
        className="card p-6 max-w-md w-full animate-fade-in"
      >
        <div className="flex items-center justify-between mb-4">
          <h3 id="upload-modal-title" className="font-semibold text-slate-900 dark:text-slate-100">Import Existing Resume</h3>
          <button onClick={onClose} className="btn-ghost p-1.5" aria-label="Close"><X className="w-4 h-4" /></button>
        </div>
        <div
          onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          onClick={() => document.getElementById("resume-upload-input")?.click()}
          className={[
            "border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-all",
            dragging
              ? "border-indigo-400 bg-indigo-50 dark:bg-indigo-900/30"
              : "border-slate-200 dark:border-slate-600 hover:border-indigo-300 hover:bg-slate-50 dark:hover:bg-slate-700",
          ].join(" ")}
        >
          <Upload className="mx-auto w-10 h-10 text-indigo-400 mb-3" />
          <p className="font-semibold text-slate-700 dark:text-slate-200 mb-1">Drop your resume here</p>
          <p className="text-sm text-slate-400 dark:text-slate-500">
            or <span className="text-indigo-600 dark:text-indigo-400 underline">click to browse</span>
          </p>
          <p className="text-xs text-slate-400 dark:text-slate-500 mt-2">PDF or DOCX · Max 5 MB</p>
        </div>
        <input
          id="resume-upload-input"
          type="file"
          accept=".pdf,.docx,.doc"
          className="hidden"
          onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFile(f); }}
        />
        <p className="text-xs text-slate-400 dark:text-slate-500 text-center mt-3">
          All fields auto-fill from your resume — edit anything after.
        </p>
      </div>
    </div>
  );
}

// ── Template switcher popover ─────────────────────────────────────────────────
function TemplateSwitcher({
  current,
  onChange,
}: {
  current: TemplateId;
  onChange: (t: TemplateId) => void;
}) {
  const [open, setOpen] = useState(false);

  return (
    <div className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        className="btn-ghost text-xs py-1.5 px-2.5 gap-1.5 border border-slate-200 dark:border-slate-600"
      >
        <Palette className="w-3.5 h-3.5" />
        Template
        <ChevronDown className="w-3 h-3" />
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setOpen(false)} />
          <div className="absolute right-0 top-full mt-1.5 z-40 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700
                          rounded-xl shadow-xl p-2 w-56 animate-fade-in">
            {TEMPLATES.map((t) => (
              <button
                key={t.id}
                onClick={() => { onChange(t.id); setOpen(false); }}
                className={[
                  "w-full text-left flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm transition-colors",
                  current === t.id
                    ? "bg-indigo-50 dark:bg-indigo-900/40 text-indigo-700 dark:text-indigo-300 font-semibold"
                    : "hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300",
                ].join(" ")}
              >
                <div className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: t.accent }} />
                {t.name}
                {current === t.id && <CheckCircle2 className="w-3.5 h-3.5 ml-auto text-indigo-600" />}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

// ── Main builder page ─────────────────────────────────────────────────────────
export default function BuilderPage() {
  const {
    currentStep, resume, template, isGenerating, error,
    setGenerating, setError, loadFromParsed,
    sessionRestored, dismissSessionRestore, resetAll,
    templateSelected, setTemplateSelected, setTemplate,
    setResume, setAnonymous, setStep,
  } = useResumeStore();

  const { undo, redo, canUndo, canRedo } = useResumeHistory(resume, setResume);

  // Rehydrate from localStorage
  useEffect(() => {
    useResumeStore.persist.rehydrate();
  }, []);

  // Global undo/redo keyboard shortcut
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.altKey) {
        if (e.key === "z" && !e.shiftKey) { e.preventDefault(); undo(); }
        if ((e.key === "y") || (e.key === "z" && e.shiftKey)) { e.preventDefault(); redo(); }
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [undo, redo]);

  const [showSidebar,        setShowSidebar]        = useState(false);
  const [showUploadModal,    setShowUploadModal]     = useState(false);
  const [showMobilePreview,  setShowMobilePreview]   = useState(false);
  const [uploadStatus,       setUploadStatus]        = useState<"idle"|"parsing"|"filling"|"done"|"error">("idle");
  const [uploadError,        setUploadError]         = useState("");
  const [fillStages,         setFillStages]          = useState<{label: string; count?: number; done: boolean}[]>([]);
  const [parseConfidence,    setParseConfidence]     = useState<number | null>(null);
  const [retryCount,         setRetryCount]          = useState(0);
  const [pdfFailCount,       setPdfFailCount]        = useState(0);
  const [retryCountdown,     setRetryCountdown]      = useState(0);
  const retryTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const [showOrderPanel,     setShowOrderPanel]      = useState(false);
  const [jsonImportStatus,   setJsonImportStatus]    = useState<"idle"|"done"|"error">("idle");
  const [stepDirection,      setStepDirection]       = useState(0); // 1 = forward, -1 = backward
  const [isOnline,           setIsOnline]            = useState(true);

  const jsonInputRef = useRef<HTMLInputElement>(null);
  // BUG-01: Ref to always hold the latest handleGenerate to avoid stale closure in retry
  const handleGenerateRef = useRef<() => void>(() => {});
  // A11Y-12: Ref for the mobile preview close button — focus it when sheet opens
  const mobilePreviewCloseRef = useRef<HTMLButtonElement>(null);

  // Warn before leaving
  useEffect(() => {
    const hasData = !!(resume.personal.name || resume.experience.length > 0);
    if (!hasData) return;
    const onUnload = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", onUnload);
    return () => window.removeEventListener("beforeunload", onUnload);
  }, [resume]);

  // Offline detection
  useEffect(() => {
    setIsOnline(navigator.onLine);
    const goOnline  = () => setIsOnline(true);
    const goOffline = () => setIsOnline(false);
    window.addEventListener("online",  goOnline);
    window.addEventListener("offline", goOffline);
    return () => {
      window.removeEventListener("online",  goOnline);
      window.removeEventListener("offline", goOffline);
    };
  }, []);

  // BUG-09: Clear retry interval on component unmount to prevent state updates
  // on an unmounted component and memory leaks.
  useEffect(() => {
    return () => {
      if (retryTimerRef.current) clearInterval(retryTimerRef.current);
    };
  }, []);

  // A11Y-12: Focus the close button when mobile preview sheet opens
  useEffect(() => {
    if (showMobilePreview) {
      setTimeout(() => mobilePreviewCloseRef.current?.focus(), 50);
    }
  }, [showMobilePreview]);

  // A11Y-12: Close mobile preview sheet on Escape key
  useEffect(() => {
    if (!showMobilePreview) return;
    const handler = (e: KeyboardEvent) => { if (e.key === "Escape") setShowMobilePreview(false); };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [showMobilePreview]);

  // Custom event: open JSON import from TemplateGate "Load backup" link
  useEffect(() => {
    const handler = () => jsonInputRef.current?.click();
    window.addEventListener("resumeforge:open-json-import", handler);
    return () => window.removeEventListener("resumeforge:open-json-import", handler);
  }, []);

  // Navigate with direction tracking (for step animations)
  const navigateToStep = useCallback((newStep: number) => {
    setStepDirection(newStep > currentStep ? 1 : -1);
    setStep(newStep);
  }, [currentStep, setStep]);

  // ── Progressive fill animation helper ──
  const runProgressiveFill = useCallback(async (data: Record<string, unknown>) => {
    const delay = (ms: number) => new Promise(res => setTimeout(res, ms));

    const stages = [
      { key: "personal",       label: "Personal info" },
      { key: "summary",        label: "Professional summary" },
      { key: "experience",     label: "Work experience",   count: (data.experience as unknown[])?.length },
      { key: "education",      label: "Education",          count: (data.education  as unknown[])?.length },
      { key: "skills",         label: "Skills" },
      { key: "projects",       label: "Projects",           count: (data.projects as unknown[])?.length },
      { key: "certifications", label: "Certifications",     count: (data.certifications as unknown[])?.length },
    ].filter(s => {
      const v = data[s.key];
      if (Array.isArray(v)) return v.length > 0;
      if (typeof v === "object" && v !== null) return Object.values(v as Record<string, unknown>).some(Boolean);
      return typeof v === "string" ? v.length > 0 : false;
    });

    setFillStages(stages.map(s => ({ label: s.label, count: s.count, done: false })));
    setUploadStatus("filling");

    for (let i = 0; i < stages.length; i++) {
      await delay(i === 0 ? 150 : 200);
      setFillStages(prev => prev.map((s, idx) => idx === i ? { ...s, done: true } : s));
    }

    await delay(200);

    const { _confidence, ...resumeData } = data as Record<string, unknown>;
    if (_confidence && typeof (_confidence as Record<string, number>).overall === "number") {
      setParseConfidence(Math.round((_confidence as Record<string, number>).overall * 100));
    }

    loadFromParsed(resumeData as Parameters<typeof loadFromParsed>[0]);
    setUploadStatus("done");
    setTimeout(() => {
      setUploadStatus("idle");
      setFillStages([]);
      setParseConfidence(null);
    }, 4000);
  }, [loadFromParsed]);

  // ── File upload handler ──
  const handleUploadFile = useCallback(async (file: File) => {
    // BUG-10: Validate file size and type before uploading to prevent
    // sending large or invalid files to the backend.
    const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB
    const ALLOWED_TYPES = [
      "application/pdf",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "application/msword",
    ];
    if (file.size > MAX_FILE_SIZE) {
      setUploadStatus("error");
      setUploadError("File too large. Maximum size is 5MB.");
      setShowUploadModal(false);
      return;
    }
    const ext = file.name.toLowerCase();
    if (
      !ALLOWED_TYPES.includes(file.type) &&
      !ext.endsWith(".pdf") &&
      !ext.endsWith(".docx") &&
      !ext.endsWith(".doc")
    ) {
      setUploadStatus("error");
      setUploadError("Invalid file type. Please upload a PDF or DOCX file.");
      setShowUploadModal(false);
      return;
    }
    setShowUploadModal(false);
    setUploadStatus("parsing");
    setUploadError("");
    const form = new FormData();
    form.append("file", file);
    try {
      const res  = await fetch(`${API_URL}/api/parse-resume`, { method: "POST", body: form });
      const json = await res.json();
      if (!res.ok) throw new Error(json.detail || `Server error ${res.status}`);
      await runProgressiveFill(json.data);
    } catch (err) {
      setUploadStatus("error");
      setUploadError(err instanceof Error ? err.message : "Upload failed");
    }
  }, [runProgressiveFill]);

  // ── Auto-retry countdown helper ──
  const startRetryCountdown = useCallback((seconds: number, onFire: () => void) => {
    if (retryTimerRef.current) clearInterval(retryTimerRef.current);
    setRetryCountdown(seconds);
    retryTimerRef.current = setInterval(() => {
      setRetryCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(retryTimerRef.current!);
          retryTimerRef.current = null;
          onFire();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  }, []);

  // ── PDF download handler ──
  const handleGenerate = useCallback(async () => {
    if (retryTimerRef.current) { clearInterval(retryTimerRef.current); retryTimerRef.current = null; }
    setRetryCountdown(0);
    setError(null);
    setGenerating(true);

    if (!API_CONFIGURED && typeof window !== "undefined" && !window.location.hostname.includes("localhost")) {
      setGenerating(false);
      setError("__no_backend__");
      return;
    }

    const controller = new AbortController();
    const timeout    = setTimeout(() => controller.abort(), PDF_TIMEOUT_MS);
    try {
      const res = await fetch(`${API_URL}/api/generate-pdf`, {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({ resume, template }),
        signal:  controller.signal,
      });
      clearTimeout(timeout);
      if (!res.ok) {
        const err = await res.json().catch(() => ({ detail: "Unknown error" }));
        throw new Error(err.detail || `Server error: ${res.status}`);
      }
      const blob = await res.blob();
      const today = new Date().toISOString().slice(0, 10);
      downloadBlob(blob, `resume_${(resume.personal.name || "resume").replace(/\s+/g, "_")}_${template}_${today}.pdf`);
      setRetryCount(0);
      setPdfFailCount(0);
    } catch (err) {
      clearTimeout(timeout);
      const isTimeout = (err as Error).name === "AbortError";
      const newFailCount = pdfFailCount + 1;
      setPdfFailCount(newFailCount);
      if (isTimeout) {
        setError("__timeout__");
        setRetryCount((r) => r + 1);
        // BUG-01: Use a ref so the retry callback always calls the latest
        // version of handleGenerate, preventing a stale closure retry loop.
        startRetryCountdown(3, () => {
          setError(null);
          handleGenerateRef.current();
        });
      } else {
        setError(err instanceof Error ? err.message : "Something went wrong.");
      }
    } finally {
      setGenerating(false);
    }
  }, [resume, template, setError, setGenerating, pdfFailCount, startRetryCountdown]);

  // BUG-01: Keep the ref current so retry callbacks always call the latest version
  useEffect(() => { handleGenerateRef.current = handleGenerate; }, [handleGenerate]);

  // ── DOCX download ──
  const [isDownloadingDocx, setDownloadingDocx] = useState(false);
  const handleDownloadDOCX = useCallback(async () => {
    setDownloadingDocx(true);
    try {
      const res = await fetch(`${API_URL}/api/export/docx`, {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({ resume }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({ detail: "Unknown error" }));
        throw new Error(err.detail || `Server error: ${res.status}`);
      }
      const blob = await res.blob();
      const today = new Date().toISOString().slice(0, 10);
      downloadBlob(blob, `resume_${(resume.personal.name || "resume").replace(/\s+/g, "_")}_${today}.docx`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "DOCX export failed.");
    } finally {
      setDownloadingDocx(false);
    }
  }, [resume, setError]);

  // ── JSON export ──
  const handleExportJSON = useCallback(() => {
    const { sectionOrder, styles } = useResumeStore.getState();
    const payload = { resume, template, sectionOrder, styles };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement("a");
    a.href     = url;
    a.download = `resumeforge_${(resume.personal.name || "backup").replace(/\s+/g, "_")}_${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }, [resume, template]);

  // ── JSON import ──
  const handleImportJSON = useCallback((file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const raw = e.target?.result;
        if (typeof raw !== "string") throw new Error("Invalid file");
        const parsed = JSON.parse(raw);
        if (parsed.resume) {
          if (!isValidResumeShape(parsed.resume)) throw new Error("Invalid backup structure");
          loadFromParsed(parsed.resume);
          if (parsed.template)      useResumeStore.setState({ template:     parsed.template });
          if (parsed.sectionOrder)  useResumeStore.setState({ sectionOrder: parsed.sectionOrder });
          if (parsed.styles)        useResumeStore.setState({ styles:       parsed.styles });
        } else {
          if (!isValidResumeShape(parsed)) throw new Error("Invalid backup structure");
          loadFromParsed(parsed);
        }
        setJsonImportStatus("done");
        setTimeout(() => setJsonImportStatus("idle"), 4000);
      } catch {
        setJsonImportStatus("error");
        setTimeout(() => setJsonImportStatus("idle"), 4000);
      }
    };
    reader.readAsText(file);
  }, [loadFromParsed]);

  // ── User skills for FeatureTabs ──
  const userSkills = [
    ...(resume.skills.languages ?? []),
    ...(resume.skills.frameworks ?? []),
    ...(resume.skills.tools ?? []),
    ...(resume.skills.databases ?? []),
    ...(resume.skills.cloud ?? []),
  ];

  // ── Template gate ──
  if (!templateSelected) {
    return (
      <>
        <TemplateGate onUpload={() => { setShowUploadModal(true); }} />
        {showUploadModal && (
          <UploadModal
            onClose={() => setShowUploadModal(false)}
            onConfirmReplace={handleUploadFile}
          />
        )}
      </>
    );
  }

  // ── Rendered JSX ─────────────────────────────────────────────────────────────
  return (
    <div className="h-screen flex overflow-hidden bg-slate-100 dark:bg-slate-900">

      {/* ── Parsing overlay ── */}
      {(uploadStatus === "parsing" || uploadStatus === "filling") && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
          <div className="card p-8 flex flex-col items-center gap-4 animate-fade-in min-w-[260px]">
            {uploadStatus === "parsing" ? (
              <>
                <Loader2 className="w-10 h-10 text-indigo-600 animate-spin" />
                <div className="text-center">
                  <p className="font-semibold text-slate-900 dark:text-slate-100">Analysing your resume…</p>
                  <p className="text-sm text-slate-400 dark:text-slate-500 mt-1">Extracting your details from the file</p>
                </div>
              </>
            ) : (
              <>
                <div className="text-center">
                  <p className="font-semibold text-slate-900 dark:text-slate-100">Filling your resume…</p>
                  <p className="text-sm text-slate-400 dark:text-slate-500 mt-1">Populating each section</p>
                </div>
                {fillStages.length > 0 && (
                  <div className="w-full space-y-1.5">
                    {fillStages.map((stage, i) => (
                      <div key={i} className="flex items-center gap-2 text-sm">
                        {stage.done ? (
                          <svg className="w-4 h-4 text-emerald-500 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                          </svg>
                        ) : (
                          <div className="w-4 h-4 border-2 border-indigo-400 border-t-transparent rounded-full animate-spin flex-shrink-0" />
                        )}
                        <span className={stage.done ? "text-slate-700 dark:text-slate-300" : "text-slate-400 dark:text-slate-500"}>
                          {stage.label}
                          {stage.count != null && stage.count > 0 && (
                            <span className="ml-1 text-xs text-slate-400 dark:text-slate-500">({stage.count})</span>
                          )}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* ── Upload modal ── */}
      {showUploadModal && (
        <UploadModal
          onClose={() => setShowUploadModal(false)}
          onConfirmReplace={handleUploadFile}
        />
      )}

      {/* ── JSON import hidden input ── */}
      <input
        ref={jsonInputRef}
        type="file"
        accept=".json"
        className="hidden"
        onChange={(e) => { const f = e.target.files?.[0]; if (f) handleImportJSON(f); e.target.value = ""; }}
      />

      {/* ── Mobile preview sheet ── */}
      {showMobilePreview && (
        <div className="xl:hidden fixed inset-0 z-50 flex flex-col bg-slate-900/80">
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Resume Preview"
            className="flex flex-col flex-1 overflow-hidden"
          >
          <div className="flex items-center justify-between px-4 py-3 bg-white dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 shrink-0">
            <p className="font-semibold text-slate-900 dark:text-slate-100 text-sm">Resume Preview</p>
            <button
              ref={mobilePreviewCloseRef}
              onClick={() => setShowMobilePreview(false)}
              className="btn-ghost p-1.5"
              aria-label="Close preview"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto bg-slate-100 dark:bg-slate-900 p-4">
            <LivePreview resume={resume} template={template} />
          </div>
          <div className="bg-white dark:bg-slate-800 border-t border-slate-200 dark:border-slate-700 p-4 shrink-0 space-y-2">
            <button
              onClick={() => { setShowMobilePreview(false); setTimeout(handleGenerate, 100); }}
              disabled={isGenerating || !isOnline}
              className="btn-success w-full"
            >
              {isGenerating
                ? <><Loader2 className="w-4 h-4 animate-spin" /> Generating…</>
                : <><Download className="w-4 h-4" /> Download PDF</>
              }
            </button>
            <button
              onClick={() => { setShowMobilePreview(false); setTimeout(handleDownloadDOCX, 100); }}
              disabled={isDownloadingDocx || !isOnline}
              className="btn-secondary w-full text-sm"
            >
              {isDownloadingDocx
                ? <><Loader2 className="w-4 h-4 animate-spin" /> Exporting…</>
                : <><FileText className="w-4 h-4" /> Download DOCX</>
              }
            </button>
          </div>
          </div>
        </div>
      )}

      {/* ── Collapsible sidebar (desktop persistent + mobile drawer) ── */}
      <BuilderSidebar
        isOpen={showSidebar}
        onClose={() => setShowSidebar(false)}
        onImport={() => setShowUploadModal(true)}
        onDownloadPDF={handleGenerate}
        onDownloadDOCX={handleDownloadDOCX}
        onExportJSON={handleExportJSON}
        onImportJSON={() => jsonInputRef.current?.click()}
        isGenerating={isGenerating}
        isDownloadingDocx={isDownloadingDocx}
      />

      {/* ── Main content area ── */}
      <div className="flex-1 flex overflow-hidden min-w-0">

        {/* ────── FORM PANEL ────── */}
        <div className="flex-1 flex flex-col overflow-hidden bg-white dark:bg-slate-800 border-r border-slate-200 dark:border-slate-700 min-w-0">

          {/* Mobile topbar */}
          <div className="lg:hidden flex items-center justify-between h-14 px-3 border-b border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 shrink-0">
            <button
              onClick={() => setShowSidebar(true)}
              className="btn-ghost p-2"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-1.5 min-w-0">
              <div className="w-5 h-5 rounded bg-indigo-600 flex items-center justify-center shrink-0">
                <FileText className="w-3 h-3 text-white" />
              </div>
              <span className="font-semibold text-slate-900 dark:text-slate-100 text-sm truncate">
                {STEP_NAMES[currentStep] ?? "Builder"}
              </span>
            </div>
            <button
              onClick={handleGenerate}
              disabled={isGenerating}
              className="btn-success text-xs py-1.5 px-3 gap-1 shrink-0"
            >
              {isGenerating
                ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
                : <><Download className="w-3 h-3" /> PDF</>
              }
            </button>
          </div>

          {/* Desktop utility bar */}
          <div className="hidden lg:flex items-center justify-between h-11 px-3 border-b border-slate-100 dark:border-slate-700 bg-white dark:bg-slate-800 shrink-0">
            {/* MISSING-02/03: These routes don't exist yet — use disabled buttons to prevent 404s */}
            <nav className="flex items-center gap-0.5">
              <button
                title="Dashboard — coming soon"
                className="btn-ghost text-xs py-1.5 px-2 gap-1 opacity-50 cursor-not-allowed"
                disabled
              >
                <LayoutDashboard className="w-3.5 h-3.5" />
                <span className="hidden xl:inline">Dashboard</span>
              </button>
              <button
                title="Cover Letter — coming soon"
                className="btn-ghost text-xs py-1.5 px-2 gap-1 opacity-50 cursor-not-allowed"
                disabled
              >
                <Mail className="w-3.5 h-3.5" />
                <span className="hidden xl:inline">Cover Letter</span>
              </button>
              <button
                title="Interview Prep — coming soon"
                className="btn-ghost text-xs py-1.5 px-2 gap-1 opacity-50 cursor-not-allowed"
                disabled
              >
                <Brain className="w-3.5 h-3.5" />
                <span className="hidden xl:inline">Interview</span>
              </button>
            </nav>
            <div className="flex items-center gap-1">
              <button
                onClick={undo}
                disabled={!canUndo}
                className="btn-ghost text-xs py-1.5 px-2 disabled:opacity-30 disabled:cursor-not-allowed"
                title="Undo (Ctrl+Z)"
                aria-label="Undo"
              >
                <Undo2 className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={redo}
                disabled={!canRedo}
                className="btn-ghost text-xs py-1.5 px-2 disabled:opacity-30 disabled:cursor-not-allowed"
                title="Redo (Ctrl+Y)"
                aria-label="Redo"
              >
                <Redo2 className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={handleExportJSON}
                className="btn-ghost text-xs py-1.5 px-2"
                title="Export as JSON backup"
                aria-label="Export JSON backup"
              >
                <FileJson className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => jsonInputRef.current?.click()}
                className="btn-ghost text-xs py-1.5 px-2"
                title="Import JSON backup"
                aria-label="Import JSON backup"
              >
                <FolderOpen className="w-3.5 h-3.5" />
              </button>
              <AnonymousModeBadge
                isAnonymous={resume.isAnonymous ?? false}
                onToggle={() => setAnonymous(!(resume.isAnonymous ?? false))}
              />
              <ThemeToggle />
              {!isOnline && (
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400 border border-red-200 dark:border-red-700">
                  Offline
                </span>
              )}
            </div>
          </div>

          {/* Desktop step stepper */}
          <div className="hidden lg:flex items-center gap-0 border-b border-slate-100 dark:border-slate-700 bg-white dark:bg-slate-800 overflow-x-auto scrollbar-none shrink-0">
            {Object.entries(STEP_NAMES).map(([idStr, name]) => {
              const id = Number(idStr);
              const isActive = id === currentStep;
              const isCompleted = id < currentStep;
              return (
                <button
                  key={id}
                  onClick={() => navigateToStep(id)}
                  aria-current={isActive ? "step" : undefined}
                  className={[
                    "flex items-center gap-1.5 px-3 py-2 text-xs font-medium whitespace-nowrap border-b-2 transition-all duration-150 shrink-0",
                    isActive
                      ? "border-indigo-600 text-indigo-600 dark:text-indigo-400 bg-indigo-50/50 dark:bg-indigo-900/20"
                      : isCompleted
                      ? "border-transparent text-emerald-600 dark:text-emerald-400 hover:bg-slate-50 dark:hover:bg-slate-700/50"
                      : "border-transparent text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700/50",
                  ].join(" ")}
                >
                  {isCompleted ? (
                    <CheckCircle2 className="w-3 h-3 shrink-0" />
                  ) : isActive ? (
                    <span className="w-3 h-3 rounded-full bg-indigo-600 dark:bg-indigo-400 shrink-0" />
                  ) : (
                    <span className="w-3 h-3 rounded-full border border-slate-300 dark:border-slate-600 shrink-0" />
                  )}
                  {name}
                </button>
              );
            })}
          </div>

          {/* Live score bar */}
          <ScoreBar />

          {/* Completeness score */}
          <CompletenessScore />

          {/* Banners */}
          <div className="px-4 pt-2 space-y-2 shrink-0">
            {sessionRestored && (
              <div role="status" aria-live="polite" className="flex items-center justify-between gap-3 rounded-xl border border-indigo-200
                              dark:border-indigo-700 bg-indigo-50 dark:bg-indigo-900/30 px-3 py-2.5 animate-slide-down">
                <div className="flex items-center gap-2">
                  <History className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                  <p className="text-xs text-indigo-700 dark:text-indigo-300">
                    <strong>Session restored.</strong> Your previous data is loaded.
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => { resetAll(); dismissSessionRestore(); }}
                    className="text-xs text-indigo-500 dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-200 underline"
                  >
                    Start fresh
                  </button>
                  <button onClick={dismissSessionRestore} className="text-slate-400 hover:text-slate-600 dark:text-slate-500 dark:hover:text-slate-300">
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {uploadStatus === "done" && (
              <div role="status" aria-live="polite" className="flex items-start gap-2 rounded-xl border border-emerald-200 dark:border-emerald-700
                              bg-emerald-50 dark:bg-emerald-900/30 px-3 py-2.5 animate-slide-down">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                <div className="flex-1 min-w-0">
                  <p className="text-xs text-emerald-700 dark:text-emerald-300">
                    <strong>Resume imported!</strong> Review and edit below.
                  </p>
                  {parseConfidence !== null && (
                    <div className="mt-2 flex items-center gap-1.5">
                      <span className="text-xs text-slate-500 dark:text-slate-400">Parse quality:</span>
                      <span className={`text-xs font-semibold px-1.5 py-0.5 rounded ${
                        parseConfidence >= 80 ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400"
                        : parseConfidence >= 60 ? "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400"
                        : "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400"
                      }`}>
                        {parseConfidence}%
                      </span>
                    </div>
                  )}
                </div>
                <button onClick={() => setUploadStatus("idle")}
                  aria-label="Dismiss"
                  className="text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300 shrink-0">
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            {uploadStatus === "error" && (
              <div role="alert" className="flex items-center gap-2 rounded-xl border border-red-200 dark:border-red-700
                              bg-red-50 dark:bg-red-900/30 px-3 py-2.5 animate-slide-down">
                <AlertCircle className="w-4 h-4 text-red-500 dark:text-red-400 shrink-0" />
                <p className="text-xs text-red-700 dark:text-red-300 flex-1">
                  <strong>Import failed:</strong> {uploadError}
                </p>
                <button onClick={() => setUploadStatus("idle")}
                  aria-label="Dismiss"
                  className="text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300 shrink-0">
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            {jsonImportStatus === "done" && (
              <div role="status" aria-live="polite" className="flex items-center gap-2 rounded-xl border border-emerald-200 dark:border-emerald-700
                              bg-emerald-50 dark:bg-emerald-900/30 px-3 py-2.5 animate-slide-down">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <p className="text-xs text-emerald-700 dark:text-emerald-300 flex-1">
                  <strong>Backup restored!</strong> All data loaded from JSON.
                </p>
                <button onClick={() => setJsonImportStatus("idle")}
                  aria-label="Dismiss"
                  className="text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300 shrink-0">
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            {jsonImportStatus === "error" && (
              <div role="alert" className="flex items-center gap-2 rounded-xl border border-red-200 dark:border-red-700
                              bg-red-50 dark:bg-red-900/30 px-3 py-2.5 animate-slide-down">
                <AlertCircle className="w-4 h-4 text-red-500 dark:text-red-400 shrink-0" />
                <p className="text-xs text-red-700 dark:text-red-300 flex-1">
                  <strong>JSON import failed.</strong> Make sure it is a ResumeForge backup file.
                </p>
                <button onClick={() => setJsonImportStatus("idle")}
                  aria-label="Dismiss"
                  className="text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300 shrink-0">
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            {/* ── No-backend error ── */}
            {error === "__no_backend__" && (
              <div role="alert" className="flex items-start gap-2 rounded-xl border border-amber-200 dark:border-amber-700
                              bg-amber-50 dark:bg-amber-900/30 px-3 py-2.5 animate-slide-down">
                <AlertCircle className="w-4 h-4 text-amber-500 dark:text-amber-400 shrink-0 mt-0.5" />
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-semibold text-amber-700 dark:text-amber-300">PDF generation requires the backend server</p>
                  <p className="text-xs text-amber-600 dark:text-amber-400 mt-0.5">
                    If you&apos;re using the hosted version, the server may be starting up (free tier). Try again in 30 seconds.
                  </p>
                </div>
                <button
                  onClick={() => { setError(null); handleGenerate(); }}
                  className="text-xs text-amber-700 dark:text-amber-300 font-medium hover:underline flex items-center gap-1 shrink-0"
                >
                  <RefreshCcw className="w-3 h-3" /> Retry
                </button>
                <button onClick={() => setError(null)}
                  aria-label="Dismiss"
                  className="text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300 shrink-0">
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            {/* ── Generic PDF error ── */}
            {error && error !== "__timeout__" && error !== "__no_backend__" && (
              <div role="alert" className="flex items-start gap-2 rounded-xl border border-red-200 dark:border-red-700
                              bg-red-50 dark:bg-red-900/30 px-3 py-2.5 animate-slide-down">
                <AlertCircle className="w-4 h-4 text-red-500 dark:text-red-400 shrink-0 mt-0.5" />
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-semibold text-red-700 dark:text-red-300">PDF generation failed</p>
                  <p className="text-xs text-red-600 dark:text-red-400 mt-0.5">{error}</p>
                  {pdfFailCount >= 2 && (
                    <p className="text-xs text-red-500 dark:text-red-400 mt-1">
                      Having trouble? Use the <strong>Export</strong> tab in the preview panel as an ATS-safe alternative.
                    </p>
                  )}
                </div>
                <button onClick={handleGenerate}
                  className="text-xs text-red-600 dark:text-red-400 font-medium hover:underline flex items-center gap-1 shrink-0">
                  <RefreshCcw className="w-3 h-3" /> Retry
                </button>
                <button onClick={() => setError(null)}
                  aria-label="Dismiss"
                  className="text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300 shrink-0">
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            {/* ── Timeout / server cold-start error ── */}
            {error === "__timeout__" && (
              <div role="alert" className="flex items-start gap-2 rounded-xl border border-amber-200 dark:border-amber-700
                              bg-amber-50 dark:bg-amber-900/30 px-3 py-2.5 animate-slide-down">
                <AlertCircle className="w-4 h-4 text-amber-500 dark:text-amber-400 shrink-0 mt-0.5" />
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-semibold text-amber-700 dark:text-amber-300">Server is warming up (~30s)</p>
                  <p className="text-xs text-amber-600 dark:text-amber-400 mt-0.5">
                    {retryCountdown > 0
                      ? `Auto-retrying in ${retryCountdown}s… (${retryCount} attempt${retryCount !== 1 ? "s" : ""})`
                      : "The free server auto-sleeps. Please retry in a moment."}
                  </p>
                  {pdfFailCount >= 2 && (
                    <p className="text-xs text-amber-600 dark:text-amber-400 mt-1">
                      Still failing? Try the <strong>Export</strong> tab in the preview panel as a fallback.
                    </p>
                  )}
                </div>
                {retryCountdown === 0 && (
                  <button
                    onClick={() => { setError(null); setRetryCount((r) => r + 1); handleGenerate(); }}
                    className="text-xs text-amber-700 dark:text-amber-300 font-medium hover:underline flex items-center gap-1 shrink-0"
                  >
                    <RefreshCcw className="w-3 h-3" /> Retry{retryCount > 0 ? ` (${retryCount})` : ""}
                  </button>
                )}
                {retryCountdown > 0 && (
                  <span className="text-xs text-amber-600 dark:text-amber-400 font-mono shrink-0">{retryCountdown}s</span>
                )}
                <button onClick={() => { setError(null); setRetryCountdown(0); if (retryTimerRef.current) { clearInterval(retryTimerRef.current); retryTimerRef.current = null; } }}
                  aria-label="Dismiss"
                  className="text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300 shrink-0">
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>

          {/* Scrollable form content */}
          {/* prefers-reduced-motion is handled by Framer Motion automatically */}
          <div className="flex-1 overflow-y-auto px-4 pb-6">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={currentStep}
                className="py-4"
                initial={{ x: stepDirection * 30, opacity: 0 }}
                animate={{ x: 0, opacity: 1 }}
                exit={{ x: stepDirection * -30, opacity: 0 }}
                transition={{ duration: 0.18, ease: "easeOut" }}
              >
                {(() => {
                  const StepComponent = STEP_COMPONENTS[currentStep];
                  return StepComponent ? <StepComponent /> : (
                    <div className="empty-state">
                      <p className="font-medium text-slate-500">Step {currentStep} not found</p>
                    </div>
                  );
                })()}
                <FormNavigation />
              </motion.div>
            </AnimatePresence>
          </div>

          {/* Mobile sticky bottom nav */}
          <div className="lg:hidden flex items-center justify-between h-14 px-3 border-t border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 shrink-0">
            {/* Back button */}
            <button
              onClick={() => navigateToStep(Math.max(1, currentStep - 1))}
              disabled={currentStep <= 1}
              className="btn-ghost text-xs py-2 px-3 gap-1.5 disabled:opacity-30 disabled:cursor-not-allowed"
            >
              <ChevronLeft className="w-4 h-4" />
              Back
            </button>

            {/* Progress dots */}
            <div className="flex items-center gap-1.5">
              {Array.from({ length: 9 }, (_, i) => {
                const step = i + 1;
                const isCompleted = step < currentStep;
                const isActive = step === currentStep;
                return (
                  <button
                    key={step}
                    onClick={() => navigateToStep(step)}
                    title={STEP_NAMES[step]}
                    className={`rounded-full transition-all duration-150 ${
                      isActive
                        ? "w-3 h-3 bg-indigo-600"
                        : isCompleted
                        ? "w-2 h-2 bg-indigo-400"
                        : "w-2 h-2 bg-slate-300 dark:bg-slate-600"
                    }`}
                  />
                );
              })}
            </div>

            {/* Next / Preview on last step */}
            {currentStep < 9 ? (
              <button
                onClick={() => navigateToStep(Math.min(9, currentStep + 1))}
                className="btn-primary text-xs py-2 px-3 gap-1.5"
              >
                Next
                <ChevronRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                onClick={() => setShowMobilePreview(true)}
                className="btn-success text-xs py-2 px-3 gap-1.5"
              >
                <Eye className="w-3.5 h-3.5" />
                Preview
              </button>
            )}
          </div>
        </div>

        {/* ────── RIGHT: Live preview + feature tabs (xl desktop only) ────── */}
        <div className="hidden xl:flex flex-col w-[420px] bg-slate-50 dark:bg-slate-900 overflow-hidden shrink-0">

          {/* Preview panel header */}
          <div className="flex items-center justify-between px-4 py-2.5 border-b border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 shrink-0">
            <div className="flex items-center gap-2">
              <div
                className="w-3 h-3 rounded-full"
                style={{ backgroundColor: TEMPLATES.find((t) => t.id === template)?.accent ?? "#4f46e5" }}
              />
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                {TEMPLATES.find((t) => t.id === template)?.name} Template
              </span>
              <span className="text-[10px] text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-900/30 px-1.5 py-0.5 rounded-full font-semibold">
                Live
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              {/* Section order */}
              <div className="relative">
                <button
                  onClick={() => setShowOrderPanel((v) => !v)}
                  className={`btn-ghost text-xs py-1.5 px-2.5 gap-1.5 border ${
                    showOrderPanel
                      ? "border-indigo-300 dark:border-indigo-600 bg-indigo-50 dark:bg-indigo-900/40 text-indigo-700 dark:text-indigo-300"
                      : "border-slate-200 dark:border-slate-600"
                  }`}
                  title="Reorder sections"
                >
                  <AlignJustify className="w-3.5 h-3.5" />
                  Order
                </button>
                {showOrderPanel && (
                  <>
                    <div className="fixed inset-0 z-30" onClick={() => setShowOrderPanel(false)} />
                    <div className="relative z-40">
                      <SectionOrderPanel onClose={() => setShowOrderPanel(false)} />
                    </div>
                  </>
                )}
              </div>

              <TemplateSwitcher
                current={template}
                onChange={(t) => setTemplate(t as TemplateId)}
              />

              <button
                onClick={handleGenerate}
                disabled={isGenerating || !isOnline}
                className="btn-success text-xs py-1.5 px-3 gap-1.5 shrink-0"
                title={!isOnline ? "Offline — cannot generate PDF" : "Download PDF"}
              >
                {isGenerating
                  ? <><Loader2 className="w-3.5 h-3.5 animate-spin" /> Generating…</>
                  : <><Download className="w-3.5 h-3.5" /> Download PDF</>
                }
              </button>
            </div>
          </div>

          {/* Scrollable: preview + feature tabs */}
          <div className="flex-1 overflow-y-auto scrollbar-none">
            <div className="p-4">
              <LivePreview resume={resume} template={template} />
            </div>
            <div className="px-4 pb-4">
              <FeatureTabs
                resume={resume}
                onJumpToStep={(step) => setStep(step)}
                senderName={resume.personal.name}
                userSkills={userSkills}
              />
            </div>
          </div>
        </div>

      </div>

      <p className="hidden xl:block absolute bottom-2 left-0 right-0 text-center text-[10px]
                   text-slate-400 dark:text-slate-600 pointer-events-none">
        Data auto-saved locally · Ctrl+Z undo · Ctrl+Y redo
      </p>
    </div>
  );
}
