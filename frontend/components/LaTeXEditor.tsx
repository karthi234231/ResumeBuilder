"use client";

/**
 * LaTeXEditor — Monaco-based LaTeX editor with:
 *   - Syntax highlighting (custom Monarch tokenizer)
 *   - Autocomplete (commands, environments, resume snippets)
 *   - Hover documentation
 *   - Inline error markers (from latex_log parser)
 *   - Async compile via WebSocket
 *   - 1500ms debounce (spec: compile.debounce_ms: 1500)
 *   - 50/50 split view (spec: layout.columns: [50,50])
 *   - Versioning: autosave on compile success
 *
 * Dependencies to add to package.json:
 *   "@monaco-editor/react": "^4.6.0"
 *
 * Architecture Decision (ADR-002-E): @monaco-editor/react over raw monaco-editor
 * ──────────────────────────────────────────────────────────────────────────────
 * Raw monaco-editor requires webpack configuration changes (copy-webpack-plugin
 * for workers) that conflict with Next.js App Router defaults. @monaco-editor/react
 * handles all worker loading automatically via CDN with a fallback to bundled.
 * It also provides the useMonaco() hook for registering language extensions
 * after the editor loads.
 */

import React, { useCallback, useEffect, useRef, useState, useMemo } from "react";
import Editor, { useMonaco } from "@monaco-editor/react";
import type * as MonacoType from "monaco-editor";

import { registerLatexLanguage }     from "@/lib/latexLanguage";
import { registerLatexCompletions, registerLatexHover } from "@/lib/latexCompletions";

// ─── Types ────────────────────────────────────────────────────────────────────
type CompileStatus = "idle" | "debouncing" | "compiling" | "success" | "error" | "fallback";

interface InlineError {
  line:    number;   // 1-based line number from latex log
  message: string;
}

interface LaTeXEditorProps {
  initialContent:  string;
  docId:           string;        // for versioning: "{session}:{template}"
  onCompileSuccess:(pdfBase64: string, compiler: string) => void;
  onCompileError:  (error: string, markers: InlineError[]) => void;
  apiBase?:        string;        // defaults to NEXT_PUBLIC_API_URL
  readOnly?:       boolean;
}

// ─── Latex log error parser ────────────────────────────────────────────────────
function parseLatexErrors(latexLog: string): InlineError[] {
  // LaTeX errors look like:
  //   ! Undefined control sequence.
  //   l.42 \someCommand
  const errors: InlineError[] = [];
  const lines = latexLog.split("\n");
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line.startsWith("!")) {
      const message = line.slice(1).trim();
      // Look ahead for "l.N" line number
      let lineNumber = 1;
      for (let j = i + 1; j < Math.min(i + 5, lines.length); j++) {
        const lMatch = lines[j].match(/^l\.(\d+)/);
        if (lMatch) {
          lineNumber = parseInt(lMatch[1], 10);
          break;
        }
      }
      errors.push({ line: lineNumber, message });
    }
  }
  return errors;
}

