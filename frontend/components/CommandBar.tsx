"use client";
import { useState, useRef, useEffect } from "react";
import { FileText, ChevronDown, Mail, ScanText, Code2, HelpCircle, X, Upload } from "lucide-react";
import Link from "next/link";
import ThemeToggle from "@/components/ThemeToggle";

interface CommandBarProps {
  stepName: string;
  currentStep: number;
  totalSteps: number;
  stepNames: Record<number, string>;
  onStepClick: (step: number) => void;
  onGoHome: () => void;
  onImport?: () => void;
}

export default function CommandBar({
  stepName,
  currentStep,
  totalSteps,
  stepNames,
  onStepClick,
  onGoHome,
  onImport,
}: CommandBarProps) {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleOutsideClick(event: MouseEvent) {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setDropdownOpen(false);
      }
    }

    if (dropdownOpen) {
      document.addEventListener("mousedown", handleOutsideClick);
    }

    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
    };
  }, [dropdownOpen]);

  function handleStepSelect(step: number) {
    onStepClick(step);
    setDropdownOpen(false);
  }

  return (
    <header
      className="flex items-center justify-between h-12 px-4 border-b border-slate-200 dark:border-slate-800 bg-[var(--surface)] shrink-0"
      style={{ zIndex: "var(--z-raised)" }}
    >
      {/* Left side */}
      <div className="flex items-center gap-2">
        {/* Logo / Home button */}
        <button
          onClick={onGoHome}
          aria-label="ResumeForge — go to homepage"
          className="flex items-center gap-2 hover:opacity-80 transition-opacity focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--signal)] rounded-lg"
        >
          <div className="w-7 h-7 rounded-lg bg-[var(--signal)] flex items-center justify-center">
            <FileText className="w-4 h-4 text-white" />
          </div>
          <span className="font-bold text-[var(--ink)] text-sm hidden sm:block">
            ResumeForge
          </span>
        </button>

        {/* Breadcrumb */}
        <div className="hidden md:flex items-center relative" ref={dropdownRef}>
          <span className="text-slate-300 dark:text-slate-600 text-xs mx-1">
            ›
          </span>

          <button
            onClick={() => setDropdownOpen((prev) => !prev)}
            aria-haspopup="listbox"
            aria-expanded={dropdownOpen}
            aria-controls="step-listbox"
            aria-label={`Current step: ${stepName}. Click to navigate to another step`}
            className="flex items-center gap-1 text-sm font-medium text-[var(--ink)] hover:opacity-80 transition-opacity px-1 py-0.5 rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--signal)]"
          >
            {stepName}
            <ChevronDown className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
          </button>

          {dropdownOpen && (
            <div
              id="step-listbox"
              role="listbox"
              aria-label="Navigate to step"
              className="absolute top-full left-0 mt-1 w-44 bg-[var(--surface)] dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl shadow-[var(--shadow-3)] z-[var(--z-tooltip)] animate-fade-in"
            >
              {Array.from({ length: totalSteps }, (_, i) => i + 1).map(
                (step) => {
                  const isActive = step === currentStep;
                  return (
                    <button
                      key={step}
                      role="option"
                      aria-selected={isActive}
                      onClick={() => handleStepSelect(step)}
                      className={`w-full flex items-center gap-2 px-3 py-2 text-sm text-left first:rounded-t-xl last:rounded-b-xl transition-colors focus:outline-none focus-visible:bg-slate-100 dark:focus-visible:bg-slate-700 ${
                        isActive
                          ? "bg-[var(--signal)]/10 text-[var(--signal)] font-semibold"
                          : "text-[var(--text-secondary)] hover:bg-slate-100 dark:hover:bg-slate-700"
                      }`}
                    >
                      <span className="w-4 h-4 rounded-full bg-slate-200 dark:bg-slate-700 text-[9px] flex items-center justify-center shrink-0 font-semibold">
                        {step}
                      </span>
                      <span className="truncate">{stepNames[step]}</span>
                    </button>
                  );
                }
              )}
            </div>
          )}
        </div>
      </div>

      {/* Right side — quick nav links + theme toggle */}
      <div className="flex items-center gap-0.5">
        <Link
          href="/cover-letter"
          title="Cover Letter"
          aria-label="Cover Letter generator"
          className="hidden sm:flex items-center gap-1.5 h-8 px-2.5 rounded-lg text-xs font-medium text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-[var(--ink)] dark:hover:text-[var(--ink)] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--signal)]"
        >
          <Mail className="w-3.5 h-3.5 shrink-0" />
          <span className="hidden lg:inline">Cover Letter</span>
        </Link>

        <Link
          href="/pdf-to-latex"
          title="PDF → LaTeX"
          aria-label="PDF to LaTeX converter"
          className="hidden sm:flex items-center gap-1.5 h-8 px-2.5 rounded-lg text-xs font-medium text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-[var(--ink)] dark:hover:text-[var(--ink)] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--signal)]"
        >
          <ScanText className="w-3.5 h-3.5 shrink-0" />
          <span className="hidden lg:inline">PDF → LaTeX</span>
        </Link>

        <Link
          href="/latex-editor"
          title="LaTeX Editor"
          aria-label="LaTeX Editor"
          className="hidden sm:flex items-center gap-1.5 h-8 px-2.5 rounded-lg text-xs font-medium text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-[var(--ink)] dark:hover:text-[var(--ink)] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--signal)]"
        >
          <Code2 className="w-3.5 h-3.5 shrink-0" />
          <span className="hidden lg:inline">LaTeX Editor</span>
        </Link>

        {onImport && (
          <button
            onClick={onImport}
            title="Import Resume"
            aria-label="Import existing resume"
            className="hidden sm:flex items-center gap-1.5 h-8 px-2.5 rounded-lg text-xs font-medium text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-[var(--ink)] dark:hover:text-[var(--ink)] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--signal)]"
          >
            <Upload className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden lg:inline">Import</span>
          </button>
        )}

        <div className="w-px h-5 bg-slate-200 dark:bg-slate-700 mx-1 hidden sm:block" />

        {/* Theme toggle */}
        <ThemeToggle />

        {/* Help button */}
        <button
          title="Keyboard shortcuts"
          aria-label="Keyboard shortcuts"
          className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-[var(--ink)] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--signal)]"
        >
          <HelpCircle className="w-4 h-4" />
        </button>

        {/* Close / go home */}
        <button
          title="Close builder"
          aria-label="Close builder"
          onClick={onGoHome}
          className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-[var(--ink)] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--signal)]"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
}
