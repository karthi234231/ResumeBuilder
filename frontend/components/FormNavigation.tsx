"use client";
import { ChevronLeft, ChevronRight, CheckCircle2 } from "lucide-react";
import { useResumeStore } from "@/store/resumeStore";
import { TOTAL_STEPS } from "@/types/resume";

export default function FormNavigation() {
  const { currentStep, nextStep, prevStep } = useResumeStore();
  const isFirst = currentStep === 1;
  const isLast  = currentStep === TOTAL_STEPS;

  return (
    <div className="flex items-center justify-between pt-6 mt-6 border-t border-slate-100 dark:border-slate-700">
      <button
        onClick={prevStep}
        disabled={isFirst}
        className="btn-secondary disabled:opacity-40 disabled:cursor-not-allowed min-w-[90px]"
      >
        <ChevronLeft className="w-4 h-4" />
        Back
      </button>

      <span className="text-xs text-slate-400 dark:text-slate-500 tabular-nums">
        {currentStep} / {TOTAL_STEPS}
      </span>

      {/* LOGIC-01: Show completion indicator on last step instead of empty spacer */}
      {isLast ? (
        <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400 text-sm font-medium min-w-[100px] justify-end">
          <CheckCircle2 className="w-4 h-4" />
          All steps complete!
        </div>
      ) : (
        <button
          onClick={nextStep}
          className="btn-primary min-w-[100px]"
        >
          Next
          <ChevronRight className="w-4 h-4" />
        </button>
      )}
    </div>
  );
}