// ─── Component ────────────────────────────────────────────────────────────────
export default function LaTeXEditor({
  initialContent,
  docId,
  onCompileSuccess,
  onCompileError,
  apiBase,
  readOnly = false,
}: LaTeXEditorProps) {
  const monaco = useMonaco();
  const editorRef = useRef<MonacoType.editor.IStandaloneCodeEditor | null>(null);
  const modelRef  = useRef<MonacoType.editor.ITextModel | null>(null);
  const wsRef           = useRef<WebSocket | null>(null);
  const debounceRef     = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Ref to always hold the latest triggerCompile — avoids stale closure in
  // editor command handlers that are registered once at mount time.
  const triggerCompileRef = useRef<((tex: string) => void) | null>(null);

  const [content,       setContent]       = useState(initialContent);
  const [status,        setStatus]        = useState<CompileStatus>("idle");
  const [compiler,      setCompiler]      = useState<string>("");
  const [durationMs,    setDurationMs]    = useState<number>(0);
  const [errorMessage,  setErrorMessage]  = useState<string>("");
  const [inlineErrors,  setInlineErrors]  = useState<InlineError[]>([]);

  // Memoize so API_BASE / WS_BASE strings don't change identity on every render
  const API_BASE = useMemo(
    () => apiBase ?? process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000",
    [apiBase],
  );
  const WS_BASE = useMemo(
    () => API_BASE.replace(/^http/, "ws").replace(/^https/, "wss"),
    [API_BASE],
  );

  // ── Register LaTeX language on monaco load ────────────────────────────────
  useEffect(() => {
    if (!monaco) return;
    registerLatexLanguage(monaco);
    registerLatexCompletions(monaco);
    registerLatexHover(monaco);
  }, [monaco]);

  // ── Update inline error markers on editorRef ─────────────────────────────
  const applyMarkers = useCallback((errors: InlineError[]) => {
    if (!monaco || !modelRef.current) return;
    const markers: MonacoType.editor.IMarkerData[] = errors.map(err => ({
      severity:  monaco.MarkerSeverity.Error,
      startLineNumber: err.line,
      startColumn:     1,
      endLineNumber:   err.line,
      endColumn:       999,
      message:         err.message,
      source:          "LaTeX",
    }));
    monaco.editor.setModelMarkers(modelRef.current, "latex-compiler", markers);
  }, [monaco]);

  const clearMarkers = useCallback(() => {
    if (!monaco || !modelRef.current) return;
    monaco.editor.setModelMarkers(modelRef.current, "latex-compiler", []);
  }, [monaco]);

  // ── HTTP polling fallback (when WebSocket unavailable) ────────────────────
  // Defined BEFORE triggerCompile so it can be included in its dependency array.
  const _pollForResult = useCallback(async (jobId: string, texContent: string) => {
    const MAX_POLLS = 48; // 12s at 250ms intervals
    for (let i = 0; i < MAX_POLLS; i++) {
      await new Promise(r => setTimeout(r, 250));
      try {
        const res = await fetch(`${API_BASE}/api/latex/result/${jobId}`);
        const data = await res.json();
        if (data.status === "pending") continue;

        if (data.status === "success" || data.status === "fallback") {
          setStatus(data.status === "fallback" ? "fallback" : "success");
          setCompiler(data.compiler ?? "");
          setDurationMs(data.duration_ms ?? 0);
          clearMarkers();
          onCompileSuccess(data.pdf_b64, data.compiler);
          return;
        }

        setStatus("error");
        setErrorMessage(data.error ?? "Compilation failed");
        const markers = parseLatexErrors(data.latex_log ?? "");
        applyMarkers(markers);
        onCompileError(data.error ?? "Compilation failed", markers);
        return;
      } catch {
        continue;
      }
    }
    setStatus("error");
    setErrorMessage("Compile timed out.");
  }, [API_BASE, clearMarkers, applyMarkers, onCompileSuccess, onCompileError]);

  // ── Compile via WebSocket ─────────────────────────────────────────────────
  const triggerCompile = useCallback(async (texContent: string) => {
    // Close any existing WebSocket
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.close();
    }

    setStatus("compiling");
    setErrorMessage("");
    clearMarkers();

    try {
      // 1. Submit compile job
      const res = await fetch(`${API_BASE}/api/latex/compile`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tex_content: texContent, doc_id: docId }),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.detail ?? "Compile submission failed");
      }

      const { job_id } = await res.json();

      // 2. Open WebSocket for result
      const ws = new WebSocket(`${WS_BASE}/api/ws/latex/${job_id}`);
      wsRef.current = ws;

      ws.onmessage = async (event) => {
        const data = JSON.parse(event.data);

        if (data.status === "connected") return; // handshake

        if (data.status === "success" || data.status === "fallback") {
          setStatus(data.status === "fallback" ? "fallback" : "success");
          setCompiler(data.compiler ?? "");
          setDurationMs(data.duration_ms ?? 0);
          clearMarkers();
          onCompileSuccess(data.pdf_b64, data.compiler);

          // Autosave on success (spec: versioning.autosave: 1)
          await fetch(`${API_BASE}/api/latex/save`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              doc_id:      docId,
              tex_content: texContent,
              compiler:    data.compiler,
              is_autosave: true,
            }),
          }).catch(() => {}); // autosave failures are silent

        } else if (data.status === "error" || data.status === "dead_letter") {
          setStatus("error");
          const errMsg = data.error ?? "Compilation failed";
          setErrorMessage(errMsg);
          const markers = parseLatexErrors(data.latex_log ?? "");
          setInlineErrors(markers);
          applyMarkers(markers);
          onCompileError(errMsg, markers);

        } else if (data.status === "timeout") {
          setStatus("error");
          setErrorMessage("Compilation timed out (>15s). Try simplifying the LaTeX source.");
        }

        ws.close();
      };

      ws.onerror = () => {
        // WebSocket failed — fall back to HTTP polling
        _pollForResult(job_id, texContent);
      };

    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Unknown error";
      setStatus("error");
      setErrorMessage(msg);
      onCompileError(msg, []);
    }
  }, [API_BASE, WS_BASE, docId, clearMarkers, applyMarkers, onCompileSuccess, onCompileError, _pollForResult]);

  // Keep ref always pointing to latest triggerCompile (for editor command handler)
  useEffect(() => { triggerCompileRef.current = triggerCompile; }, [triggerCompile]);

  // ── Debounce: fire compile 1500ms after last keystroke ───────────────────
  const handleChange = useCallback((value: string | undefined) => {
    const newContent = value ?? "";
    setContent(newContent);
    setStatus("debouncing");

    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      triggerCompile(newContent);
    }, 1500); // spec: compile.debounce_ms: 1500
  }, [triggerCompile]);

  // ── Ctrl+Enter: immediate compile (bypass debounce) ──────────────────────
  const handleEditorMount = useCallback(
    (editor: MonacoType.editor.IStandaloneCodeEditor, monacoInstance: typeof MonacoType) => {
      editorRef.current = editor;
      modelRef.current  = editor.getModel();

      editor.addCommand(
        monacoInstance.KeyMod.CtrlCmd | monacoInstance.KeyCode.Enter,
        () => {
          if (debounceRef.current) clearTimeout(debounceRef.current);
          // Use ref so this always calls the latest triggerCompile,
          // not the one captured at mount time (stale closure fix)
          triggerCompileRef.current?.(editor.getValue());
        },
      );

      // Initial compile on mount
      triggerCompile(initialContent);
    },
    [initialContent, triggerCompile],
  );

  // ── Cleanup on unmount ────────────────────────────────────────────────────
  useEffect(() => {
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
      if (wsRef.current) wsRef.current.close();
    };
  }, []);

  // ── Status bar colors ─────────────────────────────────────────────────────
  const statusConfig: Record<CompileStatus, { label: string; color: string }> = {
    idle:       { label: "Ready",       color: "text-gray-400" },
    debouncing: { label: "Typing...",   color: "text-yellow-400" },
    compiling:  { label: "Compiling...",color: "text-blue-400" },
    success:    { label: `✓ ${compiler} (${durationMs}ms)`, color: "text-green-400" },
    fallback:   { label: `⚠ Fallback PDF (${durationMs}ms)`, color: "text-amber-400" },
    error:      { label: "✗ Error",     color: "text-red-400" },
  };
  const { label: statusLabel, color: statusColor } = statusConfig[status];

  return (
    <div className="flex flex-col h-full bg-[#0f172a] text-[#e5e7eb]">
      {/* ── Status Bar ───────────────────────────────────────────────────── */}
      <div className="flex items-center justify-between px-4 py-1.5 bg-[#111827] border-b border-gray-800 text-xs">
        <span className="text-gray-500 font-mono">LaTeX Editor</span>
        <div className="flex items-center gap-3">
          <span className={`font-mono ${statusColor}`}>{statusLabel}</span>
          {status !== "compiling" && status !== "debouncing" && (
            <button
              onClick={() => triggerCompile(content)}
              className="px-2 py-0.5 rounded bg-indigo-600 hover:bg-indigo-500 text-white text-xs transition-colors"
            >
              Compile ⌘↵
            </button>
          )}
          {status === "compiling" && (
            <span className="flex items-center gap-1 text-blue-400">
              <span className="inline-block w-2 h-2 rounded-full bg-blue-400 animate-pulse" />
              compiling
            </span>
          )}
        </div>
      </div>

      {/* ── Error Banner ─────────────────────────────────────────────────── */}
      {status === "error" && errorMessage && (
        <div className="px-4 py-2 bg-red-950/60 border-b border-red-800 text-xs text-red-300 font-mono max-h-20 overflow-y-auto">
          <span className="font-bold text-red-400">LaTeX Error: </span>
          {errorMessage}
          {inlineErrors.length > 0 && (
            <span className="ml-2 text-red-500">
              ({inlineErrors.length} inline marker{inlineErrors.length > 1 ? "s" : ""} in editor)
            </span>
          )}
        </div>
      )}

      {/* ── Monaco Editor ────────────────────────────────────────────────── */}
      <div className="flex-1 min-h-0">
        <Editor
          height="100%"
          language="latex"
          theme="latex-dark"
          value={content}
          onChange={handleChange}
          onMount={handleEditorMount}
          options={{
            // Core editing
            readOnly,
            wordWrap:           "on",
            lineNumbers:        "on",
            renderLineHighlight:"all",
            scrollBeyondLastLine: false,
            minimap:            { enabled: false },
            // Font (spec: design_system uses monospace for editor)
            fontFamily:         "'JetBrains Mono', 'Fira Code', 'Cascadia Code', Consolas, monospace",
            fontSize:           13,
            lineHeight:         1.7,
            letterSpacing:      0.3,
            // Autocomplete (spec: editor.autocomplete: 1)
            suggestOnTriggerCharacters: true,
            quickSuggestions:   { other: true, comments: false, strings: false },
            parameterHints:     { enabled: true },
            // Linting (spec: editor.linting: 1)
            // Inline errors set via setModelMarkers (in applyMarkers)
            // Brackets
            bracketPairColorization: { enabled: true },
            matchBrackets:      "always",
            // UX
            cursorBlinking:     "smooth",
            cursorSmoothCaretAnimation: "on",
            smoothScrolling:    true,
            tabSize:            2,
            insertSpaces:       true,
            formatOnPaste:      false,
            formatOnType:       false,
            // Folding
            folding:            true,
            foldingHighlight:   true,
          }}
        />
      </div>
    </div>
  );
}
