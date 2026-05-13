"use client";

import React, {
  useState, useCallback, useEffect, useRef, useMemo,
} from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  Play, Download, FileText, ChevronRight, ChevronDown,
  Bold, Italic, Underline, List, ListOrdered, Table2,
  Hash, Sigma, AlignLeft, Columns2, Eye, Code2,
  AlertCircle, CheckCircle2, Loader2, RefreshCw,
  X, BookOpen, Keyboard, FileCode2, BarChart3,
  ArrowLeft, Maximize2, Minimize2, PanelLeftClose,
  PanelLeftOpen, ChevronUp, MessageSquare, Send, Sparkles,
  KeyRound, Trash2,
} from "lucide-react";

const MonacoEditor = dynamic(() => import("@monaco-editor/react"), { ssr: false });

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";
const WS_BASE  = API_BASE.replace(/^http/, "ws").replace(/^https/, "wss");

// ─── Default starter document ─────────────────────────────────────────────────
const DEFAULT_DOC = `\\documentclass[11pt,letterpaper]{article}
\\usepackage[margin=1in]{geometry}
\\usepackage[T1]{fontenc}
\\usepackage[utf8]{inputenc}
\\usepackage{hyperref}
\\usepackage{enumitem}
\\usepackage{titlesec}

\\titleformat{\\section}{\\large\\bfseries}{}{0em}{}[\\titlerule]
\\setlength{\\parindent}{0pt}
\\setlength{\\parskip}{6pt}

\\begin{document}

% ── Title ──────────────────────────────────────────────────────────────────────
\\begin{center}
  {\\LARGE \\textbf{Your Name}}\\\\[4pt]
  email@example.com \\quad | \\quad linkedin.com/in/yourname \\quad | \\quad github.com/yourname
\\end{center}

\\section{Summary}
A brief professional summary highlighting your key skills and experience.

\\section{Experience}
\\textbf{Senior Software Engineer} \\hfill Jan 2022 -- Present \\\\
\\textit{Acme Corporation} \\hfill New York, NY
\\begin{itemize}[noitemsep,leftmargin=*]
  \\item Led development of microservices architecture serving 500k+ daily users
  \\item Reduced API latency by 40\\% through caching and query optimisation
  \\item Mentored team of 4 engineers; introduced code review best practices
\\end{itemize}

\\textbf{Software Engineer} \\hfill Jun 2019 -- Dec 2021 \\\\
\\textit{Tech Startup} \\hfill San Francisco, CA
\\begin{itemize}[noitemsep,leftmargin=*]
  \\item Built real-time data pipeline processing 1M events/day using Kafka + Spark
  \\item Delivered 3 major product features ahead of schedule
\\end{itemize}

\\section{Education}
\\textbf{B.S. Computer Science} \\hfill May 2019 \\\\
\\textit{State University} \\hfill GPA: 3.8/4.0

\\section{Skills}
\\textbf{Languages:} Python, TypeScript, Go, SQL \\\\
\\textbf{Frameworks:} FastAPI, React, Next.js, Django \\\\
\\textbf{Tools:} Docker, Kubernetes, AWS, PostgreSQL, Redis

\\end{document}`;

// ─── Types ────────────────────────────────────────────────────────────────────
type CompileStatus = "idle" | "compiling" | "success" | "error" | "fallback";
type ViewMode      = "editor" | "split" | "preview";
type RightPanel    = "pdf" | "log" | "shortcuts" | "chat";

interface OutlineItem {
  level:  1 | 2 | 3;
  title:  string;
  line:   number;
}

interface LogEntry {
  type:    "error" | "warning" | "info";
  message: string;
  line?:   number;
}

interface ChatMessage {
  id:        string;
  role:      "user" | "assistant";
  content:   string;
  timestamp: number;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
function parseOutline(src: string): OutlineItem[] {
  const re = /\\(section|subsection|subsubsection)\*?\{([^}]+)\}/g;
  const items: OutlineItem[] = [];
  const lines = src.split("\n");
  lines.forEach((l, i) => {
    let m: RegExpExecArray | null;
    const lineRe = /\\(section|subsection|subsubsection)\*?\{([^}]+)\}/g;
    while ((m = lineRe.exec(l)) !== null) {
      items.push({
        level: m[1] === "section" ? 1 : m[1] === "subsection" ? 2 : 3,
        title: m[2],
        line:  i + 1,
      });
    }
  });
  return items;
}

function parseLog(raw: string): LogEntry[] {
  if (!raw) return [];
  const entries: LogEntry[] = [];
  const lines = raw.split("\n");
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    if (l.startsWith("!")) {
      const ctx   = lines.slice(i, i + 6).join("\n");
      const lineM = ctx.match(/l\.(\d+)/);
      entries.push({ type: "error", message: l.slice(1).trim(), line: lineM ? +lineM[1] : undefined });
    } else if (/LaTeX Warning:|Package Warning:|Overfull|Underfull/.test(l)) {
      entries.push({ type: "warning", message: l.replace(/^.*Warning:\s*/, "").trim() });
    }
  }
  return entries.length ? entries : [{ type: "info", message: raw.slice(0, 600) || "Compilation complete." }];
}

function wordCount(src: string): number {
  return src
    .replace(/\\[a-zA-Z]+(\{[^}]*\}|\[[^\]]*\])*/g, " ")
    .replace(/[%{}$]/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
}

// ─── LaTeX toolbar actions ─────────────────────────────────────────────────────
type ToolbarAction = {
  label:   string;
  icon?:   React.ReactNode;
  title:   string;
  wrap?:   [string, string];   // wrap selection
  insert?: string;             // insert at cursor
  env?:    string;             // insert \begin{env}...\end{env}
};

