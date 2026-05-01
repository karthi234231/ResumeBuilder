"use client";

/**
 * PDF → LaTeX Converter Page
 *
 * Spec: pdf_to_latex
 *   semantic_clone: 1  — faithful content + structure, best-match template
 *   ai_assist:      1  — Gemini LLM for generation + auto-fix
 *
 * Flow:
 *   1. User uploads PDF resume (≤10 MB)
 *   2. POST /api/convert/pdf-to-latex → job_id
 *   3. WebSocket /api/ws/latex/{job_id} → result push
 *      (falls back to polling /api/latex/result/{job_id})
 *   4. Show generated LaTeX in Monaco editor (LaTeXEditor component)
 *   5. Show PDF preview (base64 → iframe)
 *   6. Download: .tex file or the compiled PDF
 */

import { useCallback, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  ArrowLeft, Upload, FileText, Loader2, CheckCircle,
  XCircle, Download, RefreshCw, Sparkles,
} from "lucide-react";

// Dynamic import — Monaco requires browser APIs (no SSR)
const LaTeXEditor = dynamic(() => import("@/components/LaTeXEditor"), {
  ssr: false,
  loading: () => (
    <div className="flex-1 flex items-center justify-center bg-[#0f172a]">
      <Loader2 className="w-6 h-6 text-indigo-400 animate-spin" />
    </div>
  ),
});

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";
const WS_BASE  = API_BASE.replace(/^http/, "ws").replace(/^https/, "wss");

type ConvertStatus =
  | "idle"
  | "uploading"
  | "converting"
  | "polling"
  | "success"
  | "error";

const MAX_POLL_MS   = 60_000;   // 1 minute total
const POLL_INTERVAL = 1_500;    // 1.5s between polls

// ─── Drag-drop upload zone ─────────────────────────────────────────────────────
function UploadZone({
  onFile,
  disabled,
}: {
  onFile:   (file: File) => void;
  disabled: boolean;
}) {
  const inputRef  = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setDragging(false);
      if (disabled) return;
      const file = e.dataTransfer.files[0];
      if (file?.type === "application/pdf") onFile(file);
    },
    [onFile, disabled],
  );

  return (
    <div
      onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
      onDragLeave={() => setDragging(false)}
      onDrop={handleDrop}
      onClick={() => !disabled && inputRef.current?.click()}
      className={`
        w-full max-w-xl mx-auto border-2 border-dashed rounded-2xl p-12
        flex flex-col items-center gap-4 cursor-pointer transition-all
        ${dragging
          ? "border-indigo-500 bg-indigo-950/30"
          : "border-slate-700 bg-slate-900/50 hover:border-indigo-600 hover:bg-indigo-950/20"
        }
        ${disabled ? "opacity-50 cursor-not-allowed" : ""}
      `}
    >
      <div className="w-16 h-16 rounded-2xl bg-indigo-950/60 border border-indigo-700 flex items-center justify-center">
        <Upload className="w-8 h-8 text-indigo-400" />
      </div>
      <div className="text-center">
        <p className="text-lg font-semibold text-slate-200">
          Drop your PDF resume here
        </p>
        <p className="text-sm text-slate-500 mt-1">
          or click to browse · PDF only · max 10 MB
        </p>
      </div>
      <div className="flex flex-wrap gap-2 justify-center">
        {["Multi-column layout", "Font metadata", "Section detection", "AI-powered"].map(tag => (
          <span key={tag} className="text-xs bg-indigo-950/50 text-indigo-300 border border-indigo-800 px-2.5 py-1 rounded-full">
            {tag}
          </span>
        ))}
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="application/pdf"
        className="hidden"
        disabled={disabled}
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onFile(file);
          e.target.value = "";   // reset so same file can be re-selected
        }}
      />
    </div>
  );
}

// ─── Status progress indicator ─────────────────────────────────────────────────
const STATUS_STEPS = [
  { key: "uploading",   label: "Uploading PDF" },
  { key: "converting",  label: "Extracting text + layout" },
  { key: "polling",     label: "Generating LaTeX (AI)" },
  { key: "success",     label: "Conversion complete" },
] as const;

