/**
 * LaTeX Autocomplete Provider for Monaco Editor.
 *
 * Provides two categories of completions:
 *
 * 1. COMMANDS — all standard LaTeX commands with:
 *    - Label (the command name)
 *    - Insert text (with snippet placeholders for required args)
 *    - Documentation (shown in hover/suggestion detail pane)
 *    - Kind (Function, Keyword, Snippet)
 *
 * 2. ENVIRONMENTS — \begin{...} snippets that auto-close with \end{...}
 *
 * 3. RESUME SNIPPETS — complete resume section templates
 *    (specific to the ResumeForge LaTeX template structure)
 *
 * Triggered by: typing "\" (backslash) or "\be" etc.
 */

import type * as Monaco from "monaco-editor";

// ─── Command completions ──────────────────────────────────────────────────────
interface LatexCommand {
  label:         string;
  insertText:    string;
  documentation: string;
  kind?:         "function" | "keyword" | "snippet";
}

const LATEX_COMMANDS: LatexCommand[] = [
  // ── Text Formatting ──────────────────────────────────────────────────────
  { label: "textbf",    insertText: "textbf{$1}$0",    documentation: "Bold text", kind: "function" },
  { label: "textit",    insertText: "textit{$1}$0",    documentation: "Italic text", kind: "function" },
  { label: "texttt",    insertText: "texttt{$1}$0",    documentation: "Monospace (teletype) text", kind: "function" },
  { label: "underline", insertText: "underline{$1}$0", documentation: "Underlined text", kind: "function" },
  { label: "emph",      insertText: "emph{$1}$0",      documentation: "Emphasized text (italic in normal, normal in italic)", kind: "function" },
  { label: "textcolor", insertText: "textcolor{$1}{$2}$0", documentation: "Colored text: \\textcolor{color}{text}", kind: "function" },
  { label: "href",      insertText: "href{$1}{$2}$0",  documentation: "Hyperlink: \\href{url}{text}", kind: "function" },
  { label: "url",       insertText: "url{$1}$0",       documentation: "Verbatim URL", kind: "function" },

  // ── Font Sizes ────────────────────────────────────────────────────────────
  { label: "tiny",        insertText: "tiny ",        documentation: "Smallest font size" },
  { label: "scriptsize",  insertText: "scriptsize ",  documentation: "Script size" },
  { label: "footnotesize",insertText: "footnotesize ",documentation: "Footnote size" },
  { label: "small",       insertText: "small ",       documentation: "Small font" },
  { label: "normalsize",  insertText: "normalsize ",  documentation: "Normal font size" },
  { label: "large",       insertText: "large ",       documentation: "Large font" },
  { label: "Large",       insertText: "Large ",       documentation: "Larger font" },
  { label: "LARGE",       insertText: "LARGE ",       documentation: "Even larger font" },
  { label: "huge",        insertText: "huge ",        documentation: "Huge font" },
  { label: "Huge",        insertText: "Huge ",        documentation: "Largest font" },

  // ── Structure ─────────────────────────────────────────────────────────────
  { label: "section",    insertText: "section{$1}$0",    documentation: "Section heading" },
  { label: "subsection", insertText: "subsection{$1}$0", documentation: "Subsection heading" },
  { label: "subsubsection", insertText: "subsubsection{$1}$0", documentation: "Subsubsection heading" },
  { label: "item",       insertText: "item $0",           documentation: "List item" },
  { label: "label",      insertText: "label{$1}$0",       documentation: "Label for cross-reference" },
  { label: "ref",        insertText: "ref{$1}$0",         documentation: "Cross-reference" },

  // ── Spacing ───────────────────────────────────────────────────────────────
  { label: "vspace",    insertText: "vspace{$1}$0",   documentation: "Vertical space: \\vspace{1em}" },
  { label: "hspace",    insertText: "hspace{$1}$0",   documentation: "Horizontal space: \\hspace{1em}" },
  { label: "vfill",     insertText: "vfill ",          documentation: "Fill remaining vertical space" },
  { label: "hfill",     insertText: "hfill ",          documentation: "Fill remaining horizontal space" },
  { label: "newline",   insertText: "newline ",        documentation: "Force new line" },
  { label: "newpage",   insertText: "newpage ",        documentation: "Force new page" },
  { label: "noindent",  insertText: "noindent ",       documentation: "Suppress paragraph indent" },
  { label: "smallskip", insertText: "smallskip ",      documentation: "Small vertical skip" },
  { label: "medskip",   insertText: "medskip ",        documentation: "Medium vertical skip" },
  { label: "bigskip",   insertText: "bigskip ",        documentation: "Large vertical skip" },

  // ── Lines / Rules ─────────────────────────────────────────────────────────
  { label: "hrule",     insertText: "hrule ",          documentation: "Horizontal rule (full width)" },
  { label: "rule",      insertText: "rule{$1}{$2}$0",  documentation: "Rule: \\rule{width}{height}" },
  { label: "hline",     insertText: "hline ",          documentation: "Horizontal line in table" },

  // ── Document Structure ────────────────────────────────────────────────────
  { label: "documentclass", insertText: "documentclass[$1]{$2}$0", documentation: "Document class declaration" },
  { label: "usepackage",    insertText: "usepackage{$1}$0",        documentation: "Load a LaTeX package" },
  { label: "begin",         insertText: "begin{$1}\n\t$0\n\\end{$1}", documentation: "Begin environment" },
  { label: "end",           insertText: "end{$1}$0",               documentation: "End environment" },
];

