"use client";
import { useState, useEffect, useCallback } from "react";
import { useResumeStore } from "@/store/resumeStore";
import StepIndicator from "@/components/StepIndicator";
import FormNavigation from "@/components/FormNavigation";
import PersonalStep from "@/components/steps/PersonalStep";
import SummaryStep from "@/components/steps/SummaryStep";
import ExperienceStep from "@/components/steps/ExperienceStep";
import EducationStep from "@/components/steps/EducationStep";
import SkillsStep from "@/components/steps/SkillsStep";
import ProjectsStep from "@/components/steps/ProjectsStep";
import CertificationsStep from "@/components/steps/CertificationsStep";
import TemplatePicker from "@/components/TemplatePicker";
import ResumePreview from "@/components/ResumePreview";
import ATSScorecard from "@/components/ATSScorecard";
import Link from "next/link";
import {
  FileText, AlertCircle, CheckCircle2, Upload, X, History,
  RefreshCcw, Download, Loader2,
} from "lucide-react";
import { TOTAL_STEPS } from "@/types/resume";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
const PDF_TIMEOUT_MS = 50_000;

const STEP_COMPONENTS: Record<number, React.ReactNode> = {
  1: <PersonalStep />,
  2: <SummaryStep />,
  3: <ExperienceStep />,
  4: <EducationStep />,
  5: <SkillsStep />,
  6: <ProjectsStep />,
  7: <CertificationsStep />,
  8: <TemplatePicker />,
};

// ── Upload modal ──
function UploadModal({
  onClose,
  onConfirmReplace,
}: {
  onClose: () => void;
  onConfirmReplace: (file: File) => void;
}) {
  const { resume } = useResumeStore();
  const hasData = !!resume.personal.name || resume.experience.length > 0;
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);

  const handleFile = (file: File) => {
    if (!hasData) { onConfirmReplace(file); return; }
    setPendingFile(file);
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault(); setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) handleFile(file);
  };

  if (pendingFile) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
        <div className="card p-6 max-w-sm w-full animate-fade-in">
          <h3 className="font-semibold text-slate-900 mb-2">Replace existing data?</h3>
          <p className="text-sm text-slate-500 mb-5">
            Uploading <strong>{pendingFile.name}</strong> will replace all your current resume data.
            This cannot be undone.
          </p>
          <div className="flex gap-3">
            <button onClick={() => { onConfirmReplace(pendingFile); }}
              className="btn-primary flex-1">Yes, replace all</button>
            <button onClick={() => { setPendingFile(null); onClose(); }}
              className="btn-secondary flex-1">Cancel</button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm"
      onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="card p-6 max-w-md w-full animate-fade-in">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-semibold text-slate-900">Import Existing Resume</h3>
          <button onClick={onClose} className="btn-ghost p-1.5"><X className="w-4 h-4" /></button>
        </div>
        <div
          onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          onClick={() => document.getElementById("resume-upload-input")?.click()}
          className={[
            "border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-all duration-150",
            dragging ? "border-indigo-400 bg-indigo-50" : "border-slate-200 hover:border-indigo-300 hover:bg-slate-50",
          ].join(" ")}
        >
          <Upload className="mx-auto w-10 h-10 text-indigo-400 mb-3" />
          <p className="font-semibold text-slate-700 mb-1">Drop your resume here</p>
          <p className="text-sm text-slate-400">or <span className="text-indigo-600 underline">click to browse</span></p>
          <p className="text-xs text-slate-400 mt-2">PDF or DOCX · Max 5 MB</p>
        </div>
        <input id="resume-upload-input" type="file" accept=".pdf,.docx,.doc" className="hidden"
          onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFile(f); }} />
        <p className="text-xs text-slate-400 text-center mt-3">
          All fields auto-fill from your resume. You can edit everything after.
        </p>
      </div>
    </div>
  );
}

