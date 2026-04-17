"use client";
import { ChevronLeft, ChevronRight, Download, Loader2, Eye } from "lucide-react";
import { useResumeStore } from "@/store/resumeStore";
import { TOTAL_STEPS } from "@/types/resume";

interface Props {
  onGenerate: () => void;
}

export default function FormNavigation({ onGenerate }: Props) {
  const { currentStep, nextStep, prevStep, isGenerating } = useResumeStore();
  const isLast  = currentStep === TOTAL_STEPS;
  const isFirst = currentStep === 1;
  return (
    <div className="flex items-center justify-between pt-6 mt-6 border-t border-slate-100">
      <button
        onClick={prevStep}
        disabled={isFirst}
        className="btn-secondary disabled:opacity-40 disabled:cursor-not-allowed min-w-[90px]"
      >
        <ChevronLeft className="w-4 h-4" />
        Back
      </button>

      {isLast ? (
        <button
          onClick={onGenerate}
          disabled={isGenerating}
          className="btn-success min-w-[180px]"
        >
          {isGenerating ? (
            <><Loader2 className="w-4 h-4 animate-spin" /> Generating PDF...</>
          ) : (
            <><Download className="w-4 h-4" /> Download PDF</>
          )}
        </button>
      ) : currentStep === TOTAL_STEPS - 1 ? (
        <button onClick={nextStep} className="btn-primary min-w-[140px]">
          <Eye className="w-4 h-4" />
          Preview Resume
        </button>
      ) : (
        <button onClick={nextStep} className="btn-primary min-w-[100px]">
          Next
          <ChevronRight className="w-4 h-4" />
        </button>
      )}
    </div>
  );
}