const TOOLBAR_GROUPS: ToolbarAction[][] = [
  // Text formatting
  [
    { label: "B",     title: "Bold",       wrap: ["\\textbf{", "}"],       icon: <Bold       className="w-3.5 h-3.5" /> },
    { label: "I",     title: "Italic",     wrap: ["\\textit{", "}"],       icon: <Italic     className="w-3.5 h-3.5" /> },
    { label: "U",     title: "Underline",  wrap: ["\\underline{", "}"],    icon: <Underline  className="w-3.5 h-3.5" /> },
    { label: "tt",    title: "Monospace",  wrap: ["\\texttt{", "}"],       icon: <Code2      className="w-3.5 h-3.5" /> },
  ],
  // Structure
  [
    { label: "§",     title: "Section",       insert: "\\section{Title}\n",            icon: <Hash      className="w-3.5 h-3.5" /> },
    { label: "§§",    title: "Subsection",    insert: "\\subsection{Title}\n",         icon: <AlignLeft className="w-3.5 h-3.5" /> },
    { label: "§§§",   title: "Subsubsection", insert: "\\subsubsection{Title}\n" },
  ],
  // Environments
  [
    { label: "• list",  title: "Itemize",   env: "itemize",   icon: <List        className="w-3.5 h-3.5" /> },
    { label: "1. list", title: "Enumerate", env: "enumerate", icon: <ListOrdered className="w-3.5 h-3.5" /> },
    { label: "table",   title: "Table",     icon: <Table2     className="w-3.5 h-3.5" />,
      insert: "\\begin{tabular}{|c|c|c|}\n  \\hline\n  Col 1 & Col 2 & Col 3 \\\\\\\\\n  \\hline\n  A & B & C \\\\\\\\\n  \\hline\n\\end{tabular}\n" },
    { label: "figure",  title: "Figure",
      insert: "\\begin{figure}[h]\n  \\centering\n  % \\includegraphics[width=0.8\\textwidth]{image}\n  \\caption{Caption}\n  \\label{fig:label}\n\\end{figure}\n" },
  ],
  // Math
  [
    { label: "$",    title: "Inline math",   wrap: ["$", "$"],           icon: <Sigma className="w-3.5 h-3.5" /> },
    { label: "$$",   title: "Display math",  wrap: ["\\[\n  ", "\n\\]"] },
    { label: "eqn",  title: "Equation",      env: "equation" },
    { label: "align",title: "Align",         env: "align" },
  ],
  // Misc
  [
    { label: "href", title: "Hyperlink",  insert: "\\href{https://example.com}{link text}" },
    { label: "ref",  title: "Reference",  insert: "\\ref{label}" },
    { label: "cite", title: "Citation",   insert: "\\cite{key}" },
    { label: "\\\\", title: "Line break", insert: "\\\\\\\\" },
  ],
];

// Common symbols
const SYMBOLS = [
  "\\alpha","\\beta","\\gamma","\\delta","\\epsilon","\\theta","\\lambda","\\mu",
  "\\pi","\\sigma","\\omega","\\Omega","\\Delta","\\Sigma","\\Phi","\\Psi",
  "\\rightarrow","\\leftarrow","\\Rightarrow","\\Leftrightarrow","\\to",
  "\\leq","\\geq","\\neq","\\approx","\\equiv","\\pm","\\times","\\div",
  "\\infty","\\partial","\\nabla","\\forall","\\exists","\\in","\\notin",
  "\\cup","\\cap","\\subset","\\subseteq","\\emptyset","\\mathbb{R}",
];

const SHORTCUTS = [
  { keys: "Ctrl + Enter",   desc: "Compile document" },
  { keys: "Ctrl + S",       desc: "Save version" },
  { keys: "Ctrl + B",       desc: "Bold" },
  { keys: "Ctrl + I",       desc: "Italic" },
  { keys: "Ctrl + /",       desc: "Toggle comment" },
  { keys: "Ctrl + D",       desc: "Duplicate line" },
  { keys: "Ctrl + F",       desc: "Find" },
  { keys: "Ctrl + H",       desc: "Find & Replace" },
  { keys: "Alt + ↑/↓",     desc: "Move line up/down" },
  { keys: "Ctrl + Z",       desc: "Undo" },
  { keys: "Ctrl + Shift+Z", desc: "Redo" },
  { keys: "Ctrl + ]",       desc: "Indent" },
  { keys: "Ctrl + [",       desc: "Outdent" },
];

