"use client";
import { useEffect, useState } from "react";
import { getShareRecord, recordView, type ShareRecord } from "@/lib/shareLink";
import { FileText, Eye, AlertCircle, ArrowLeft } from "lucide-react";
import Link from "next/link";
import dynamic from "next/dynamic";

const ResumePreview = dynamic(() => import("@/components/ResumePreview"), { ssr: false });

export default function SharedResumePage({ slug }: { slug: string }) {
  const [record, setRecord] = useState<ShareRecord | null | "loading">("loading");
  const [zoom, setZoom] = useState(0.75);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [resumeData, setResumeData] = useState<Record<string, any> | null>(null);

  useEffect(() => {
    if (!slug) return;
    const found = getShareRecord(slug);
    setRecord(found);
    if (found) {
      recordView(slug);
      try {
        const parsed = JSON.parse(found.resumeData);
        if (found.isAnonymous && parsed?.personal) {
          parsed.personal.name = "Anonymous";
          parsed.personal.email = "••••@••••.com";
          parsed.personal.phone = "•••-•••-••••";
          parsed.personal.linkedin = "";
          parsed.personal.portfolio = "";
        }
        setResumeData(parsed);
      } catch {
        setResumeData(null);
      }
    }
  }, [slug]);

  if (record === "loading") {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center">
        <div className="text-center">
          <div className="w-10 h-10 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-slate-500 text-sm">Loading resume…</p>
        </div>
      </div>
    );
  }

  if (!record) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-6">
        <div className="text-center max-w-sm">
          <div className="w-16 h-16 bg-red-100 dark:bg-red-900/30 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <AlertCircle className="w-8 h-8 text-red-500" />
          </div>
          <h1 className="text-xl font-bold text-slate-800 dark:text-white mb-2">Link Not Found</h1>
          <p className="text-slate-500 dark:text-slate-400 text-sm mb-6">
            This resume link has expired, been deleted, or was never created on this device.
            Resume links are stored locally and can only be viewed on the device where they were created.
          </p>
          <Link
            href="/builder"
            className="inline-flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white px-6 py-3 rounded-xl text-sm font-medium transition-colors"
          >
            <ArrowLeft className="w-4 h-4" /> Create Your Resume
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-100 dark:bg-slate-950 flex flex-col">
      {/* Banner */}
      <div className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-700 px-6 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 bg-indigo-100 dark:bg-indigo-900/40 rounded-lg flex items-center justify-center">
            <FileText className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
          </div>
          <div>
            <p className="text-sm font-semibold text-slate-800 dark:text-white">{record.label}</p>
            <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
              <span className="flex items-center gap-1">
                <Eye className="w-3 h-3" /> {record.views} view{record.views !== 1 ? "s" : ""}
              </span>
              <span>Shared via ResumeForge</span>
              {record.isAnonymous && (
                <span className="bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400 px-1.5 py-0.5 rounded">
                  Anonymous
                </span>
              )}
            </div>
          </div>
        </div>
        <Link
          href="/builder"
          className="text-xs text-indigo-600 dark:text-indigo-400 hover:underline font-medium"
        >
          Build your own →
        </Link>
      </div>

      {/* Zoom controls */}
      <div className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-700 px-6 py-2 flex items-center gap-3">
        <button
          onClick={() => setZoom((z) => Math.max(0.4, z - 0.1))}
          className="text-xs px-2 py-1 border border-slate-200 dark:border-slate-700 rounded hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-400"
        >
          − Zoom
        </button>
        <span className="text-xs text-slate-500 dark:text-slate-400">{Math.round(zoom * 100)}%</span>
        <button
          onClick={() => setZoom((z) => Math.min(1.2, z + 0.1))}
          className="text-xs px-2 py-1 border border-slate-200 dark:border-slate-700 rounded hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-400"
        >
          + Zoom
        </button>
      </div>

      {/* Preview */}
      {resumeData && (
        <div className="flex-1 overflow-auto flex items-start justify-center py-10 px-4">
          <div
            style={{
              transform: `scale(${zoom})`,
              transformOrigin: "top center",
              boxShadow: "0 25px 80px rgba(0,0,0,0.18)",
            }}
          >
            {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
            <ResumePreview resume={resumeData as any} template="modern" />
          </div>
        </div>
      )}

      {/* Footer */}
      <div className="bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-700 py-4 text-center">
        <p className="text-xs text-slate-400 dark:text-slate-500">
          Made with{" "}
          <Link href="/builder" className="text-indigo-600 dark:text-indigo-400 hover:underline font-medium">
            ResumeForge
          </Link>{" "}
          — Build your professional resume in minutes
        </p>
      </div>
    </div>
  );
}