function ProgressSteps({ status }: { status: ConvertStatus }) {
  const currentIdx = STATUS_STEPS.findIndex(s => s.key === status);
  return (
    <div className="flex items-center gap-2 flex-wrap justify-center">
      {STATUS_STEPS.map((step, i) => {
        const done    = i < currentIdx || status === "success";
        const active  = step.key === status || (status === "success" && i === STATUS_STEPS.length - 1);
        const error   = status === "error";
        return (
          <div key={step.key} className="flex items-center gap-2">
            <div className={`
              flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium
              ${done || active
                ? error && active
                  ? "bg-red-950/50 text-red-300 border border-red-700"
                  : "bg-indigo-950/50 text-indigo-300 border border-indigo-700"
                : "bg-slate-800 text-slate-500 border border-slate-700"
              }
            `}>
              {done && !active && <CheckCircle className="w-3 h-3 text-emerald-400" />}
              {active && status !== "success" && status !== "error" && (
                <Loader2 className="w-3 h-3 animate-spin" />
              )}
              {status === "success" && active && <CheckCircle className="w-3 h-3 text-emerald-400" />}
              {status === "error"   && active && <XCircle className="w-3 h-3 text-red-400" />}
              {step.label}
            </div>
            {i < STATUS_STEPS.length - 1 && (
              <div className={`w-6 h-px ${done ? "bg-indigo-700" : "bg-slate-700"}`} />
            )}
          </div>
        );
      })}
    </div>
  );
}

