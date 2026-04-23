/**
 * Grammar checker using LanguageTool public API.
 * 100% free · No API key · No account · No rate limit for personal use.
 * Docs: https://languagetool.org/http-api/
 */

const LT_API = "https://api.languagetool.org/v2/check";

export interface GrammarIssue {
  message: string;
  shortMessage: string;
  offset: number;
  length: number;
  replacements: string[];
  ruleId: string;
  category: string;
}

export interface GrammarResult {
  hasIssues: boolean;
  issues: GrammarIssue[];
  corrected: string;          // Best-effort auto-corrected text
}

/**
 * Check a single sentence/bullet for grammar issues.
 * Debounce calls in the component — don't call on every keystroke.
 */
export async function checkGrammar(text: string): Promise<GrammarResult> {
  if (!text.trim() || text.trim().length < 5) {
    return { hasIssues: false, issues: [], corrected: text };
  }

  const body = new URLSearchParams({
    text,
    language: "en-US",
    disabledRules: "WHITESPACE_RULE,COMMA_PARENTHESIS_WHITESPACE,UPPERCASE_SENTENCE_START",
  });

  const res = await fetch(LT_API, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: body.toString(),
  });

  if (!res.ok) throw new Error(`LanguageTool error: ${res.status}`);

  const data = await res.json();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const matches: any[] = data.matches ?? [];

  // Filter to grammar/spelling only, skip style suggestions
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const relevant: any[] = matches.filter((m: any) =>
    ["GRAMMAR", "TYPOS", "MISSPELLING"].includes(m.rule?.category?.id ?? "")
    || m.rule?.issueType === "misspelling"
    || m.rule?.issueType === "grammar"
  );

  // Build auto-corrected string
  let corrected = text;
  let offset = 0;
  for (const match of relevant) {
    if (match.replacements?.length > 0) {
      const before = corrected.slice(0, match.offset + offset);
      const after  = corrected.slice(match.offset + offset + match.length);
      const replacement = match.replacements[0].value;
      corrected = before + replacement + after;
      offset += replacement.length - match.length;
    }
  }

  const issues: GrammarIssue[] = relevant.map((m: any) => ({
    message:      m.message ?? "",
    shortMessage: m.shortMessage ?? m.message ?? "",
    offset:       m.offset,
    length:       m.length,
    replacements: (m.replacements ?? []).slice(0, 3).map((r: any) => r.value),
    ruleId:       m.rule?.id ?? "",
    category:     m.rule?.category?.name ?? "",
  }));

  return { hasIssues: issues.length > 0, issues, corrected };
}
