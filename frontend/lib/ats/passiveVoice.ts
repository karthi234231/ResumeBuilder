export interface PassiveVoiceMatch {
  text: string;
  suggestion: string;
  type: "passive" | "buzzword" | "weak_phrase";
}

export interface WritingQualityResult {
  matches: PassiveVoiceMatch[];
  passiveCount: number;
  buzzwordCount: number;
  weakPhraseCount: number;
  score: number;
  label: string;
}

const BUZZWORDS: string[] = [
  "passionate",
  "team player",
  "self-starter",
  "go-getter",
  "results-driven",
  "detail-oriented",
  "hard-working",
  "dynamic",
  "motivated",
  "synergy",
  "leverage",
  "paradigm shift",
  "think outside the box",
  "value-add",
  "proactive",
  "strategic thinker",
  "thought leader",
  "guru",
  "ninja",
  "rockstar",
  "innovative",
  "cutting-edge",
  "best-in-class",
  "world-class",
  "game-changer",
];

const WEAK_PHRASES: string[] = [
  "responsible for",
  "worked on",
  "helped with",
  "assisted in",
  "duties included",
  "tasks included",
  "job was to",
  "role was to",
  "in charge of",
  "involved in",
  "participated in",
  "contributed to",
];

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function detectPassiveVoice(text: string): PassiveVoiceMatch[] {
  const results: PassiveVoiceMatch[] = [];
  const seen = new Set<string>();

  const auxiliaryPattern = /\b(was|were|been|is|are|has\s+been|have\s+been|had\s+been)\s+(?:\w+\s+){0,2}?\w+(?:ed|en|n)\b/gi;

  let match: RegExpExecArray | null;

  while ((match = auxiliaryPattern.exec(text)) !== null) {
    const phrase = match[0];
    if (!seen.has(phrase.toLowerCase())) {
      seen.add(phrase.toLowerCase());
      results.push({
        text: phrase,
        suggestion: `Replace passive construction "${phrase}" with an active verb. E.g., instead of "was managed", use "managed".`,
        type: "passive",
      });
    }
  }

  const responsiblePattern = /\b(?:was|were)\s+responsible\s+for\b/gi;
  while ((match = responsiblePattern.exec(text)) !== null) {
    const phrase = match[0];
    if (!seen.has(phrase.toLowerCase())) {
      seen.add(phrase.toLowerCase());
      results.push({
        text: phrase,
        suggestion: `Replace "${phrase}" with a direct action verb. E.g., "Led", "Managed", "Oversaw".`,
        type: "passive",
      });
    }
  }

  const involvedPattern = /\b(?:was|were)\s+involved\s+in\b/gi;
  while ((match = involvedPattern.exec(text)) !== null) {
    const phrase = match[0];
    if (!seen.has(phrase.toLowerCase())) {
      seen.add(phrase.toLowerCase());
      results.push({
        text: phrase,
        suggestion: `Replace "${phrase}" with a specific action verb that describes your exact role.`,
        type: "passive",
      });
    }
  }

  return results;
}

export function detectBuzzwords(text: string): string[] {
  const found: string[] = [];
  for (const word of BUZZWORDS) {
    const pattern = new RegExp(`\\b${escapeRegex(word)}\\b`, "i");
    if (pattern.test(text)) {
      found.push(word);
    }
  }
  return found;
}

export function detectWeakPhrases(text: string): string[] {
  const found: string[] = [];
  for (const phrase of WEAK_PHRASES) {
    const pattern = new RegExp(`\\b${escapeRegex(phrase)}\\b`, "i");
    if (pattern.test(text)) {
      found.push(phrase);
    }
  }
  return found;
}

export function analyzeWritingQuality(text: string): WritingQualityResult {
  const passiveMatches = detectPassiveVoice(text);
  const buzzwordsFound = detectBuzzwords(text);
  const weakPhrasesFound = detectWeakPhrases(text);

  const buzzwordMatches: PassiveVoiceMatch[] = buzzwordsFound.map((word) => ({
    text: word,
    suggestion: `Remove or replace the buzzword "${word}" with specific, quantifiable achievements or concrete skills.`,
    type: "buzzword" as const,
  }));

  const weakPhraseMatches: PassiveVoiceMatch[] = weakPhrasesFound.map((phrase) => ({
    text: phrase,
    suggestion: `Replace "${phrase}" with a strong action verb that shows impact. E.g., "Delivered", "Built", "Drove".`,
    type: "weak_phrase" as const,
  }));

  const allMatches: PassiveVoiceMatch[] = [...passiveMatches, ...buzzwordMatches, ...weakPhraseMatches];

  const passiveCount = passiveMatches.length;
  const buzzwordCount = buzzwordsFound.length;
  const weakPhraseCount = weakPhrasesFound.length;

  const rawScore =
    100 - passiveCount * 8 - buzzwordCount * 5 - weakPhraseCount * 6;
  const score = Math.min(100, Math.max(0, rawScore));

  let label: string;
  if (score >= 80) {
    label = "Excellent";
  } else if (score >= 60) {
    label = "Good";
  } else if (score >= 40) {
    label = "Needs Improvement";
  } else {
    label = "Poor";
  }

  return {
    matches: allMatches,
    passiveCount,
    buzzwordCount,
    weakPhraseCount,
    score,
    label,
  };
}