// ─── Main page ─────────────────────────────────────────────────────────────────
export default function PdfToLatexPage() {
  const [status,      setStatus]      = useState<ConvertStatus>("idle");
  const [fileName,    setFileName]    = useState("");
  const [error,       setError]       = useState("");
  const [texContent,  setTexContent]  = useState("");
  const [pdfBase64,   setPdfBase64]   = useState("");
  const [compiler,    setCompiler]    = useState("");
  const [template,    setTemplate]    = useState("");

  // Track latest compiled PDF from the LaTeXEditor (after user edits)
  const [livePdfB64,  setLivePdfB64]  = useState("");

  const wsRef = useRef<WebSocket | null>(null);

  // ── Poll fallback ────────────────────────────────────────────────────────────
  const _pollForResult = useCallback(async (jobId: string) => {
    const deadline = Date.now() + MAX_POLL_MS;
    setStatus("polling");
    while (Date.now() < deadline) {
      await new Promise(r => setTimeout(r, POLL_INTERVAL));
      try {
        const res  = await fetch(`${API_BASE}/api/convert/pdf-to-latex/status/${jobId}`);
        const data = await res.json();
        if (data.status === "pending") continue;

        if (data.status === "success" || data.status === "fallback") {
          setTexContent(data.tex_content ?? "");
          setPdfBase64(data.pdf_b64 ?? "");
          setCompiler(data.compiler ?? "");
          setTemplate(data.template ?? "");
          setStatus("success");
          return;
        }
        if (data.status === "error" || data.status === "dead_letter") {
          setError(data.error ?? "Conversion failed.");
          setStatus("error");
          return;
        }
      } catch {
        // transient — keep polling
      }
    }
    setError("Conversion timed out after 60s. Please try again.");
    setStatus("error");
  }, []);

  // ── Main upload + convert flow ───────────────────────────────────────────────
  const handleFile = useCallback(async (file: File) => {
    if (file.size > 10 * 1024 * 1024) {
      setError("File too large. Maximum size is 10 MB.");
      setStatus("error");
      return;
    }

    setFileName(file.name);
    setStatus("uploading");
    setError("");
    setTexContent("");
    setPdfBase64("");
    setLivePdfB64("");

    // 1. Upload
    const form = new FormData();
    form.append("file", file);
    let jobId: string;
    try {
      const res = await fetch(`${API_BASE}/api/convert/pdf-to-latex`, {
        method: "POST",
        body:   form,
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.detail ?? `Upload failed (${res.status})`);
      }
      const data = await res.json();
      jobId = data.job_id;
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Upload failed.");
      setStatus("error");
      return;
    }

    // 2. WebSocket for result push
    setStatus("converting");
    try {
      const ws = new WebSocket(`${WS_BASE}/api/ws/latex/${jobId}`);
      wsRef.current = ws;

      ws.onmessage = (event) => {
        const data = JSON.parse(event.data);
        if (data.status === "connected") return;

        if (data.status === "success" || data.status === "fallback") {
          setTexContent(data.tex_content ?? "");
          setPdfBase64(data.pdf_b64 ?? "");
          setCompiler(data.compiler ?? "");
          setTemplate(data.template ?? "");
          setStatus("success");
        } else if (data.status === "error" || data.status === "dead_letter") {
          setError(data.error ?? "Conversion failed.");
          setStatus("error");
        } else if (data.status === "timeout") {
          setError("Conversion timed out. Please try again.");
          setStatus("error");
        }
        ws.close();
      };

      ws.onerror = () => {
        // Fall back to polling
        _pollForResult(jobId);
      };
    } catch {
      await _pollForResult(jobId);
    }
  }, [_pollForResult]);

  const handleReset = useCallback(() => {
    wsRef.current?.close();
    setStatus("idle");
    setFileName("");
    setError("");
    setTexContent("");
    setPdfBase64("");
    setLivePdfB64("");
    setCompiler("");
    setTemplate("");
  }, []);

  const handleDownloadTex = useCallback(() => {
    const blob = new Blob([texContent], { type: "text/plain" });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement("a");
    a.href = url;
    a.download = fileName.replace(/\.pdf$/i, "") + ".tex";
    a.click();
    URL.revokeObjectURL(url);
  }, [texContent, fileName]);

  const handleDownloadPdf = useCallback(() => {
    const b64  = livePdfB64 || pdfBase64;
    if (!b64) return;
    const bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
    const blob  = new Blob([bytes], { type: "application/pdf" });
    const url   = URL.createObjectURL(blob);
    const a     = document.createElement("a");
    a.href = url;
    a.download = fileName.replace(/\.pdf$/i, "") + "_converted.pdf";
    a.click();
    URL.revokeObjectURL(url);
  }, [livePdfB64, pdfBase64, fileName]);

  // ── Render ──────────────────────────────────────────────────────────────────
  const isWorking = status === "uploading" || status === "converting" || status === "polling";

  return (
    <div className="min-h-screen bg-[#0f172a] text-[#e5e7eb] flex flex-col">
      {/* Top bar */}
      <div className="bg-[#111827] border-b border-slate-800 px-6 py-3 flex items-center justify-between sticky top-0 z-40">
        <div className="flex items-center gap-4">
          <Link href="/builder" className="flex items-center gap-1.5 text-slate-400 hover:text-white text-sm transition-colors">
            <ArrowLeft className="w-4 h-4" /> Builder
          </Link>
          <div className="w-px h-5 bg-slate-700" />
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-indigo-400" />
            <h1 className="text-base font-semibold text-white">PDF → LaTeX Converter</h1>
          </div>
          {template && (
            <span className="text-xs bg-indigo-900/50 text-indigo-300 border border-indigo-800 px-2.5 py-1 rounded-full">
              Template: {template}
            </span>
          )}
          {compiler && (
            <span className="text-xs bg-slate-800 text-slate-400 border border-slate-700 px-2.5 py-1 rounded-full">
              Compiled: {compiler}
            </span>
          )}
        </div>

        {status === "success" && (
          <div className="flex items-center gap-2">
            <button
              onClick={handleReset}
              className="flex items-center gap-1.5 text-slate-400 hover:text-white text-sm transition-colors"
            >
              <RefreshCw className="w-4 h-4" /> Convert another
            </button>
            <button
              onClick={handleDownloadTex}
              className="flex items-center gap-2 bg-slate-700 hover:bg-slate-600 text-slate-200 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors"
            >
              <FileText className="w-4 h-4" /> .tex
            </button>
            <button
              onClick={handleDownloadPdf}
              disabled={!(livePdfB64 || pdfBase64)}
              className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-700 disabled:text-slate-500 text-white px-3 py-1.5 rounded-lg text-sm font-medium transition-colors"
            >
              <Download className="w-4 h-4" /> PDF
            </button>
          </div>
        )}
      </div>

      {/* Upload state */}
      {status === "idle" && (
        <div className="flex-1 flex flex-col items-center justify-center p-8 gap-8">
          <div className="text-center">
            <h2 className="text-2xl font-bold text-white mb-2">
              Convert your PDF resume to editable LaTeX
            </h2>
            <p className="text-slate-400 max-w-lg">
              Our 7-stage AI pipeline extracts layout, detects sections, selects the best-matching
              template, and generates clean compilable LaTeX — ready to edit in Monaco.
            </p>
          </div>
          <UploadZone onFile={handleFile} disabled={false} />
        </div>
      )}

      {/* Processing state */}
      {isWorking && (
        <div className="flex-1 flex flex-col items-center justify-center p-8 gap-8">
          <div className="text-center space-y-2">
            <p className="text-lg font-semibold text-white">
              Converting <span className="text-indigo-400">{fileName}</span>
            </p>
            <p className="text-slate-400 text-sm">This takes 10–30 seconds</p>
          </div>
          <ProgressSteps status={status} />
          <div className="text-xs text-slate-600 text-center max-w-md">
            7-stage pipeline: extract → reading order → section detection →
            document tree → template matching → LLM generation → compile + auto-fix
          </div>
        </div>
      )}

      {/* Error state */}
      {status === "error" && (
        <div className="flex-1 flex flex-col items-center justify-center p-8 gap-6">
          <div className="flex flex-col items-center gap-4 max-w-md text-center">
            <XCircle className="w-12 h-12 text-red-400" />
            <div>
              <p className="text-lg font-semibold text-white mb-1">Conversion failed</p>
              <p className="text-sm text-red-300 font-mono bg-red-950/30 border border-red-800 rounded-xl px-4 py-3">
                {error}
              </p>
            </div>
            <button
              onClick={handleReset}
              className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-500 text-white px-5 py-2.5 rounded-xl text-sm font-semibold transition-colors"
            >
              <RefreshCw className="w-4 h-4" /> Try again
            </button>
          </div>
        </div>
      )}

      {/* Success state — split view: Monaco editor + PDF preview */}
      {status === "success" && texContent && (
        <div className="flex-1 flex min-h-0">
          {/* Left: LaTeX Editor (Monaco) */}
          <div className="flex-1 min-w-0 border-r border-slate-800">
            <LaTeXEditor
              initialContent={texContent}
              docId={`pdf2latex:${fileName}`}
              onCompileSuccess={(b64, comp) => {
                setLivePdfB64(b64);
                setCompiler(comp);
              }}
              onCompileError={() => {}}
            />
          </div>

          {/* Right: PDF Preview */}
          <div className="flex-1 min-w-0 bg-slate-950 flex flex-col">
            <div className="px-4 py-2.5 bg-[#111827] border-b border-slate-800 flex items-center justify-between">
              <span className="text-xs text-slate-400 font-mono">PDF Preview</span>
              {(livePdfB64 || pdfBase64) && (
                <span className="text-xs text-emerald-400 flex items-center gap-1">
                  <CheckCircle className="w-3 h-3" /> Live
                </span>
              )}
            </div>
            <div className="flex-1 p-4">
              {(livePdfB64 || pdfBase64) ? (
                <iframe
                  src={`data:application/pdf;base64,${livePdfB64 || pdfBase64}`}
                  className="w-full h-full rounded-lg border border-slate-700"
                  title="PDF Preview"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-slate-600 text-sm">
                  <div className="text-center">
                    <FileText className="w-8 h-8 mx-auto mb-2 opacity-40" />
                    <p>PDF will appear here after compile</p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