export default function BuilderPage() {
  const {
    currentStep, resume, template, isGenerating, error,
    setGenerating, setError, loadFromParsed,
    sessionRestored, dismissSessionRestore, resetAll,
  } = useResumeStore();

  // Rehydrate from localStorage on client mount (skipHydration prevents SSR mismatch)
  useEffect(() => {
    useResumeStore.persist.rehydrate();
  }, []);

  const [showUploadModal, setShowUploadModal] = useState(false);
  const [uploadStatus, setUploadStatus] = useState<"idle" | "parsing" | "done" | "error">("idle");
  const [uploadError, setUploadError] = useState("");
  const [retryCount, setRetryCount] = useState(0);

  // Warn before leaving with data
  useEffect(() => {
    const hasData = resume.personal.name || resume.experience.length > 0;
    if (!hasData) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [resume]);

  const handleUploadFile = useCallback(async (file: File) => {
    setShowUploadModal(false);
    setUploadStatus("parsing");
    setUploadError("");

    const formData = new FormData();
    formData.append("file", file);

    try {
      const res = await fetch(`${API_URL}/api/parse-resume`, { method: "POST", body: formData });
      const json = await res.json();
      if (!res.ok) throw new Error(json.detail || `Server error ${res.status}`);
      loadFromParsed(json.data);
      setUploadStatus("done");
      setTimeout(() => setUploadStatus("idle"), 4000);
    } catch (err: unknown) {
      setUploadStatus("error");
      setUploadError(err instanceof Error ? err.message : "Upload failed");
    }
  }, [loadFromParsed]);

  const handleGenerate = useCallback(async () => {
    setError(null);
    setGenerating(true);

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), PDF_TIMEOUT_MS);

    try {
      const response = await fetch(`${API_URL}/api/generate-pdf`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resume, template }),
        signal: controller.signal,
      });
      clearTimeout(timeout);

      if (!response.ok) {
        const err = await response.json().catch(() => ({ detail: "Unknown error" }));
        throw new Error(err.detail || `Server error: ${response.status}`);
      }

      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `resume_${resume.personal.name?.replace(/\s+/g, "_") || "resume"}_${template}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setRetryCount(0);
    } catch (err: unknown) {
      clearTimeout(timeout);
      if ((err as Error).name === "AbortError") {
        setError("__timeout__");
      } else {
        const message = err instanceof Error ? err.message : "Something went wrong.";
        setError(message);
      }
    } finally {
      setGenerating(false);
    }
  }, [resume, template, setError, setGenerating]);

  const isPreviewStep = currentStep === TOTAL_STEPS;

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col">

      {/* ── Upload processing overlay ── */}
      {uploadStatus === "parsing" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
          <div className="card p-8 flex flex-col items-center gap-4 animate-fade-in">
            <Loader2 className="w-10 h-10 text-indigo-600 animate-spin" />
            <div className="text-center">
              <p className="font-semibold text-slate-900">Analysing your resume...</p>
              <p className="text-sm text-slate-400 mt-1">Extracting your details from the file...</p>
            </div>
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

      {/* ── Top Bar ── */}
      <header className="bg-white border-b border-slate-200 px-4 sm:px-6 py-3.5 sticky top-0 z-10 shadow-sm">
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2 shrink-0">
            <div className="w-7 h-7 rounded-lg bg-indigo-600 flex items-center justify-center shadow-sm">
              <FileText className="w-4 h-4 text-white" />
            </div>
            <span className="font-bold text-slate-900 text-base hidden sm:block">ResumeForge</span>
          </Link>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowUploadModal(true)}
              className="btn-secondary text-xs sm:text-sm py-2 px-3 sm:px-4"
            >
              <Upload className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Import Resume</span>
            </button>
            <span className="text-xs text-slate-400 hidden sm:block whitespace-nowrap">
              Step {currentStep} of {TOTAL_STEPS}
            </span>
          </div>
        </div>
      </header>

      {/* ── Step Indicator ── */}
      <div className="bg-white border-b border-slate-200 px-4 sm:px-6 py-3">
        <div className="max-w-5xl mx-auto">
          <StepIndicator />
        </div>
      </div>

      {/* ── Banners ── */}
      <div className="max-w-5xl mx-auto w-full px-4 sm:px-6 pt-4 space-y-3">

        {/* Session restore banner */}
        {sessionRestored && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-3 animate-slide-down">
            <div className="flex items-center gap-2.5">
              <History className="w-4 h-4 text-indigo-600 shrink-0" />
              <p className="text-sm text-indigo-700">
                <strong>Session restored.</strong> Your previous data has been loaded.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button onClick={() => { resetAll(); dismissSessionRestore(); }}
                className="text-xs text-indigo-500 hover:text-indigo-700 underline">
                Start fresh
              </button>
              <button onClick={dismissSessionRestore} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Upload success banner */}
        {uploadStatus === "done" && (
          <div className="flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 animate-slide-down">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <p className="text-sm text-emerald-700">
              <strong>Resume imported!</strong> All fields have been filled. Review and edit anything below.
            </p>
            <button onClick={() => setUploadStatus("idle")} className="ml-auto text-slate-400 hover:text-slate-600">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Upload error banner */}
        {uploadStatus === "error" && (
          <div className="flex items-center gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 animate-slide-down">
            <AlertCircle className="w-4 h-4 text-red-500 shrink-0" />
            <p className="text-sm text-red-700">
              <strong>Import failed:</strong> {uploadError}
            </p>
            <button onClick={() => setUploadStatus("idle")} className="ml-auto text-slate-400 hover:text-slate-600">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* PDF generation error */}
        {error && error !== "__timeout__" && (
          <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 animate-slide-down">
            <AlertCircle className="w-4 h-4 text-red-500 mt-0.5 shrink-0" />
            <div className="flex-1">
              <p className="text-sm font-semibold text-red-700">PDF generation failed</p>
              <p className="text-xs text-red-600 mt-0.5">{error}</p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button onClick={handleGenerate} className="text-xs text-red-600 font-medium hover:underline flex items-center gap-1">
                <RefreshCcw className="w-3 h-3" /> Retry
              </button>
              <button onClick={() => setError(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Timeout error */}
        {error === "__timeout__" && (
          <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 animate-slide-down">
            <AlertCircle className="w-4 h-4 text-amber-500 mt-0.5 shrink-0" />
            <div className="flex-1">
              <p className="text-sm font-semibold text-amber-700">Server is warming up</p>
              <p className="text-xs text-amber-600 mt-0.5">
                The free server takes ~30 seconds to wake up after idle. Please retry in a moment.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={() => { setError(null); setRetryCount(r => r + 1); setTimeout(handleGenerate, 2000); }}
                className="text-xs text-amber-700 font-medium hover:underline flex items-center gap-1"
              >
                <RefreshCcw className="w-3 h-3" /> Retry {retryCount > 0 ? `(${retryCount})` : ""}
              </button>
              <button onClick={() => setError(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Preview step hint */}
        {isPreviewStep && !error && (
          <div className="flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 animate-slide-down">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <p className="text-sm text-emerald-700">
              <strong>Looking good!</strong> Review your resume below, then click <strong>Download PDF</strong>.
            </p>
          </div>
        )}
      </div>

      {/* ── Main Content ── */}
      <main className="flex-1 px-4 sm:px-6 py-5 pb-12">
        <div className="max-w-5xl mx-auto">
          {isPreviewStep ? (
            /* ── Preview Step ── */
            <div>
              <div className="overflow-x-auto py-2">
                <ResumePreview resume={resume} template={template} />
              </div>
              <div className="card p-4 mt-4 flex items-center justify-between flex-wrap gap-3">
                <p className="text-sm text-slate-500">
                  This is a close representation of your PDF. Minor font/spacing differences are normal.
                </p>
                <button
                  onClick={handleGenerate}
                  disabled={isGenerating}
                  className="btn-success"
                >
                  {isGenerating
                    ? <><Loader2 className="w-4 h-4 animate-spin" /> Generating...</>
                    : <><Download className="w-4 h-4" /> Download PDF</>
                  }
                </button>
              </div>
              {/* Navigation still shown for going back */}
              <div className="mt-4">
                <ATSScorecard />
              </div>

              <div className="card p-4 sm:p-6 mt-4">
                <div className="flex items-center justify-between pt-0">
                  <button onClick={() => { const {prevStep} = useResumeStore.getState(); prevStep(); }}
                    className="btn-secondary">
                    ← Back to Template
                  </button>
                  <p className="text-xs text-slate-400 hidden sm:block">
                    Step {TOTAL_STEPS} of {TOTAL_STEPS}
                  </p>
                </div>
              </div>
            </div>
          ) : (
            /* ── Form Steps ── */
            <div className="card p-5 sm:p-7 animate-fade-in">
              {STEP_COMPONENTS[currentStep]}
              <FormNavigation onGenerate={handleGenerate} />
            </div>
          )}

          <p className="text-center text-xs text-slate-400 mt-5">
            Your data is auto-saved locally and never sent to any server until you download.
          </p>
        </div>
      </main>
    </div>
  );
}
