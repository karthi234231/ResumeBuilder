/**
 * Client-side JD keyword matcher.
 * No API. No cost. Tokenizes JD, extracts tech terms, matches against resume.
 */

import { ResumeData } from "@/types/resume";
import { resumeToText } from "./atsRules";

// Common English stopwords to filter
const STOPWORDS = new Set([
  "a","an","the","and","or","but","in","on","at","to","for","of","with","by","from",
  "is","are","was","were","be","been","have","has","had","do","does","did","will",
  "would","could","should","may","might","must","can","need","shall",
  "you","we","they","it","he","she","this","that","these","those",
  "our","your","their","its","all","any","some","more","most","other","such",
  "not","no","nor","so","yet","both","either","each","few","more","less",
  "than","then","when","where","who","which","what","how","why",
  "as","if","unless","until","while","although","though","because","since",
  "about","above","across","after","against","along","among","around","before",
  "behind","below","between","during","except","following","including","into",
  "like","near","off","onto","out","outside","over","past","plus","regarding",
  "through","throughout","under","up","upon","within","without",
  "one","two","three","year","years","experience","work","team","company",
  "role","position","opportunity","candidate","job","strong","good","great",
  "excellent","required","preferred","plus","using","use","used","ability",
  "knowledge","skills","understanding","familiar","proficient","minimum",
  "bachelor","degree","equivalent","field","related","also","provide",
]);

// Known tech/skill terms to prioritize
const TECH_PATTERNS = [
  /\b(java|python|sql|javascript|typescript|kotlin|go|rust|c\+\+|c#|ruby|scala|swift|php|dart)\b/gi,
  /\b(spring boot|spring|react|next\.js|angular|vue|node\.js|express|django|flask|fastapi)\b/gi,
  /\b(postgresql|mysql|mongodb|redis|elasticsearch|cassandra|dynamodb|sqlite|oracle)\b/gi,
  /\b(aws|azure|gcp|docker|kubernetes|terraform|jenkins|github actions|ci\/cd|devops)\b/gi,
  /\b(git|jira|agile|scrum|rest api|microservices|oauth|jwt|graphql|kafka|rabbitmq)\b/gi,
  /\b(machine learning|deep learning|nlp|computer vision|tensorflow|pytorch|pandas|numpy)\b/gi,
  /\b(linux|nginx|apache|redis|memcached|hadoop|spark|airflow|databricks)\b/gi,
  /\b(html|css|tailwind|bootstrap|figma|webpack|vite|babel)\b/gi,
];

export interface KeywordMatch {
  keyword: string;
  found: boolean;
  importance: "critical" | "important" | "nice";
  count: number; // how many times in JD
}

export interface JDMatchResult {
  matchScore: number;
  keywords: KeywordMatch[];
  missingCritical: string[];
  missingImportant: string[];
  recommendedToAdd: string[];
  totalKeywords: number;
  foundKeywords: number;
}

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\w\s.+#]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length > 2 && !STOPWORDS.has(t));
}

function extractTechTerms(text: string): Map<string, number> {
  const counts = new Map<string, number>();

  for (const pattern of TECH_PATTERNS) {
    const matches = text.matchAll(new RegExp(pattern.source, "gi"));
    for (const m of matches) {
      const term = m[0].toLowerCase();
      counts.set(term, (counts.get(term) ?? 0) + 1);
    }
  }

  return counts;
}

function extractGenericTerms(text: string): Map<string, number> {
  const counts = new Map<string, number>();
  const tokens = tokenize(text);

  for (const token of tokens) {
    if (token.length > 3) {
      counts.set(token, (counts.get(token) ?? 0) + 1);
    }
  }

  return counts;
}

export function matchJD(jdText: string, resume: ResumeData): JDMatchResult {
  const resumeText = resumeToText(resume).toLowerCase();

  // Extract tech terms (highest priority)
  const techTerms = extractTechTerms(jdText);
  const genericTerms = extractGenericTerms(jdText);

  // Merge: tech terms override generic
  const allTerms = new Map<string, number>();
  genericTerms.forEach((count, term) => allTerms.set(term, count));
  techTerms.forEach((count, term) => allTerms.set(term, count)); // tech overwrites

  // Determine importance based on frequency in JD
  const maxCount = Math.max(...Array.from(allTerms.values()), 1);

  const keywords: KeywordMatch[] = [];

  allTerms.forEach((count, term) => {
    if (term.length < 2) return;

    const found = resumeText.includes(term) ||
      // Also check plural/variant
      resumeText.includes(term + "s") ||
      resumeText.includes(term.replace(/ing$/, "")) ||
      resumeText.includes(term.replace(/ed$/, ""));

    const relativeFreq = count / maxCount;
    const isTech = techTerms.has(term);

    const importance: KeywordMatch["importance"] =
      (isTech && relativeFreq >= 0.5) || relativeFreq >= 0.6 ? "critical" :
      (isTech && relativeFreq >= 0.2) || relativeFreq >= 0.3 ? "important" : "nice";

    keywords.push({ keyword: term, found, importance, count });
  });

  // Sort: critical first, then by count
  keywords.sort((a, b) => {
    const order = { critical: 0, important: 1, nice: 2 };
    return order[a.importance] - order[b.importance] || b.count - a.count;
  });

  // Limit to top 30 most relevant
  const top = keywords.slice(0, 30);

  const missingCritical  = top.filter((k) => !k.found && k.importance === "critical").map((k) => k.keyword);
  const missingImportant = top.filter((k) => !k.found && k.importance === "important").map((k) => k.keyword);
  const foundCount       = top.filter((k) => k.found).length;

  // Score: weight critical > important > nice
  const weights = { critical: 3, important: 2, nice: 1 };
  const maxScore = top.reduce((s, k) => s + weights[k.importance], 0);
  const gotScore = top.filter((k) => k.found).reduce((s, k) => s + weights[k.importance], 0);
  const matchScore = maxScore > 0 ? Math.round((gotScore / maxScore) * 100) : 0;

  const recommendedToAdd = [...missingCritical.slice(0, 5), ...missingImportant.slice(0, 3)];

  return {
    matchScore,
    keywords: top,
    missingCritical,
    missingImportant,
    recommendedToAdd,
    totalKeywords: top.length,
    foundKeywords: foundCount,
  };
}
