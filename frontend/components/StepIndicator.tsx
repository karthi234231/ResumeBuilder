"use client";
import { STEPS } from "@/types/resume";
import { Check } from "lucide-react";
import { useResumeStore } from "@/store/resumeStore";

export default function StepIndicator() {
  const { currentStep, setStep } = useResumeStore();

  return (
    <div className="w-full overflow-x-auto">
      <div className="flex items-center min-w-max px-4 sm:px-0">
        {STEPS.map((step, idx) => {
          const isComplete = currentStep > step.id;
          const isCurrent  = currentStep === step.id;
          const isClickable = currentStep > step.id;

          return (
            <div key={step.id} className="flex items-center">
              {/* Step bubble */}
              <button
                onClick={() => isClickable && setStep(step.id)}
                disabled={!isClickable}
                className={[
                  "flex flex-col items-center gap-1.5 group",
                  isClickable ? "cursor-pointer" : "cursor-default",
                ].join(" ")}
              >
                <div
                  className={[
                    "w-8 h-8 rounded-full flex items-center justify-center text-xs font-semibold transition-all duration-200",
                    isComplete
                      ? "bg-indigo-600 text-white"
                      : isCurrent
                      ? "bg-indigo-600 text-white ring-4 ring-indigo-100"
                      : "bg-slate-100 text-slate-400",
                  ].join(" ")}
                >
                  {isComplete ? <Check className="w-4 h-4" /> : step.id}
                </div>
                <span
                  className={[
                    "text-[11px] font-medium whitespace-nowrap hidden sm:block",
                    isCurrent  ? "text-indigo-600" :
                    isComplete ? "text-slate-500"  : "text-slate-400",
                  ].join(" ")}
                >
                  {step.label}
                </span>
              </button>

              {/* Connector line */}
              {idx < STEPS.length - 1 && (
                <div
                  className={[
                    "h-0.5 w-8 sm:w-12 mx-1 transition-colors duration-300",
                    currentStep > step.id ? "bg-indigo-600" : "bg-slate-200",
                  ].join(" ")}
                />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
