export interface BuzzwordMatch {
  word: string;
  index: number;
  length: number;
  type: "buzzword" | "weak-verb" | "filler";
  suggestion: string;
}

export interface BuzzwordResult {
  matches: BuzzwordMatch[];
  score: number; // 0=clean, higher=more buzzwords
  summary: string;
}

const WEAK_VERBS: Record<string, string> = {
  "worked on": "built / developed / engineered",
  "helped with": "supported / contributed to / enabled",
  "was responsible for": "led / managed / owned",
  "assisted in": "collaborated on / contributed to",
  "participated in": "contributed to / drove",
  "involved in": "led / built / contributed to",
  "dealt with": "resolved / managed / handled",
  "did": "executed / implemented / developed",
  "made": "built / created / engineered",
  "got": "achieved / secured / earned",
  "used": "leveraged / utilized / applied",
  "handled": "managed / led / resolved",
  "did work on": "developed / delivered",
};

const BUZZWORDS: Record<string, string> = {
  "synergy": "collaboration / joint effort",
  "synergize": "collaborate / align",
  "leverage": "use / apply / build on",
  "leveraged": "used / applied / built on",
  "leveraging": "using / applying",
  "paradigm shift": "major change / transformation",
  "think outside the box": "solved creatively / innovated",
  "proactive": "initiative-taking / self-directed",
  "results-driven": "results-focused (be specific — add a metric)",
  "go-getter": "high achiever (add a metric)",
  "passionate": "committed (add a concrete example)",
  "dynamic": "adaptable / high-impact",
  "guru": "expert / specialist",
  "ninja": "expert / specialist",
  "rockstar": "high performer",
  "wizard": "expert / specialist",
  "visionary": "strategic leader",
  "innovative": "novel / first-of-its-kind (add context)",
  "cutting-edge": "modern / state-of-the-art",
  "best-in-class": "top-tier (add evidence)",
  "world-class": "top-tier (add evidence)",
  "game-changer": "transformative solution (add specifics)",
  "disruptive": "transformative / market-shifting",
  "robust": "reliable / scalable / high-performance",
  "scalable": "horizontally scalable / handles N req/s (add numbers)",
  "seamless": "smooth / frictionless (add specifics)",
  "holistic": "end-to-end / comprehensive",
  "ecosystem": "platform / system / toolchain",
  "bandwidth": "capacity / time / resources",
  "deep dive": "thorough analysis / detailed investigation",
  "circle back": "follow up / revisit",
  "move the needle": "improve metrics / drive results",
  "low-hanging fruit": "quick wins / easy optimizations",
};

const FILLER_PHRASES: Record<string, string> = {
  "various": "specify what",
  "multiple": "specify how many",
  "several": "specify how many",
  "etc": "list all items",
  "and so on": "list all items",
  "many": "specify how many",
  "a lot of": "specify quantity",
  "different": "list specifically",
};

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function detectBuzzwords(text: string): BuzzwordResult {
  const matches: BuzzwordMatch[] = [];
  const lower = text.toLowerCase();

  const checkMap = (
    map: Record<string, string>,
    type: BuzzwordMatch["type"]
  ) => {
    for (const [phrase, suggestion] of Object.entries(map)) {
      const regex = new RegExp(`\\b${escapeRegex(phrase)}\\b`, "gi");
      let m: RegExpExecArray | null;
      while ((m = regex.exec(lower)) !== null) {
        matches.push({
          word: text.slice(m.index, m.index + phrase.length),
          index: m.index,
          length: phrase.length,
          type,
          suggestion,
        });
      }
    }
  };

  checkMap(WEAK_VERBS, "weak-verb");
  checkMap(BUZZWORDS, "buzzword");
  checkMap(FILLER_PHRASES, "filler");

  // Deduplicate overlapping matches (keep first)
  const deduped = matches
    .sort((a, b) => a.index - b.index)
    .filter((m, i, arr) => {
      if (i === 0) return true;
      const prev = arr[i - 1];
      return m.index >= prev.index + prev.length;
    });

  const score = deduped.length;
  let summary = "Clean — no buzzwords or weak verbs found.";
  if (score >= 1 && score <= 2)
    summary = `${score} minor issue${score > 1 ? "s" : ""} found — easy to fix.`;
  else if (score >= 3 && score <= 5)
    summary = `${score} buzzwords/weak verbs found — tighten up your language.`;
  else if (score > 5)
    summary = `${score} issues found — significant cleanup needed for ATS and recruiter reads.`;

  return { matches: deduped, score, summary };
}

/** Highlight buzzwords in text for display */
export function highlightBuzzwords(
  text: string,
  matches: BuzzwordMatch[]
): Array<{ text: string; highlight?: BuzzwordMatch }> {
  if (matches.length === 0) return [{ text }];

  const segments: Array<{ text: string; highlight?: BuzzwordMatch }> = [];
  let cursor = 0;

  for (const m of matches) {
    if (m.index > cursor) {
      segments.push({ text: text.slice(cursor, m.index) });
    }
    segments.push({
      text: text.slice(m.index, m.index + m.length),
      highlight: m,
    });
    cursor = m.index + m.length;
  }

  if (cursor < text.length) {
    segments.push({ text: text.slice(cursor) });
  }

  return segments;
}
