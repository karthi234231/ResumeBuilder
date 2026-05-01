/**
 * LaTeX Monarch Language Definition for Monaco Editor.
 *
 * Architecture Decision (ADR-002-D): Custom Monarch tokenizer vs TextMate grammar
 * ─────────────────────────────────────────────────────────────────────────────
 * TextMate grammars (.tmLanguage) require vscode-textmate for tokenization —
 * an additional 200KB dependency that is hard to load in a Next.js static export.
 * Monaco's built-in Monarch tokenizer is:
 *   - Tree-shakeable (already in the monaco bundle)
 *   - Sufficient for resume LaTeX (no math, no complex macros)
 *   - Easier to extend with custom resume-specific commands
 *
 * Tokenizer covers:
 *   - Commands: \command, \begin{env}, \end{env}
 *   - Environments: itemize, enumerate, document, tabular, etc.
 *   - Arguments: {content}, [optional]
 *   - Comments: % ...
 *   - Special chars: &, ~, ^, _, #
 *   - Strings within \text{...}, \textbf{...}, \textit{...}
 *   - Math (inline $...$) — highlighted but not deeply tokenized
 */

import type * as Monaco from "monaco-editor";

export const LATEX_LANGUAGE_ID = "latex";

export function registerLatexLanguage(monaco: typeof Monaco): void {
  // Avoid double-registration
  const existing = monaco.languages.getLanguages().find(l => l.id === LATEX_LANGUAGE_ID);
  if (existing) return;

  monaco.languages.register({ id: LATEX_LANGUAGE_ID, extensions: [".tex"] });

  monaco.languages.setMonarchTokensProvider(LATEX_LANGUAGE_ID, {
    defaultToken: "text",
    tokenPostfix: ".latex",

    // ── Keywords ──────────────────────────────────────────────────────────────
    environments: [
      "document", "abstract", "itemize", "enumerate", "description",
      "figure", "table", "tabular", "array", "equation", "align",
      "verbatim", "lstlisting", "minipage", "center", "flushleft",
      "flushright", "multicols", "tikzpicture",
    ],

    commands: [
      // Structure
      "documentclass", "usepackage", "begin", "end", "input", "include",
      // Text formatting
      "textbf", "textit", "texttt", "textrm", "textsf", "underline",
      "emph", "text", "mbox",
      // Font size
      "tiny", "scriptsize", "footnotesize", "small", "normalsize",
      "large", "Large", "LARGE", "huge", "Huge",
      // Sectioning
      "part", "chapter", "section", "subsection", "subsubsection",
      "paragraph", "subparagraph", "title", "author", "date", "maketitle",
      // Lists
      "item",
      // Spacing
      "vspace", "hspace", "vfill", "hfill", "newline", "linebreak",
      "pagebreak", "newpage", "noindent", "indent",
      "smallskip", "medskip", "bigskip",
      // Rules
      "hrule", "rule", "hline",
      // Hyperlinks
      "href", "url", "hyperref",
      // Colors
      "color", "textcolor", "colorbox", "fcolorbox",
      // Resume-specific
      "resumeItem", "resumeSubheading", "resumeSubItem",
      "resumeProjectHeading", "resumeSubHeadingListStart",
      "resumeSubHeadingListEnd", "resumeItemListStart", "resumeItemListEnd",
    ],

    // ── Tokenizer States ──────────────────────────────────────────────────────
    tokenizer: {
      root: [
        // Comments: % to end of line
        [/%.*$/, "comment"],

        // Math: $...$ and $$...$$
        [/\$\$/, { token: "string.math", next: "@mathDouble" }],
        [/\$/, { token: "string.math", next: "@mathInline" }],

        // \begin{env} and \end{env}
        [/\\(begin|end)\{/, { token: "keyword.control", next: "@envName" }],

        // Named commands that are known keywords
        [/\\([a-zA-Z@]+)/, {
          cases: {
            "@commands":    "keyword",
            "@environments":"keyword.env",
            "@default":     "variable",
          },
        }],

        // Backslash-special: \\, \{, \}, \%, etc.
        [/\\[^a-zA-Z]/, "string.escape"],

        // Braces (arguments)
        [/\{/, { token: "delimiter.curly.open",  bracket: "@open" }],
        [/\}/, { token: "delimiter.curly.close", bracket: "@close" }],

        // Square brackets (optional args)
        [/\[/, { token: "delimiter.square.open",  bracket: "@open" }],
        [/\]/, { token: "delimiter.square.close", bracket: "@close" }],

        // Special LaTeX characters
        [/[&~^_#]/, "string.special"],

        // Plain text
        [/[^\\${}[\]%&~^_#]+/, "text"],
      ],

      envName: [
        [/[a-zA-Z*@]+/, {
          cases: {
            "@environments": "keyword.env",
            "@default":      "type",
          },
        }],
        [/\}/, { token: "delimiter.curly.close", next: "@pop" }],
      ],

      mathInline: [
        [/\$/, { token: "string.math", next: "@pop" }],
        [/[^$]+/, "string.math"],
      ],

      mathDouble: [
        [/\$\$/, { token: "string.math", next: "@pop" }],
        [/[^$]+/, "string.math"],
      ],
    },
  } as Monaco.languages.IMonarchLanguage);

  // ── Theme colors for tokens ─────────────────────────────────────────────────
  monaco.editor.defineTheme("latex-dark", {
    base: "vs-dark",
    inherit: true,
    rules: [
      { token: "comment.latex",               foreground: "6b7280", fontStyle: "italic" },
      { token: "keyword.latex",               foreground: "818cf8" }, // indigo — \commands
      { token: "keyword.control.latex",       foreground: "a78bfa" }, // violet — \begin \end
      { token: "keyword.env.latex",           foreground: "34d399" }, // emerald — env names
      { token: "type.latex",                  foreground: "6ee7b7" }, // custom envs
      { token: "variable.latex",              foreground: "93c5fd" }, // unknown commands
      { token: "string.math.latex",           foreground: "fbbf24" }, // math
      { token: "string.escape.latex",         foreground: "f87171" }, // \\, \{
      { token: "string.special.latex",        foreground: "fb923c" }, // & ~ ^ _
      { token: "delimiter.curly.open.latex",  foreground: "e5e7eb" },
      { token: "delimiter.curly.close.latex", foreground: "e5e7eb" },
      { token: "text.latex",                  foreground: "d1d5db" },
    ],
    colors: {
      "editor.background":          "#0f172a",
      "editor.foreground":          "#e5e7eb",
      "editor.lineHighlightBackground": "#1e293b",
      "editorLineNumber.foreground":    "#4b5563",
      "editorGutter.background":        "#0f172a",
      "editor.selectionBackground":     "#3730a380",
      "editorCursor.foreground":        "#818cf8",
    },
  });
}
