"use client";
import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Plus,
  FileText,
  LayoutGrid,
  List,
  Star,
  Search,
  ArrowLeft,
} from "lucide-react";
import {
  getAllVersions,
  saveVersion,
  deleteVersion,
  cloneVersion,
  updateVersion,
  toggleStar,
  type ResumeVersion,
} from "@/lib/versionManager";
import ResumeVersionCard from "@/components/ResumeVersionCard";
import { useResumeStore } from "@/store/resumeStore";

type SortBy = "updatedAt" | "createdAt" | "name" | "starred";
type ViewMode = "grid" | "list";

export default function DashboardPage() {
  const router = useRouter();
  const { resume, template } = useResumeStore();
  const [versions, setVersions] = useState<ResumeVersion[]>([]);
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState<SortBy>("updatedAt");
  const [viewMode, setViewMode] = useState<ViewMode>("grid");
  const [starOnly, setStarOnly] = useState(false);
  const [saving, setSaving] = useState(false);

  const refreshVersions = useCallback(() => {
    setVersions(getAllVersions());
  }, []);

  useEffect(() => {
    refreshVersions();
  }, [refreshVersions]);

  const handleSaveCurrent = () => {
    setSaving(true);
    const name = (resume.personal?.name || "My Resume") + " — " +
      new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
    saveVersion(resume, template ?? "modern", name);
    refreshVersions();
    setSaving(false);
  };

  const handleOpen = (v: ResumeVersion) => {
    // Load version into store
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    useResumeStore.getState().loadFromParsed(v.resumeSnapshot as any);
    router.push("/builder");
  };

  const handleClone = (id: string) => {
    cloneVersion(id);
    refreshVersions();
  };

  const handleDelete = (id: string) => {
    deleteVersion(id);
    refreshVersions();
  };

  const handleRename = (id: string, name: string) => {
    updateVersion(id, { name });
    refreshVersions();
  };

  const handleToggleStar = (id: string) => {
    toggleStar(id);
    refreshVersions();
  };

  const filtered = versions
    .filter((v) => {
      const q = search.toLowerCase();
      return (
        (!q || v.name.toLowerCase().includes(q)) &&
        (!starOnly || v.isStarred)
      );
    })
    .sort((a, b) => {
      if (sortBy === "name") return a.name.localeCompare(b.name);
      if (sortBy === "createdAt") return b.createdAt - a.createdAt;
      if (sortBy === "starred") return Number(b.isStarred) - Number(a.isStarred);
      return b.updatedAt - a.updatedAt;
    });

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950">
      {/* Top bar */}
      <div className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-700 px-6 py-4 sticky top-0 z-30 shadow-sm">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link
              href="/builder"
              className="flex items-center gap-1.5 text-slate-500 hover:text-slate-800 dark:hover:text-white text-sm transition-colors"
            >
              <ArrowLeft className="w-4 h-4" /> Back to Builder
            </Link>
            <div className="w-px h-5 bg-slate-200 dark:bg-slate-700" />
            <div className="flex items-center gap-2">
              <FileText className="w-5 h-5 text-indigo-600" />
              <h1 className="text-base font-bold text-slate-800 dark:text-white">
                Resume Versions
              </h1>
              <span className="text-xs bg-slate-100 dark:bg-slate-800 text-slate-500 px-2 py-0.5 rounded-full">
                {versions.length}
              </span>
            </div>
          </div>
          <button
            onClick={handleSaveCurrent}
            disabled={saving}
            className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white px-4 py-2 rounded-xl text-sm font-semibold transition-all"
          >
            <Plus className="w-4 h-4" />
            {saving ? "Saving…" : "Save Current Resume"}
          </button>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-6 py-8">
        {/* Controls */}
        <div className="flex flex-col sm:flex-row gap-3 mb-6">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              className="w-full pl-9 pr-4 py-2.5 border border-slate-200 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 text-sm text-slate-700 dark:text-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              placeholder="Search versions…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setStarOnly(!starOnly)}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-medium transition-all ${
                starOnly
                  ? "bg-amber-50 dark:bg-amber-900/30 border-amber-300 dark:border-amber-700 text-amber-700 dark:text-amber-400"
                  : "border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-700 bg-white dark:bg-slate-800"
              }`}
            >
              <Star className={`w-3.5 h-3.5 ${starOnly ? "fill-amber-400 text-amber-400" : ""}`} />
              Starred
            </button>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortBy)}
              className="px-3 py-2 border border-slate-200 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 text-xs text-slate-600 dark:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="updatedAt">Sort: Last updated</option>
              <option value="createdAt">Sort: Created</option>
              <option value="name">Sort: Name</option>
              <option value="starred">Sort: Starred first</option>
            </select>

            <div className="flex border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden bg-white dark:bg-slate-800">
              <button
                onClick={() => setViewMode("grid")}
                className={`p-2 transition-colors ${viewMode === "grid" ? "bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600" : "text-slate-400 hover:text-slate-600"}`}
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
              <button
                onClick={() => setViewMode("list")}
                className={`p-2 transition-colors ${viewMode === "list" ? "bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600" : "text-slate-400 hover:text-slate-600"}`}
              >
                <List className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Empty state */}
        {versions.length === 0 && (
          <div className="text-center py-24">
            <div className="w-20 h-20 bg-indigo-50 dark:bg-indigo-900/30 rounded-3xl flex items-center justify-center mx-auto mb-4">
              <FileText className="w-10 h-10 text-indigo-400" />
            </div>
            <h2 className="text-xl font-bold text-slate-700 dark:text-slate-300 mb-2">
              No saved versions yet
            </h2>
            <p className="text-slate-500 text-sm mb-6 max-w-sm mx-auto">
              Save snapshots of your resume for different job applications. Each version
              is stored independently — edit one without affecting others.
            </p>
            <button
              onClick={handleSaveCurrent}
              className="bg-indigo-600 hover:bg-indigo-700 text-white px-6 py-3 rounded-xl font-semibold text-sm transition-all"
            >
              Save Your First Version
            </button>
          </div>
        )}

        {/* Version grid/list */}
        {filtered.length > 0 && (
          <div
            className={
              viewMode === "grid"
                ? "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4"
                : "space-y-3"
            }
          >
            {filtered.map((v) => (
              <ResumeVersionCard
                key={v.id}
                version={v}
                onOpen={handleOpen}
                onClone={handleClone}
                onDelete={handleDelete}
                onRename={handleRename}
                onToggleStar={handleToggleStar}
              />
            ))}
          </div>
        )}

        {filtered.length === 0 && versions.length > 0 && (
          <div className="text-center py-16 text-slate-400">
            <p className="text-sm">No versions match your search.</p>
            <button
              onClick={() => { setSearch(""); setStarOnly(false); }}
              className="text-xs text-indigo-600 dark:text-indigo-400 hover:underline mt-2"
            >
              Clear filters
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
