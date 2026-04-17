"use client";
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
import Link from "next/link";
import { FileText, AlertCircle, CheckCircle2 } from "lucide-react";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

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

export default function BuilderPage() {
  const {
    currentStep,
    resume,
    template,
    isGenerating,
    error,
    setGenerating,
    setError,
  } = useResumeStore();

  const handleGenerate = async () => {
    setError(null);
    setGenerating(true);

    try {
      const response = await fetch(`${API_URL}/api/generate-pdf`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resume, template }),
      });

      if (!response.ok) {
        const err = await response.json().catch(() => ({ detail: "Unknown error" }));
        throw new Error(err.detail || `Server error: ${response.status}`);
      }

      // Trigger browser download
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `resume_${template}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Something went wrong. Please try again.";
      setError(message);
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">

      {/* ── Top Bar ── */}
      <header className="bg-white border-b border-slate-200 px-6 py-4 sticky top-0 z-10">
        <div className="max-w-4xl mx-auto flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-indigo-600 flex items-center justify-center">
              <FileText className="w-4 h-4 text-white" />
            </div>
            <span className="font-bold text-slate-900">ResumeForge</span>
          </Link>
          <span className="text-sm text-slate-400 hidden sm:block">
            Step {currentStep} of 8
          </span>
        </div>
      </header>

      {/* ── Step Indicator ── */}
      <div className="bg-white border-b border-slate-200 px-6 py-4">
        <div className="max-w-4xl mx-auto">
          <StepIndicator />
        </div>
      </div>

      {/* ── Main Content ── */}
      <main className="flex-1 px-4 py-8">
        <div className="max-w-4xl mx-auto">

          {/* Error banner */}
          {error && (
            <div className="mb-6 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4">
              <AlertCircle className="w-5 h-5 text-red-500 mt-0.5 shrink-0" />
              <div>
                <p className="text-sm font-semibold text-red-700">PDF generation failed</p>
                <p className="text-sm text-red-600 mt-0.5">{error}</p>
                <p className="text-xs text-red-500 mt-1">
                  Make sure the backend server is running at{" "}
                  <code className="font-mono bg-red-100 px-1 rounded">{API_URL}</code>
                </p>
              </div>
            </div>
          )}

          {/* Success hint on step 8 */}
          {currentStep === 8 && !error && (
            <div className="mb-6 flex items-start gap-3 rounded-xl border border-green-200 bg-green-50 p-4">
              <CheckCircle2 className="w-5 h-5 text-green-600 mt-0.5 shrink-0" />
              <div>
                <p className="text-sm font-semibold text-green-700">Almost there!</p>
                <p className="text-sm text-green-600 mt-0.5">
                  Pick a template and click <strong>Download PDF</strong> to get your resume.
                </p>
              </div>
            </div>
          )}

          {/* Step card */}
          <div className="card p-6 sm:p-8">
            {STEP_COMPONENTS[currentStep]}
            <FormNavigation onGenerate={handleGenerate} />
          </div>

          {/* Bottom note */}
          <p className="text-center text-xs text-slate-400 mt-6">
            Your data is never stored. Everything stays in your browser.
          </p>
        </div>
      </main>
    </div>
  );
}
