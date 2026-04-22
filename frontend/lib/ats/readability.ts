export interface ReadabilityResult {
  score: number;
  label: "Easy" | "Moderate" | "Complex" | "Very Complex";
  wordCount: number;
  sentenceCount: number;
  avgWordsPerSentence: number;
  suggestion: string;
}

function countSyllables(word: string): number {
  const cleaned = word.toLowerCase().replace(/[^a-z]/g, "");
  if (cleaned.length === 0) return 0;

  let count = 0;
  let prevWasVowel = false;

  for (const ch of cleaned) {
    const isVowel = /[aeiouy]/.test(ch);
    if (isVowel && !prevWasVowel) count++;
    prevWasVowel = isVowel;
  }

  if (cleaned.length > 2 && cleaned.endsWith("e") && !/[aeiouy]/.test(cleaned[cleaned.length - 2])) {
    count = Math.max(1, count - 1);
  }

  return Math.max(1, count);
}

export function computeReadability(text: string): ReadabilityResult {
  const sentences = text
    .split(/[.!?]+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);

  const words = text
    .split(/\s+/)
    .map((w) => w.replace(/[^a-zA-Z'-]/g, ""))
    .filter((w) => w.length > 0);

  const wordCount = words.length;
  const sentenceCount = Math.max(1, sentences.length);
  const syllableCount = words.reduce((sum, w) => sum + countSyllables(w), 0);

  const avgWordsPerSentence = wordCount / sentenceCount;
  const avgSyllablesPerWord = wordCount > 0 ? syllableCount / wordCount : 0;

  const rawScore = 206.835 - 1.015 * avgWordsPerSentence - 84.6 * avgSyllablesPerWord;
  const score = Math.min(100, Math.max(0, Math.round(rawScore)));

  let label: ReadabilityResult["label"];
  let suggestion: string;

  if (score >= 70) {
    label = "Easy";
    suggestion = "Great readability. Your resume is easy to scan for ATS systems and recruiters.";
  } else if (score >= 50) {
    label = "Moderate";
    suggestion = "Acceptable for senior roles. Consider shortening sentences and using simpler words where possible.";
  } else if (score >= 30) {
    label = "Complex";
    suggestion = "Too dense. Break long sentences into shorter bullet points and replace jargon with plain language.";
  } else {
    label = "Very Complex";
    suggestion = "Very hard to read. Major rewrite recommended: use simple action verbs, short sentences, and avoid technical jargon in descriptions.";
  }

  return {
    score,
    label,
    wordCount,
    sentenceCount,
    avgWordsPerSentence: Math.round(avgWordsPerSentence * 10) / 10,
    suggestion,
  };
}