// ─── Environment snippets ─────────────────────────────────────────────────────
const LATEX_ENVIRONMENTS: { label: string; insertText: string; documentation: string }[] = [
  {
    label: "itemize",
    insertText: "begin{itemize}\n\t\\item $1\n\\end{itemize}$0",
    documentation: "Bullet list",
  },
  {
    label: "enumerate",
    insertText: "begin{enumerate}\n\t\\item $1\n\\end{enumerate}$0",
    documentation: "Numbered list",
  },
  {
    label: "tabular",
    insertText: "begin{tabular}{$1}\n\t$2\n\\end{tabular}$0",
    documentation: "Table: \\begin{tabular}{ll}",
  },
  {
    label: "center",
    insertText: "begin{center}\n\t$1\n\\end{center}$0",
    documentation: "Centered content",
  },
  {
    label: "minipage",
    insertText: "begin{minipage}{$1\\linewidth}\n\t$2\n\\end{minipage}$0",
    documentation: "Minipage: \\begin{minipage}{0.5\\linewidth}",
  },
];

// ─── Resume-specific snippets ─────────────────────────────────────────────────
const RESUME_SNIPPETS: { label: string; insertText: string; documentation: string }[] = [
  {
    label: "resumeExperience",
    documentation: "Complete experience entry block",
    insertText: [
      "resumeSubheading",
      "  {${1:Company Name}}{${2:City, State}}",
      "  {${3:Job Title}}{${4:Month Year -- Month Year}}",
      "  \\resumeItemListStart",
      "    \\resumeItem{${5:Achieved X by doing Y resulting in Z}}",
      "    \\resumeItem{$6}",
      "  \\resumeItemListEnd",
    ].join("\n"),
  },
  {
    label: "resumeProject",
    documentation: "Complete project entry block",
    insertText: [
      "resumeProjectHeading",
      "  {\\textbf{${1:Project Name}} $|$ \\emph{${2:Tech Stack}}}{${3:Year}}",
      "  \\resumeItemListStart",
      "    \\resumeItem{${4:Description}}",
      "  \\resumeItemListEnd",
    ].join("\n"),
  },
  {
    label: "resumeEducation",
    documentation: "Education entry block",
    insertText: [
      "resumeSubheading",
      "  {${1:University Name}}{${2:City, State}}",
      "  {${3:Degree, Major}}{${4:Aug 2019 -- May 2023}}",
    ].join("\n"),
  },
  {
    label: "resumeSkills",
    documentation: "Skills section",
    insertText: [
      "section{Technical Skills}",
      " \\begin{itemize}[leftmargin=0.15in, label={}]",
      "   \\small{\\item{",
      "     \\textbf{Languages}{: ${1:Python, JavaScript, TypeScript}} \\\\",
      "     \\textbf{Frameworks}{: ${2:React, FastAPI, Node.js}} \\\\",
      "     \\textbf{Tools}{: ${3:Git, Docker, Kubernetes}}",
      "   }}",
      " \\end{itemize}",
    ].join("\n"),
  },
];

