"use client";
import { ChevronLeft, ChevronRight, Download, Loader2 } from "lucide-react";
import { useResumeStore } from "@/store/resumeStore";

interface Props {
  onGenerate: () => void;
}

export default function FormNavigation({ onGenerate }: Props) {
  const { currentStep, nextStep, prevStep, isGenerating } = useResumeStore();
  const isLast = currentStep === 8;
  const isFirst = currentStep === 1;

  return (
    <div className="flex items-center justify-between pt-6 border-t border-slate-100">
      <button
        onClick={prevStep}
        disabled={isFirst}
        className="btn-secondary disabled:opacity-40"
      >
        <ChevronLeft className="w-4 h-4" />
        Back
      </button>

      {isLast ? (
        <button
          onClick={onGenerate}
          disabled={isGenerating}
          className="btn-primary px-8"
        >
          {isGenerating ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Generating PDF...
            </>
          ) : (
            <>
              <Download className="w-4 h-4" />
              Download PDF
            </>
          )}
        </button>
      ) : (
        <button onClick={nextStep} className="btn-primary">
          Next
          <ChevronRight className="w-4 h-4" />
        </button>
      )}
    </div>
  );
}
