"use client";
import { useState, useMemo } from "react";
import Link from "next/link";
import { ArrowLeft, Brain, CheckCircle2, RotateCcw, ChevronLeft, ChevronRight, Lightbulb, Filter } from "lucide-react";
import {
  getAllQuestions,
  getQuestionsByCategory,
  getPracticedIds,
  markPracticed,
  clearPracticed,
  type InterviewQuestion,
  type QuestionCategory,
  type Difficulty,
} from "@/lib/interviewQuestions";

const CATEGORY_LABELS: Record<QuestionCategory, string> = {
  behavioral: "Behavioral",
  technical: "Technical",
  situational: "Situational",
  "role-specific": "Role-Specific",
};

const DIFFICULTY_COLORS: Record<Difficulty, string> = {
  easy: "bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400",
  medium: "bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400",
  hard: "bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400",
};

export default function InterviewPrepPage() {
  const [activeCategory, setActiveCategory] = useState<QuestionCategory | "all">("all");
  const [difficulty, setDifficulty] = useState<Difficulty | "all">("all");
  const [practiced, setPracticed] = useState<Set<string>>(getPracticedIds());
  const [currentIdx, setCurrentIdx] = useState(0);
  const [showAnswer, setShowAnswer] = useState(false);
  const [filterPracticed, setFilterPracticed] = useState<"all" | "needs-work" | "done">("all");

  const allQuestions = useMemo(() => getAllQuestions(), []);

  const filtered = useMemo(() => {
    return allQuestions.filter((q) => {
      const catMatch = activeCategory === "all" || q.category === activeCategory;
      const diffMatch = difficulty === "all" || q.difficulty === difficulty;
      const practicedMatch =
        filterPracticed === "all" ||
        (filterPracticed === "done" && practiced.has(q.id)) ||
        (filterPracticed === "needs-work" && !practiced.has(q.id));
      return catMatch && diffMatch && practicedMatch;
    });
  }, [allQuestions, activeCategory, difficulty, practiced, filterPracticed]);

  const current: InterviewQuestion | undefined = filtered[currentIdx];
  const practicedCount = filtered.filter((q) => practiced.has(q.id)).length;
  const progress = filtered.length > 0 ? (practicedCount / filtered.length) * 100 : 0;

  const handleMarkPracticed = (done: boolean) => {
    if (!current) return;
    markPracticed(current.id, done);
    const next = new Set(getPracticedIds());
    setPracticed(next);
    if (done && currentIdx < filtered.length - 1) {
      setCurrentIdx((i) => i + 1);
      setShowAnswer(false);
    }
  };

  const handleClearAll = () => {
    clearPracticed();
    setPracticed(new Set());
  };

  const goTo = (idx: number) => {
    setCurrentIdx(Math.max(0, Math.min(idx, filtered.length - 1)));
    setShowAnswer(false);
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950">
      {/* Top bar */}
      <div className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-700 px-6 py-4 sticky top-0 z-30 shadow-sm">
        <div className="max-w-4xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link href="/builder" className="flex items-center gap-1.5 text-slate-500 hover:text-slate-800 dark:hover:text-white text-sm transition-colors">
              <ArrowLeft className="w-4 h-4" /> Back to Builder
            </Link>
            <div className="w-px h-5 bg-slate-200 dark:bg-slate-700" />
            <div className="flex items-center gap-2">
              <Brain className="w-5 h-5 text-violet-600" />
              <h1 className="text-base font-bold text-slate-800 dark:text-white">Interview Prep</h1>
            </div>
          </div>
          <button
            onClick={handleClearAll}
            className="text-xs text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 flex items-center gap-1 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reset progress
          </button>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-6 py-8 space-y-6">
        {/* Progress bar */}
        <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5">
          <div className="flex items-center justify-between mb-2">
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">Your Progress</p>
            <p className="text-sm font-bold text-indigo-600 dark:text-indigo-400">
              {practicedCount} / {filtered.length} practiced
            </p>
          </div>
          <div className="h-3 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-indigo-500 to-violet-500 rounded-full transition-all duration-500"
              style={{ width: `${progress}%` }}
            />
          </div>
          <p className="text-xs text-slate-400 mt-2">{Math.round(progress)}% complete</p>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap gap-2">
          {/* Category */}
          <div className="flex gap-1 p-1 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl">
            {(["all", "behavioral", "technical", "situational"] as const).map((cat) => (
              <button
                key={cat}
                onClick={() => { setActiveCategory(cat); setCurrentIdx(0); setShowAnswer(false); }}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                  activeCategory === cat
                    ? "bg-indigo-600 text-white shadow-sm"
                    : "text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
                }`}
              >
                {cat === "all" ? "All Types" : CATEGORY_LABELS[cat]}
              </button>
            ))}
          </div>

          {/* Difficulty */}
          <div className="flex gap-1 p-1 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl">
            {(["all", "easy", "medium", "hard"] as const).map((d) => (
              <button
                key={d}
                onClick={() => { setDifficulty(d); setCurrentIdx(0); setShowAnswer(false); }}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all capitalize ${
                  difficulty === d
                    ? "bg-slate-700 dark:bg-slate-600 text-white shadow-sm"
                    : "text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
                }`}
              >
                {d === "all" ? "Any Level" : d}
              </button>
            ))}
          </div>

          {/* Practiced filter */}
          <div className="flex gap-1 p-1 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl">
            <Filter className="w-4 h-4 text-slate-400 my-auto ml-1" />
            {(["all", "needs-work", "done"] as const).map((f) => (
              <button
                key={f}
                onClick={() => { setFilterPracticed(f); setCurrentIdx(0); setShowAnswer(false); }}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                  filterPracticed === f
                    ? "bg-slate-700 dark:bg-slate-600 text-white shadow-sm"
                    : "text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
                }`}
              >
                {f === "all" ? "All" : f === "done" ? "Practiced" : "Needs Work"}
              </button>
            ))}
          </div>
        </div>

        {/* Flashcard */}
        {filtered.length === 0 ? (
          <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-12 text-center">
            <CheckCircle2 className="w-12 h-12 text-emerald-400 mx-auto mb-3" />
            <h2 className="text-lg font-bold text-slate-700 dark:text-slate-300 mb-1">All done!</h2>
            <p className="text-slate-500 text-sm">No questions match your current filters.</p>
          </div>
        ) : current ? (
          <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 overflow-hidden">
            {/* Card header */}
            <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-700 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className={`text-xs font-semibold px-2 py-1 rounded-full ${DIFFICULTY_COLORS[current.difficulty]}`}>
                  {current.difficulty}
                </span>
                <span className="text-xs text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-700 px-2 py-1 rounded-full capitalize">
                  {CATEGORY_LABELS[current.category]}
                </span>
                {practiced.has(current.id) && (
                  <span className="text-xs text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-900/30 px-2 py-1 rounded-full flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" /> Practiced
                  </span>
                )}
              </div>
              <span className="text-xs text-slate-400">
                {currentIdx + 1} / {filtered.length}
              </span>
            </div>

            {/* Question */}
            <div className="px-6 py-8">
              <p className="text-lg font-semibold text-slate-800 dark:text-slate-200 leading-relaxed mb-6">
                {current.question}
              </p>

              {/* STAR hint */}
              {current.starHint && (
                <button
                  onClick={() => setShowAnswer(!showAnswer)}
                  className="flex items-start gap-2 w-full text-left"
                >
                  <div className={`flex items-start gap-2 p-4 rounded-xl border transition-all w-full ${
                    showAnswer
                      ? "bg-indigo-50 dark:bg-indigo-950/30 border-indigo-200 dark:border-indigo-800"
                      : "bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 hover:border-indigo-300"
                  }`}>
                    <Lightbulb className={`w-4 h-4 flex-shrink-0 mt-0.5 ${showAnswer ? "text-indigo-600 dark:text-indigo-400" : "text-slate-400"}`} />
                    {showAnswer ? (
                      <div>
                        <p className="text-xs font-semibold text-indigo-700 dark:text-indigo-300 mb-1">STAR Method Hint</p>
                        <p className="text-sm text-indigo-600 dark:text-indigo-400">{current.starHint}</p>
                      </div>
                    ) : (
                      <p className="text-sm text-slate-400">Click to reveal STAR hint</p>
                    )}
                  </div>
                </button>
              )}
            </div>

            {/* Actions */}
            <div className="px-6 pb-6 flex items-center gap-3">
              <button
                onClick={() => handleMarkPracticed(false)}
                className="flex-1 py-3 border-2 border-slate-200 dark:border-slate-600 text-slate-600 dark:text-slate-400 rounded-xl text-sm font-semibold hover:border-slate-300 transition-all"
              >
                Needs more work
              </button>
              <button
                onClick={() => handleMarkPracticed(true)}
                className="flex-1 py-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-sm font-semibold transition-all"
              >
                <span className="flex items-center justify-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" /> Got it!
                </span>
              </button>
            </div>
          </div>
        ) : null}

        {/* Navigation */}
        {filtered.length > 1 && (
          <div className="flex items-center justify-between">
            <button
              onClick={() => goTo(currentIdx - 1)}
              disabled={currentIdx === 0}
              className="flex items-center gap-1.5 px-4 py-2 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 transition-all bg-white dark:bg-slate-800"
            >
              <ChevronLeft className="w-4 h-4" /> Previous
            </button>

            {/* Dots */}
            <div className="flex gap-1.5">
              {filtered.slice(Math.max(0, currentIdx - 3), currentIdx + 4).map((q, i) => {
                const actualIdx = Math.max(0, currentIdx - 3) + i;
                return (
                  <button
                    key={q.id}
                    onClick={() => goTo(actualIdx)}
                    className={`w-2 h-2 rounded-full transition-all ${
                      actualIdx === currentIdx
                        ? "bg-indigo-600 w-4"
                        : practiced.has(q.id)
                        ? "bg-emerald-400"
                        : "bg-slate-300 dark:bg-slate-600"
                    }`}
                  />
                );
              })}
            </div>

            <button
              onClick={() => goTo(currentIdx + 1)}
              disabled={currentIdx === filtered.length - 1}
              className="flex items-center gap-1.5 px-4 py-2 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 transition-all bg-white dark:bg-slate-800"
            >
              Next <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