// ─── AI Response Parser — splits text and ```latex code blocks ───────────────
function parseAIResponse(text: string): Array<{ type: "text" | "code"; content: string }> {
  const parts: Array<{ type: "text" | "code"; content: string }> = [];
  const regex = /```(?:latex|tex)?\n?([\s\S]*?)```/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      const t = text.slice(lastIndex, match.index).trim();
      if (t) parts.push({ type: "text", content: t });
    }
    parts.push({ type: "code", content: match[1].trim() });
    lastIndex = match.index + match[0].length;
  }
  if (lastIndex < text.length) {
    const t = text.slice(lastIndex).trim();
    if (t) parts.push({ type: "text", content: t });
  }
  return parts.length ? parts : [{ type: "text", content: text }];
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function OverleafEditorPage() {
  const editorRef  = useRef<any>(null);
  const monacoRef  = useRef<any>(null);
  const wsRef      = useRef<WebSocket | null>(null);
  const debounceRef= useRef<ReturnType<typeof setTimeout> | null>(null);

  const [content,      setContent]      = useState<string>(() => {
    if (typeof window !== "undefined") {
      return localStorage.getItem("rf_latex_doc") ?? DEFAULT_DOC;
    }
    return DEFAULT_DOC;
  });
  const [status,       setStatus]       = useState<CompileStatus>("idle");
  const [pdfB64,       setPdfB64]       = useState("");
  const [latexLog,     setLatexLog]     = useState("");
  const [compileError, setCompileError] = useState("");
  const [compiler,     setCompiler]     = useState("");
  const [viewMode,     setViewMode]     = useState<ViewMode>("split");
  const [rightPanel,   setRightPanel]   = useState<RightPanel>("pdf");
  const [sidebarOpen,  setSidebarOpen]  = useState(true);
  const [autoCompile,  setAutoCompile]  = useState(false);
  const [showSymbols,  setShowSymbols]  = useState(false);
  const [docTitle,     setDocTitle]     = useState("Untitled Document");
  const [titleEditing, setTitleEditing] = useState(false);

  // ── Chat state ──────────────────────────────────────────────────────────────
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>(() => {
    if (typeof window !== "undefined") {
      try { return JSON.parse(localStorage.getItem("rf_latex_chat") ?? "[]"); }
      catch { return []; }
    }
    return [];
  });
  const [chatInput,      setChatInput]      = useState("");
  const [isAiLoading,    setIsAiLoading]    = useState(false);
  const [geminiKey,      setGeminiKey]      = useState<string>(() => {
    if (typeof window !== "undefined") return localStorage.getItem("rf_gemini_key") ?? "";
    return "";
  });
  const [geminiKeyInput, setGeminiKeyInput] = useState("");
  const chatEndRef = useRef<HTMLDivElement>(null);

  // Derived
  const outline  = useMemo(() => parseOutline(content), [content]);
  const words    = useMemo(() => wordCount(content),    [content]);
  const lines    = content.split("\n").length;
  const logItems = useMemo(() => parseLog(latexLog),    [latexLog]);

  // Persist to localStorage
  useEffect(() => {
    const id = setTimeout(() => localStorage.setItem("rf_latex_doc", content), 1000);
    return () => clearTimeout(id);
  }, [content]);

  // Persist chat history
  useEffect(() => {
    localStorage.setItem("rf_latex_chat", JSON.stringify(chatMessages));
  }, [chatMessages]);

  // Auto-scroll chat to bottom
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chatMessages, isAiLoading]);

  // ── Gemini API call ─────────────────────────────────────────────────────────
  const sendChatMessage = useCallback(async () => {
    const msg = chatInput.trim();
    if (!msg || isAiLoading || !geminiKey) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      content: msg,
      timestamp: Date.now(),
    };
    setChatMessages(prev => [...prev, userMsg]);
    setChatInput("");
    setIsAiLoading(true);

    try {
      const systemInstruction = `You are a LaTeX expert assistant embedded in a resume builder.
Help users write, generate, and fix LaTeX code for resumes and documents.
Always provide clean, compilable LaTeX code inside \`\`\`latex code blocks.
Be concise and direct. When generating resume sections, use standard LaTeX formatting.

Current document in the editor:
\`\`\`latex
${content}
\`\`\``;

      // Build conversation history (Gemini alternates user/model)
      const history = chatMessages.map(m => ({
        role: m.role === "user" ? "user" : "model",
        parts: [{ text: m.content }],
      }));

      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${geminiKey}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            system_instruction: { parts: [{ text: systemInstruction }] },
            contents: [...history, { role: "user", parts: [{ text: msg }] }],
            generationConfig: { temperature: 0.4, maxOutputTokens: 2048 },
          }),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error?.message ?? `API error ${res.status}`);
      const aiText = data.candidates?.[0]?.content?.parts?.[0]?.text ?? "No response.";
      setChatMessages(prev => [...prev, {
        id: `a-${Date.now()}`,
        role: "assistant",
        content: aiText,
        timestamp: Date.now(),
      }]);
    } catch (err) {
      setChatMessages(prev => [...prev, {
        id: `err-${Date.now()}`,
        role: "assistant",
        content: `Error: ${err instanceof Error ? err.message : "Request failed"}`,
        timestamp: Date.now(),
      }]);
    } finally {
      setIsAiLoading(false);
    }
  }, [chatInput, chatMessages, content, geminiKey, isAiLoading]);

  // ── Insert AI-generated code into editor ────────────────────────────────────
  const insertToEditor = useCallback((code: string) => {
    if (!editorRef.current) return;
    const editor = editorRef.current;
    const selection = editor.getSelection();
    editor.executeEdits("ai-insert", [{
      identifier: { major: 1, minor: 1 },
      range: selection,
      text: code,
      forceMoveMarkers: true,
    }]);
    editor.focus();
  }, []);

  // Auto-compile debounce
  useEffect(() => {
    if (!autoCompile) return;
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => compile(), 2000);
    return () => { if (debounceRef.current) clearTimeout(debounceRef.current); };
  }, [content, autoCompile]);

  // ── Compile ────────────────────────────────────────────────────────────────
  const compile = useCallback(async () => {
    if (status === "compiling") return;
    setStatus("compiling");
    setPdfB64("");
    setLatexLog("");
    setCompileError("");
    setRightPanel("pdf");

    try {
      const res = await fetch(`${API_BASE}/api/latex/compile`, {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({ tex_content: content }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const { job_id } = await res.json();

      // ── Result handler (shared by WS and HTTP polling) ──────────────────
      const handleResult = (data: any) => {
        setLatexLog(data.latex_log ?? "");
        setCompiler(data.compiler ?? "");
        if (data.status === "success" || data.status === "fallback") {
          setStatus(data.status as CompileStatus);
          setPdfB64(data.pdf_b64 ?? "");
          setRightPanel("pdf");
        } else {
          setStatus("error");
          setCompileError(data.error ?? "Compilation failed.");
          setRightPanel("log");
        }
      };

      // ── HTTP polling fallback (used when WS fails) ──────────────────────
      let pollInterval: ReturnType<typeof setInterval> | null = null;
      const startPolling = () => {
        pollInterval = setInterval(async () => {
          try {
            const r = await fetch(`${API_BASE}/api/latex/result/${job_id}`);
            if (!r.ok) return;
            const data = await r.json();
            if (data.status === "pending") return;
            clearInterval(pollInterval!);
            clearTimeout(timeout);
            handleResult(data);
          } catch { /* keep polling */ }
        }, 1500);
      };

      // ── WebSocket ────────────────────────────────────────────────────────
      if (wsRef.current) wsRef.current.close();
      const ws = new WebSocket(`${WS_BASE}/api/ws/latex/${job_id}`);
      wsRef.current = ws;

      const timeout = setTimeout(() => {
        ws.close();
        if (pollInterval) clearInterval(pollInterval);
        setStatus("error");
        setCompileError("Compilation timed out after 120 seconds.");
        setRightPanel("log");
      }, 120_000);

      ws.onmessage = (ev) => {
        try {
          const data = JSON.parse(ev.data);
          if (data.status === "connected" || data.status === "pending") return;
          clearTimeout(timeout);
          if (pollInterval) clearInterval(pollInterval);
          ws.close();
          handleResult(data);
        } catch { /* ignore parse errors */ }
      };

      ws.onerror = () => {
        // WS failed — fall back to HTTP polling instead of immediately failing
        startPolling();
      };
    } catch (e: any) {
      setStatus("error");
      setCompileError(e.message ?? "Failed to reach compile API.");
      setRightPanel("log");
    }
  }, [content, status]);

  // Keyboard shortcut: Ctrl+Enter → compile
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        e.preventDefault();
        compile();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [compile]);

  // ── Toolbar actions ────────────────────────────────────────────────────────
  const applyAction = useCallback((action: ToolbarAction) => {
    const editor = editorRef.current;
    const monaco = monacoRef.current;
    if (!editor || !monaco) return;

    const selection = editor.getSelection();
    const selectedText = editor.getModel()?.getValueInRange(selection) ?? "";

    let text = "";
    if (action.wrap) {
      text = `${action.wrap[0]}${selectedText || "text"}${action.wrap[1]}`;
    } else if (action.env) {
      text = `\\begin{${action.env}}\n  ${selectedText || "\\item "}\n\\end{${action.env}}\n`;
    } else if (action.insert) {
      text = action.insert;
    }

    editor.executeEdits("toolbar", [{
      range:    selection,
      text,
      forceMoveMarkers: true,
    }]);
    editor.focus();
  }, []);

  // ── Jump to line (outline click) ───────────────────────────────────────────
  const jumpToLine = useCallback((line: number) => {
    const editor = editorRef.current;
    if (!editor) return;
    editor.revealLineInCenter(line);
    editor.setPosition({ lineNumber: line, column: 1 });
    editor.focus();
  }, []);

  // ── Download handlers ──────────────────────────────────────────────────────
  const downloadTex = useCallback(() => {
    const blob = new Blob([content], { type: "text/plain" });
    const url  = URL.createObjectURL(blob);
    const a    = Object.assign(document.createElement("a"), { href: url, download: `${docTitle}.tex` });
    a.click();
    URL.revokeObjectURL(url);
  }, [content, docTitle]);

  const downloadPdf = useCallback(() => {
    if (!pdfB64) return;
    const bytes = Uint8Array.from(atob(pdfB64), c => c.charCodeAt(0));
    const blob  = new Blob([bytes], { type: "application/pdf" });
    const url   = URL.createObjectURL(blob);
    const a     = Object.assign(document.createElement("a"), { href: url, download: `${docTitle}.pdf` });
    a.click();
    URL.revokeObjectURL(url);
  }, [pdfB64, docTitle]);

  // ── Monaco setup ──────────────────────────────────────────────────────────
  const handleEditorMount = useCallback((editor: any, monaco: any) => {
    editorRef.current  = editor;
    monacoRef.current  = monaco;

    // Register LaTeX language if available
    try {
      const { registerLatexLanguage }    = require("@/lib/latexLanguage");
      const { registerLatexCompletions } = require("@/lib/latexCompletions");
      registerLatexLanguage(monaco);
      registerLatexCompletions(monaco);
    } catch { /* language enhancement optional */ }

    // Ctrl+B → bold, Ctrl+I → italic
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyB, () =>
      applyAction({ label: "B", title: "Bold", wrap: ["\\textbf{", "}"] }));
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyI, () =>
      applyAction({ label: "I", title: "Italic", wrap: ["\\textit{", "}"] }));
  }, [applyAction]);

  // ── Status badge ──────────────────────────────────────────────────────────
  const StatusBadge = () => {
    const map: Record<CompileStatus, { icon: React.ReactNode; text: string; cls: string }> = {
      idle:     { icon: <FileCode2 className="w-3.5 h-3.5" />,  text: "Ready",      cls: "text-slate-400" },
      compiling:{ icon: <Loader2   className="w-3.5 h-3.5 animate-spin" />, text: "Compiling…", cls: "text-yellow-400" },
      success:  { icon: <CheckCircle2 className="w-3.5 h-3.5" />, text: compiler ? `OK · ${compiler}` : "Success", cls: "text-emerald-400" },
      fallback: { icon: <CheckCircle2 className="w-3.5 h-3.5" />, text: "Compiled (fallback)", cls: "text-amber-400" },
      error:    { icon: <AlertCircle className="w-3.5 h-3.5" />,  text: "Error",      cls: "text-red-400" },
    };
    const s = map[status];
    return (
      <span className={`flex items-center gap-1.5 text-xs font-medium ${s.cls}`}>
        {s.icon}{s.text}
      </span>
    );
  };

  // ─────────────────────────────────────────────────────────────────────────
  return (
    <div className="h-screen flex flex-col bg-[#1a1a2e] text-slate-100 overflow-hidden">

      {/* ── Top bar ───────────────────────────────────────────────────────── */}
      <header className="flex items-center gap-3 px-4 py-2 bg-[#0f0f1e] border-b border-slate-800 shrink-0">
        {/* Logo + back */}
        <Link href="/" className="flex items-center gap-1.5 text-slate-400 hover:text-white transition-colors mr-1">
          <ArrowLeft className="w-4 h-4" />
          <div className="w-6 h-6 rounded bg-indigo-600 flex items-center justify-center">
            <FileText className="w-3.5 h-3.5 text-white" />
          </div>
        </Link>

        {/* Document title */}
        {titleEditing ? (
          <input
            autoFocus
            className="bg-slate-800 text-white text-sm font-medium px-2 py-1 rounded border border-indigo-500 outline-none w-48"
            value={docTitle}
            onChange={e => setDocTitle(e.target.value)}
            onBlur={() => setTitleEditing(false)}
            onKeyDown={e => e.key === "Enter" && setTitleEditing(false)}
          />
        ) : (
          <button
            onClick={() => setTitleEditing(true)}
            className="text-sm font-medium text-white hover:text-indigo-300 transition-colors"
          >
            {docTitle}
          </button>
        )}

        <div className="flex-1" />

        {/* Status */}
        <StatusBadge />

        {/* Auto-compile toggle */}
        <label className="flex items-center gap-1.5 text-xs text-slate-400 cursor-pointer select-none">
          <div
            onClick={() => setAutoCompile(v => !v)}
            className={`w-8 h-4 rounded-full transition-colors ${autoCompile ? "bg-indigo-600" : "bg-slate-700"} relative`}
          >
            <div className={`absolute top-0.5 w-3 h-3 rounded-full bg-white transition-all ${autoCompile ? "left-4" : "left-0.5"}`} />
          </div>
          Auto
        </label>

        {/* Layout toggles */}
        <div className="flex items-center gap-0.5 bg-slate-800 rounded-lg p-0.5">
          {(["editor","split","preview"] as ViewMode[]).map(m => (
            <button
              key={m}
              onClick={() => setViewMode(m)}
              title={m.charAt(0).toUpperCase() + m.slice(1)}
              className={`px-2 py-1 rounded text-xs transition-colors ${viewMode === m ? "bg-slate-600 text-white" : "text-slate-400 hover:text-white"}`}
            >
              {m === "editor"  && <FileCode2  className="w-3.5 h-3.5" />}
              {m === "split"   && <Columns2   className="w-3.5 h-3.5" />}
              {m === "preview" && <Eye        className="w-3.5 h-3.5" />}
            </button>
          ))}
        </div>

        {/* Compile */}
        <button
          onClick={compile}
          disabled={status === "compiling"}
          className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-sm font-semibold px-4 py-1.5 rounded-lg transition-colors"
        >
          {status === "compiling"
            ? <Loader2 className="w-4 h-4 animate-spin" />
            : <Play    className="w-4 h-4" />
          }
          Compile
          <span className="text-xs text-emerald-200 hidden sm:inline">⌘↵</span>
        </button>

        {/* Downloads */}
        <button onClick={downloadTex} title="Download .tex" className="text-slate-400 hover:text-white transition-colors">
          <FileText className="w-4 h-4" />
        </button>
        <button onClick={downloadPdf} disabled={!pdfB64} title="Download PDF" className="text-slate-400 hover:text-white transition-colors disabled:opacity-30">
          <Download className="w-4 h-4" />
        </button>
      </header>

      {/* ── LaTeX toolbar ─────────────────────────────────────────────────── */}
      <div className="flex items-center gap-1 px-3 py-1.5 bg-[#12122a] border-b border-slate-800 shrink-0 overflow-x-auto">
        {TOOLBAR_GROUPS.map((group, gi) => (
          <React.Fragment key={gi}>
            {gi > 0 && <div className="w-px h-5 bg-slate-700 mx-1 shrink-0" />}
            {group.map(action => (
              <button
                key={action.title}
                onClick={() => applyAction(action)}
                title={action.title}
                className="flex items-center gap-1 px-2 py-1 rounded text-xs text-slate-300 hover:bg-slate-700 hover:text-white transition-colors whitespace-nowrap shrink-0"
              >
                {action.icon ?? action.label}
              </button>
            ))}
          </React.Fragment>
        ))}
        <div className="w-px h-5 bg-slate-700 mx-1 shrink-0" />
        {/* Symbol picker toggle */}
        <button
          onClick={() => setShowSymbols(v => !v)}
          title="Symbols"
          className={`flex items-center gap-1 px-2 py-1 rounded text-xs transition-colors shrink-0 ${showSymbols ? "bg-slate-700 text-white" : "text-slate-300 hover:bg-slate-700 hover:text-white"}`}
        >
          <Sigma className="w-3.5 h-3.5" /> Symbols
        </button>
      </div>

      {/* ── Symbol picker ─────────────────────────────────────────────────── */}
      {showSymbols && (
        <div className="px-3 py-2 bg-[#0f0f1e] border-b border-slate-800 shrink-0">
          <div className="flex flex-wrap gap-1 max-h-24 overflow-y-auto">
            {SYMBOLS.map(sym => (
              <button
                key={sym}
                title={sym}
                onClick={() => {
                  const editor = editorRef.current;
                  if (!editor) return;
                  const sel = editor.getSelection();
                  editor.executeEdits("symbol", [{ range: sel, text: sym }]);
                  editor.focus();
                }}
                className="px-2 py-0.5 bg-slate-800 hover:bg-slate-700 rounded text-xs font-mono text-slate-200 transition-colors"
              >
                {sym}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* ── Main workspace ────────────────────────────────────────────────── */}
      <div className="flex flex-1 overflow-hidden">

        {/* ── Left sidebar ──────────────────────────────────────────────────*/}
        {sidebarOpen && (
          <aside className="w-52 shrink-0 bg-[#0f0f1e] border-r border-slate-800 flex flex-col overflow-hidden">
            {/* Outline */}
            <div className="px-3 pt-3 pb-1 flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-1">
                <BookOpen className="w-3 h-3" /> Outline
              </span>
            </div>
            <div className="flex-1 overflow-y-auto px-2 pb-2">
              {outline.length === 0 ? (
                <p className="text-xs text-slate-600 px-2 py-1 italic">No sections yet</p>
              ) : (
                outline.map((item, i) => (
                  <button
                    key={i}
                    onClick={() => jumpToLine(item.line)}
                    className="w-full text-left px-2 py-1 rounded text-xs text-slate-300 hover:bg-slate-800 hover:text-white transition-colors flex items-center gap-1"
                    style={{ paddingLeft: `${(item.level - 1) * 12 + 8}px` }}
                  >
                    {item.level === 1 && <Hash      className="w-3 h-3 text-indigo-400 shrink-0" />}
                    {item.level === 2 && <ChevronRight className="w-3 h-3 text-slate-500 shrink-0" />}
                    {item.level === 3 && <ChevronRight className="w-3 h-3 text-slate-600 shrink-0" />}
                    <span className="truncate">{item.title}</span>
                  </button>
                ))
              )}
            </div>

            {/* Stats */}
            <div className="border-t border-slate-800 px-3 py-2 space-y-0.5">
              <div className="flex justify-between text-xs text-slate-500">
                <span>Words</span><span className="text-slate-300">{words.toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-xs text-slate-500">
                <span>Lines</span><span className="text-slate-300">{lines.toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-xs text-slate-500">
                <span>Chars</span><span className="text-slate-300">{content.length.toLocaleString()}</span>
              </div>
            </div>

            {/* Errors summary */}
            {status === "error" && (
              <div className="border-t border-slate-800 px-3 py-2">
                <p className="text-xs text-red-400 font-medium flex items-center gap-1">
                  <AlertCircle className="w-3 h-3" />
                  {logItems.filter(l => l.type === "error").length} error(s)
                </p>
              </div>
            )}
          </aside>
        )}

        {/* Sidebar toggle tab */}
        <button
          onClick={() => setSidebarOpen(v => !v)}
          className="absolute left-0 top-1/2 -translate-y-1/2 z-10 bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white p-1 rounded-r transition-colors"
          style={{ marginLeft: sidebarOpen ? "208px" : "0px", transition: "margin 0.2s" }}
          title={sidebarOpen ? "Hide sidebar" : "Show sidebar"}
        >
          {sidebarOpen ? <PanelLeftClose className="w-3.5 h-3.5" /> : <PanelLeftOpen className="w-3.5 h-3.5" />}
        </button>

        {/* ── Editor ──────────────────────────────────────────────────────── */}
        {(viewMode === "editor" || viewMode === "split") && (
          <div className={`flex flex-col ${viewMode === "split" ? "flex-1" : "flex-1"} overflow-hidden min-w-0`}>
            <MonacoEditor
              height="100%"
              language="latex"
              theme="vs-dark"
              value={content}
              onChange={v => setContent(v ?? "")}
              onMount={handleEditorMount}
              options={{
                fontSize:          14,
                fontFamily:        '"JetBrains Mono", "Fira Code", "Cascadia Code", monospace',
                fontLigatures:     true,
                lineNumbers:       "on",
                minimap:           { enabled: viewMode === "split" ? false : true },
                wordWrap:          "on",
                scrollBeyondLastLine: false,
                automaticLayout:   true,
                bracketPairColorization: { enabled: true },
                renderLineHighlight:"all",
                cursorBlinking:    "smooth",
                smoothScrolling:   true,
                padding:           { top: 12, bottom: 12 },
                suggest:           { showWords: true },
                quickSuggestions:  { other: true, comments: false, strings: false },
              }}
            />
          </div>
        )}

        {/* ── Right panel: PDF / Log / Shortcuts ──────────────────────────── */}
        {(viewMode === "preview" || viewMode === "split") && (
          <div className={`flex flex-col bg-[#1e1e2e] border-l border-slate-800 ${viewMode === "split" ? "w-[48%]" : "flex-1"} overflow-hidden`}>

            {/* Panel tab bar */}
            <div className="flex items-center border-b border-slate-800 bg-[#0f0f1e] shrink-0">
              {(["pdf","log","shortcuts","chat"] as RightPanel[]).map(p => (
                <button
                  key={p}
                  onClick={() => setRightPanel(p)}
                  className={`px-4 py-2 text-xs font-medium border-b-2 transition-colors ${
                    rightPanel === p
                      ? "border-indigo-500 text-white"
                      : "border-transparent text-slate-400 hover:text-slate-200"
                  }`}
                >
                  {p === "pdf"       && <span className="flex items-center gap-1"><Eye           className="w-3 h-3" /> PDF</span>}
                  {p === "log"       && <span className="flex items-center gap-1"><BarChart3      className="w-3 h-3" />
                    Log {logItems.filter(l => l.type==="error").length > 0 && (
                      <span className="bg-red-600 text-white text-[10px] rounded-full px-1">
                        {logItems.filter(l => l.type==="error").length}
                      </span>
                    )}
                  </span>}
                  {p === "shortcuts" && <span className="flex items-center gap-1"><Keyboard       className="w-3 h-3" /> Keys</span>}
                  {p === "chat"      && <span className="flex items-center gap-1"><MessageSquare  className="w-3 h-3" /> AI</span>}
                </button>
              ))}

              {pdfB64 && rightPanel === "pdf" && (
                <button onClick={downloadPdf} className="ml-auto mr-2 text-slate-400 hover:text-white transition-colors" title="Download PDF">
                  <Download className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* PDF viewer */}
            {rightPanel === "pdf" && (
              <div className="flex-1 overflow-hidden">
                {pdfB64 ? (
                  <iframe
                    src={`data:application/pdf;base64,${pdfB64}`}
                    className="w-full h-full border-0"
                    title="Compiled PDF"
                  />
                ) : (
                  <div className="flex flex-col items-center justify-center h-full gap-3 text-slate-500">
                    {status === "compiling" ? (
                      <>
                        <Loader2 className="w-8 h-8 animate-spin text-indigo-400" />
                        <p className="text-sm">Compiling…</p>
                      </>
                    ) : status === "error" ? (
                      <>
                        <AlertCircle className="w-8 h-8 text-red-400" />
                        <p className="text-sm text-red-400">Compilation failed</p>
                        <p className="text-xs text-slate-500">Check the Log tab</p>
                      </>
                    ) : (
                      <>
                        <FileText className="w-8 h-8" />
                        <p className="text-sm">Click Compile to generate PDF</p>
                        <kbd className="text-xs bg-slate-800 px-2 py-1 rounded">⌘ + Enter</kbd>
                      </>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Log viewer */}
            {rightPanel === "log" && (
              <div className="flex-1 overflow-y-auto p-3 font-mono text-xs">
                {logItems.length === 0 ? (
                  <p className="text-slate-500 italic">No log output yet. Compile first.</p>
                ) : (
                  logItems.map((entry, i) => (
                    <div
                      key={i}
                      className={`mb-2 p-2 rounded border-l-2 ${
                        entry.type === "error"   ? "bg-red-950/40 border-red-500 text-red-300"    :
                        entry.type === "warning" ? "bg-amber-950/40 border-amber-500 text-amber-300" :
                                                   "bg-slate-800/50 border-slate-600 text-slate-400"
                      }`}
                    >
                      <div className="flex items-center gap-2 mb-1">
                        {entry.type === "error"   && <AlertCircle    className="w-3 h-3 shrink-0" />}
                        {entry.type === "warning" && <AlertCircle    className="w-3 h-3 shrink-0 text-amber-400" />}
                        {entry.type === "info"    && <CheckCircle2   className="w-3 h-3 shrink-0 text-slate-400" />}
                        <span className="font-semibold uppercase text-[10px] tracking-wider">{entry.type}</span>
                        {entry.line && (
                          <button
                            onClick={() => jumpToLine(entry.line!)}
                            className="ml-auto text-indigo-400 hover:text-indigo-300"
                          >
                            Line {entry.line}
                          </button>
                        )}
                      </div>
                      <p className="break-words">{entry.message}</p>
                    </div>
                  ))
                )}
                {compileError && (
                  <div className="mt-2 p-2 rounded border-l-2 bg-red-950/40 border-red-500 text-red-300">
                    <p className="font-semibold text-[10px] uppercase mb-1">Connection Error</p>
                    <p>{compileError}</p>
                  </div>
                )}
              </div>
            )}

            {/* Keyboard shortcuts */}
            {rightPanel === "shortcuts" && (
              <div className="flex-1 overflow-y-auto p-4">
                <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">
                  Keyboard Shortcuts
                </h3>
                <div className="space-y-1">
                  {SHORTCUTS.map((s, i) => (
                    <div key={i} className="flex items-center justify-between py-1.5 border-b border-slate-800/60">
                      <span className="text-xs text-slate-400">{s.desc}</span>
                      <kbd className="text-[11px] font-mono bg-slate-800 text-slate-200 px-2 py-0.5 rounded">
                        {s.keys}
                      </kbd>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* ── AI Chat panel ── */}
            {rightPanel === "chat" && (
              <div className="flex-1 flex flex-col overflow-hidden">

                {/* Header */}
                <div className="flex items-center justify-between px-4 py-2.5 border-b border-slate-800 shrink-0">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
                    <span className="text-xs font-semibold text-slate-200">LaTeX AI</span>
                    <span className="text-[10px] text-slate-500 bg-slate-800 px-1.5 py-0.5 rounded-full">Gemini Flash</span>
                  </div>
                  <div className="flex items-center gap-2">
                    {geminiKey && (
                      <button
                        onClick={() => { setGeminiKey(""); localStorage.removeItem("rf_gemini_key"); }}
                        title="Remove API key"
                        className="text-slate-600 hover:text-amber-400 transition-colors"
                      >
                        <KeyRound className="w-3 h-3" />
                      </button>
                    )}
                    {chatMessages.length > 0 && (
                      <button
                        onClick={() => setChatMessages([])}
                        title="Clear chat"
                        className="text-slate-600 hover:text-red-400 transition-colors"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </div>

                {/* API key setup */}
                {!geminiKey && (
                  <div className="p-4 border-b border-slate-800 bg-slate-900/60 shrink-0">
                    <p className="text-xs text-slate-400 mb-2.5 flex items-center gap-1.5">
                      <KeyRound className="w-3 h-3 text-indigo-400" /> Enter your Gemini API key
                    </p>
                    <div className="flex gap-2">
                      <input
                        type="password"
                        value={geminiKeyInput}
                        onChange={e => setGeminiKeyInput(e.target.value)}
                        onKeyDown={e => {
                          if (e.key === "Enter") {
                            const k = geminiKeyInput.trim();
                            if (k) { setGeminiKey(k); localStorage.setItem("rf_gemini_key", k); setGeminiKeyInput(""); }
                          }
                        }}
                        placeholder="AIza..."
                        className="flex-1 text-xs bg-slate-800 text-slate-200 border border-slate-700 rounded-lg px-3 py-1.5 focus:outline-none focus:border-indigo-500 placeholder:text-slate-600"
                      />
                      <button
                        onClick={() => {
                          const k = geminiKeyInput.trim();
                          if (k) { setGeminiKey(k); localStorage.setItem("rf_gemini_key", k); setGeminiKeyInput(""); }
                        }}
                        className="text-xs bg-indigo-600 hover:bg-indigo-500 text-white px-3 py-1.5 rounded-lg transition-colors shrink-0"
                      >
                        Save
                      </button>
                    </div>
                    <p className="text-[10px] text-slate-600 mt-1.5">Stored locally · Free key at aistudio.google.com</p>
                  </div>
                )}

                {/* Messages area */}
                <div className="flex-1 overflow-y-auto p-3 space-y-3">
                  {chatMessages.length === 0 && (
                    <div className="text-center py-10">
                      <Sparkles className="w-7 h-7 text-indigo-400/30 mx-auto mb-3" />
                      <p className="text-xs text-slate-500">Ask anything about LaTeX</p>
                      <p className="text-[10px] text-slate-600 mt-1">Paste resume text to get LaTeX code</p>
                    </div>
                  )}

                  {chatMessages.map(msg => (
                    <div key={msg.id} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
                      <div className={`max-w-[88%] rounded-2xl px-3 py-2 text-xs leading-relaxed ${
                        msg.role === "user"
                          ? "bg-indigo-600 text-white rounded-br-sm"
                          : "bg-slate-800 text-slate-200 rounded-bl-sm"
                      }`}>
                        {msg.role === "assistant" ? (
                          <div className="space-y-2">
                            {parseAIResponse(msg.content).map((part, i) =>
                              part.type === "code" ? (
                                <div key={i} className="mt-1">
                                  <div className="flex items-center justify-between mb-1">
                                    <span className="text-[10px] text-slate-500 font-mono">LaTeX</span>
                                    <button
                                      onClick={() => insertToEditor(part.content)}
                                      className="text-[10px] text-indigo-400 hover:text-indigo-300 transition-colors font-medium"
                                    >
                                      Insert ↗
                                    </button>
                                  </div>
                                  <pre className="bg-slate-900/80 border border-slate-700/50 rounded-lg p-2.5 overflow-x-auto text-emerald-300 text-[10px] leading-relaxed font-mono whitespace-pre-wrap">
                                    {part.content}
                                  </pre>
                                </div>
                              ) : (
                                <p key={i} className="whitespace-pre-wrap">{part.content}</p>
                              )
                            )}
                          </div>
                        ) : (
                          <p className="whitespace-pre-wrap">{msg.content}</p>
                        )}
                      </div>
                    </div>
                  ))}

                  {/* Typing indicator */}
                  {isAiLoading && (
                    <div className="flex justify-start">
                      <div className="bg-slate-800 rounded-2xl rounded-bl-sm px-4 py-3">
                        <div className="flex items-center gap-1">
                          <div className="w-1.5 h-1.5 bg-indigo-400 rounded-full animate-bounce" style={{ animationDelay: "0ms" }} />
                          <div className="w-1.5 h-1.5 bg-indigo-400 rounded-full animate-bounce" style={{ animationDelay: "150ms" }} />
                          <div className="w-1.5 h-1.5 bg-indigo-400 rounded-full animate-bounce" style={{ animationDelay: "300ms" }} />
                        </div>
                      </div>
                    </div>
                  )}

                  <div ref={chatEndRef} />
                </div>

                {/* Input area */}
                {geminiKey && (
                  <div className="p-3 border-t border-slate-800 shrink-0">
                    <div className="flex items-end gap-2">
                      <textarea
                        value={chatInput}
                        onChange={e => setChatInput(e.target.value)}
                        onKeyDown={e => {
                          if (e.key === "Enter" && !e.shiftKey) {
                            e.preventDefault();
                            sendChatMessage();
                          }
                        }}
                        placeholder="Ask for LaTeX, paste resume text…"
                        rows={2}
                        className="flex-1 text-xs bg-slate-800 text-slate-200 border border-slate-700 rounded-xl px-3 py-2 focus:outline-none focus:border-indigo-500 resize-none placeholder:text-slate-600"
                      />
                      <button
                        onClick={sendChatMessage}
                        disabled={!chatInput.trim() || isAiLoading}
                        className="p-2.5 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 disabled:cursor-not-allowed text-white rounded-xl transition-colors shrink-0"
                      >
                        {isAiLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                      </button>
                    </div>
                    <p className="text-[10px] text-slate-600 mt-1.5">Enter to send · Shift+Enter for newline</p>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
