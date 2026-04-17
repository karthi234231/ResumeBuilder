"use client";
import { STEPS } from "@/types/resume";
import { Check } from "lucide-react";
import { useResumeStore } from "@/store/resumeStore";

export default function StepIndicator() {
  const { currentStep, setStep } = useResumeStore();

  return (
    <div className="w-full overflow-x-auto pb-1">
      <div className="flex items-center min-w-max">
        {STEPS.map((step, idx) => {
          const isComplete  = currentStep > step.id;
          const isCurrent   = currentStep === step.id;
          const isClickable = currentStep > step.id;

          return (
            <div key={step.id} className="flex items-center">
              <button
                onClick={() => isClickable && setStep(step.id)}
                disabled={!isClickable}
                className={["flex flex-col items-center gap-1 group outline-none",
                  isClickable ? "cursor-pointer" : "cursor-default"].join(" ")}
                aria-label={`Go to step ${step.id}: ${step.label}`}
              >
                <div className={[
                  "w-7 h-7 rounded-full flex items-center justify-center text-xs font-semibold transition-all duration-200",
                  isComplete  ? "bg-indigo-600 text-white"
                  : isCurrent ? "bg-indigo-600 text-white ring-4 ring-indigo-100"
                              : "bg-slate-100 text-slate-400",
                  isClickable ? "group-hover:bg-indigo-700" : "",
                ].join(" ")}>
                  {isComplete ? <Check className="w-3.5 h-3.5" /> : step.id}
                </div>
                <span className={[
                  "text-[10px] font-medium whitespace-nowrap hidden sm:block transition-colors",
                  isCurrent  ? "text-indigo-600" :
                  isComplete ? "text-slate-500"  : "text-slate-400",
                ].join(" ")}>
                  {step.label}
                </span>
              </button>

              {idx < STEPS.length - 1 && (
                <div className={[
                  "h-0.5 w-6 sm:w-8 mx-0.5 transition-colors duration-300 shrink-0",
                  currentStep > step.id ? "bg-indigo-600" : "bg-slate-200",
                ].join(" ")} />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