// ─── Provider Registration ────────────────────────────────────────────────────
export function registerLatexCompletions(monaco: typeof Monaco): void {
  monaco.languages.registerCompletionItemProvider("latex", {
    triggerCharacters: ["\\", "{"],

    provideCompletionItems(
      model: Monaco.editor.ITextModel,
      position: Monaco.Position,
    ): Monaco.languages.CompletionList {
      const lineContent = model.getLineContent(position.lineNumber);
      const charBefore = lineContent.slice(0, position.column - 1);

      // Determine if we're inside a \begin{...} argument
      const inBeginArg = /\\begin\{[^}]*$/.test(charBefore);

      // Find the word being typed (after the last \)
      const wordMatch = charBefore.match(/\\([a-zA-Z]*)$/);
      const prefix = wordMatch ? wordMatch[1] : "";
      const backslashPos = wordMatch
        ? position.column - 1 - wordMatch[0].length
        : position.column - 1;

      const range: Monaco.IRange = {
        startLineNumber: position.lineNumber,
        startColumn:     backslashPos + 1,
        endLineNumber:   position.lineNumber,
        endColumn:       position.column,
      };

      const suggestions: Monaco.languages.CompletionItem[] = [];

      if (inBeginArg) {
        // Only show environment names inside \begin{...}
        LATEX_ENVIRONMENTS.forEach(env => {
          suggestions.push({
            label:            env.label,
            kind:             monaco.languages.CompletionItemKind.Class,
            insertText:       env.label,
            insertTextRules:  monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
            documentation:    env.documentation,
            range,
          });
        });
        return { suggestions };
      }

      // Standard commands
      LATEX_COMMANDS.forEach(cmd => {
        const kindMap = {
          function: monaco.languages.CompletionItemKind.Function,
          keyword:  monaco.languages.CompletionItemKind.Keyword,
          snippet:  monaco.languages.CompletionItemKind.Snippet,
        };
        suggestions.push({
          label:            `\\${cmd.label}`,
          kind:             kindMap[cmd.kind ?? "keyword"],
          insertText:       `\\${cmd.insertText}`,
          insertTextRules:  monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
          documentation:    cmd.documentation,
          detail:           "LaTeX command",
          range,
          sortText:         `0_${cmd.label}`,
        });
      });

      // Environment begin snippets
      LATEX_ENVIRONMENTS.forEach(env => {
        suggestions.push({
          label:            `\\begin{${env.label}}`,
          kind:             monaco.languages.CompletionItemKind.Snippet,
          insertText:       `\\${env.insertText}`,
          insertTextRules:  monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
          documentation:    env.documentation,
          detail:           "LaTeX environment",
          range,
          sortText:         `1_${env.label}`,
        });
      });

      // Resume-specific snippets
      RESUME_SNIPPETS.forEach(snip => {
        suggestions.push({
          label:            `\\${snip.label}`,
          kind:             monaco.languages.CompletionItemKind.Snippet,
          insertText:       `\\${snip.insertText}`,
          insertTextRules:  monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
          documentation:    snip.documentation,
          detail:           "Resume snippet",
          range,
          sortText:         `2_${snip.label}`,
        });
      });

      return { suggestions };
    },
  });
}

// ─── Hover Provider ───────────────────────────────────────────────────────────
export function registerLatexHover(monaco: typeof Monaco): void {
  const commandDocs = Object.fromEntries(
    LATEX_COMMANDS.map(c => [c.label, c.documentation])
  );

  monaco.languages.registerHoverProvider("latex", {
    provideHover(model, position) {
      const word = model.getWordAtPosition(position);
      if (!word) return null;

      const lineContent = model.getLineContent(position.lineNumber);
      const beforeWord = lineContent.slice(0, word.startColumn - 1);
      if (!beforeWord.endsWith("\\")) return null;

      const doc = commandDocs[word.word];
      if (!doc) return null;

      return {
        contents: [
          { value: `**\\${word.word}**` },
          { value: doc },
        ],
      };
    },
  });
}
