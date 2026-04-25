/**
 * Platform Simulator — models ATS-specific scoring behaviour.
 *
 * Research basis:
 *  - Taleo  : pure exact-substring keyword match; 40 K submission study shows
 *             8 matches = weak pass, 10 = moderate, 15+ = strong.  No synonym
 *             expansion, no semantic matching.  (§4.1)
 *  - Workday: HiredScore AI layer + skills ontology handles plurals, gerunds,
 *             abbreviations and near-synonyms.  Weighted keyword + experience
 *             recency composite.  (§4.2)
 *  - Greenhouse: no algorithmic score — hiring-team scorecard.  Format clarity,
 *             achievement storytelling, and writing quality drive passes.  (§4.3)
 */

import { TargetRole, KEYWORD_DB } from "./keywordDB";

// ─── Shared helpers ──────────────────────────────────────────────────────────

/** Returns true if `text` contains `kw` as an exact case-insensitive substring. */
function exactMatch(text: string, kw: string): boolean {
  return text.toLowerCase().includes(kw.toLowerCase());
}

/**
 * Workday-style variation expansion: also accepts plural (+s), gerund (+ing),
 * past-tense (+ed), and common abbreviation pairs (e.g. "CI/CD" ↔ "CICD").
 */
function workdayMatch(text: string, kw: string): boolean {
  const lower = text.toLowerCase();
  const k = kw.toLowerCase();
  if (lower.includes(k)) return true;

  const variants = [
    k + "s",
    k + "ing",
    k + "ed",
    k.replace(/\s*\/\s*/g, ""),   // "CI/CD" → "cicd"
    k.replace(/-/g, " "),          // "object-oriented" → "object oriented"
    k.replace(/\s+/g, "-"),        // "machine learning" → "machine-learning"
  ];
  return variants.some((v) => lower.includes(v));
}

// ─── Taleo ───────────────────────────────────────────────────────────────────

export interface TaleoResult {
  /** Total exact-match keyword hits across all tiers. */
  exactHits: number;
  /** Keywords that had an exact hit. */
  matchedKeywords: string[];
  /** Keywords that did NOT hit. */
  missedKeywords: string[];
  /** "weak" | "moderate" | "strong" */
  passTier: "weak" | "moderate" | "strong";
  /** 0–100 Taleo-style score (hits relative to pool ceiling). */
  score: number;
  /** Actionable recruiter-facing tip. */
  tip: string;
}

/**
 * Simulates Taleo's exact-substring keyword gate.
 *
 * Scoring: (exactHits / poolCeiling) × 100, capped at 100.
 * Pool ceiling = total keywords (critical + important + bonus) in the role DB.
 * Pass tiers: ≥15 hits → strong, ≥10 → moderate, ≥8 → weak, <8 → filtered.
 */
export function simulateTaleo(resumeText: string, role: TargetRole): TaleoResult {
  const db = KEYWORD_DB[role];
  const allKws = [...db.critical, ...db.important, ...db.bonus];

  const matchedKeywords: string[] = [];
  const missedKeywords: string[] = [];

  for (const kw of allKws) {
    (exactMatch(resumeText, kw) ? matchedKeywords : missedKeywords).push(kw);
  }

  const exactHits = matchedKeywords.length;
  const score = Math.min(100, Math.round((exactHits / Math.max(allKws.length, 1)) * 100));

  let passTier: TaleoResult["passTier"];
  let tip: string;

  if (exactHits >= 15) {
    passTier = "strong";
    tip = "Strong Taleo match — your resume will clear the keyword gate. Ensure exact phrases from the JD appear verbatim in your Skills section.";
  } else if (exactHits >= 10) {
    passTier = "moderate";
    const missing = missedKeywords.filter((k) => db.critical.includes(k)).slice(0, 3);
    tip = `Moderate Taleo match (${exactHits} exact hits). Add these critical phrases verbatim: ${missing.length ? missing.join(", ") : "review JD for additional exact phrases"}.`;
  } else if (exactHits >= 8) {
    passTier = "weak";
    const missing = missedKeywords.filter((k) => db.critical.includes(k)).slice(0, 5);
    tip = `Weak Taleo match (${exactHits} exact hits — threshold is 10). Copy these exact phrases from the JD: ${missing.length ? missing.join(", ") : "review missing critical keywords"}.`;
  } else {
    passTier = "weak"; // below threshold, still show as weak in UI (filtered state handled by score)
    tip = `Below Taleo threshold (${exactHits}/8 minimum). Taleo does NOT handle synonyms — you must use verbatim phrases. Add a dedicated Skills section with exact JD keywords.`;
  }

  return { exactHits, matchedKeywords, missedKeywords, passTier, score, tip };
}

// ─── Workday ─────────────────────────────────────────────────────────────────

export interface WorkdayResult {
  /** Critical keywords matched (exact or variation). */
  criticalMatched: number;
  criticalTotal: number;
  /** Important keywords matched (exact or variation). */
  importantMatched: number;
  importantTotal: number;
  /** Semantic variation matches (would have missed on Taleo). */
  variationMatches: string[];
  /** 0–100 Workday-style weighted score. */
  score: number;
  /** "low" | "medium" | "high" */
  confidenceTier: "low" | "medium" | "high";
  tip: string;
}

/**
 * Simulates Workday / HiredScore AI behaviour.
 *
 * Scoring: weighted (critical 3×, important 1×) with variation expansion.
 * Workday also weights recency — approximated here as a 5-pt bonus if the
 * resume mentions any year in the last 3 years.
 */
export function simulateWorkday(resumeText: string, role: TargetRole): WorkdayResult {
  const db = KEYWORD_DB[role];

  const variationMatches: string[] = [];

  const criticalMatched = db.critical.filter((kw) => {
    const hit = workdayMatch(resumeText, kw);
    if (hit && !exactMatch(resumeText, kw)) variationMatches.push(kw);
    return hit;
  }).length;

  const importantMatched = db.important.filter((kw) => {
    const hit = workdayMatch(resumeText, kw);
    if (hit && !exactMatch(resumeText, kw)) variationMatches.push(kw);
    return hit;
  }).length;

  const bonusMatched = db.bonus.filter((kw) => workdayMatch(resumeText, kw)).length;

  // Recency bonus: Workday's HiredScore weights recent experience higher
  const currentYear = new Date().getFullYear();
  const recentYears = [currentYear, currentYear - 1, currentYear - 2].map(String);
  const hasRecent = recentYears.some((y) => resumeText.includes(y));
  const recencyBonus = hasRecent ? 5 : 0;

  const maxScore =
    db.critical.length * 3 + db.important.length * 1 + db.bonus.length * 0.5;
  const gotScore = criticalMatched * 3 + importantMatched * 1 + bonusMatched * 0.5;
  const rawPct = maxScore === 0 ? 0 : (gotScore / maxScore) * 100;
  const score = Math.min(100, Math.round(rawPct + recencyBonus));

  let confidenceTier: WorkdayResult["confidenceTier"];
  let tip: string;

  if (score >= 75) {
    confidenceTier = "high";
    tip = "High Workday confidence — HiredScore AI will surface your profile to recruiters. Keep skills ontology terms (e.g. tool + version) for best ranking.";
  } else if (score >= 55) {
    confidenceTier = "medium";
    const missCrit = db.critical.filter((kw) => !workdayMatch(resumeText, kw)).slice(0, 3);
    tip = `Medium Workday confidence. Workday understands variations, but missing critical concepts hurt ranking: ${missCrit.join(", ") || "review JD critical skills"}.`;
  } else {
    confidenceTier = "low";
    const missCrit = db.critical.filter((kw) => !workdayMatch(resumeText, kw)).slice(0, 5);
    tip = `Low Workday score. Address these critical skill gaps: ${missCrit.join(", ") || "review JD"}. Workday weights recency — ensure recent roles are detailed.`;
  }

  return {
    criticalMatched,
    criticalTotal: db.critical.length,
    importantMatched,
    importantTotal: db.important.length,
    variationMatches,
    score,
    confidenceTier,
    tip,
  };
}

// ─── Greenhouse ───────────────────────────────────────────────────────────────

export interface GreenhouseResult {
  /** 0–100 — format / scannability score (40% weight). */
  formatScore: number;
  /** 0–100 — content / achievement score (35% weight). */
  contentScore: number;
  /** 0–100 — writing quality score (25% weight). */
  writingScore: number;
  /** Composite 0–100. */
  score: number;
  /** "low" | "medium" | "high" */
  readabilityTier: "low" | "medium" | "high";
  tip: string;
  /** Individual signals that lowered the score. */
  weakSignals: string[];
}

/**
 * Simulates Greenhouse's human-first scorecard.
 *
 * Greenhouse has no algorithmic ATS pass — resumes go directly to hiring-team
 * scorecards.  Score proxies human-recruiter reaction using:
 *   40% format clarity  (section headers, bullet count, length)
 *   35% content quality (metrics, action verbs, achievements)
 *   25% writing quality (avg sentence length, passive-voice signals)
 */
export function simulateGreenhouse(resumeText: string, role: TargetRole): GreenhouseResult {
  const weakSignals: string[] = [];

  // ── FORMAT (40%) ─────────────────────────────────────────────────────────
  let formatScore = 100;

  const wordCount = resumeText.split(/\s+/).filter(Boolean).length;
  if (wordCount < 200) { formatScore -= 25; weakSignals.push("Resume is too short (<200 words)"); }
  else if (wordCount > 900) { formatScore -= 15; weakSignals.push("Resume may be too long (>900 words) — target 1 page"); }

  const bulletCount = (resumeText.match(/^[\s]*[-•*▸▪]/gm) ?? []).length;
  if (bulletCount < 4) { formatScore -= 20; weakSignals.push("Too few bullet points — recruiters scan bullets, not paragraphs"); }

  const hasContactInfo = /\b[\w.+-]+@[\w-]+\.\w+/.test(resumeText) || /\+?\d[\d\s\-().]{7,}/.test(resumeText);
  if (!hasContactInfo) { formatScore -= 15; weakSignals.push("No contact info detected"); }

  // ── CONTENT (35%) ────────────────────────────────────────────────────────
  let contentScore = 100;

  const metricPattern = /\b\d+\s*(%|percent|x|×|k\b|K\b|M\b|\$|million|billion|users|customers|projects|members|hires|releases)/;
  const metricMatches = (resumeText.match(new RegExp(metricPattern.source, "gi")) ?? []).length;
  if (metricMatches === 0) { contentScore -= 30; weakSignals.push("No quantified achievements — add numbers (%, $, ×)"); }
  else if (metricMatches < 3) { contentScore -= 15; weakSignals.push("Few quantified achievements — aim for 3+"); }

  const actionVerbs = ["led", "built", "designed", "architected", "launched", "grew", "reduced", "improved",
    "delivered", "managed", "created", "developed", "owned", "drove", "transformed", "negotiated"];
  const verbHits = actionVerbs.filter((v) => new RegExp(`\\b${v}\\b`, "i").test(resumeText)).length;
  if (verbHits < 3) { contentScore -= 20; weakSignals.push("Weak action verbs — start bullets with strong verbs (led, built, drove)"); }

  const db = KEYWORD_DB[role];
  const critFound = db.critical.filter((kw) => workdayMatch(resumeText, kw)).length;
  if (critFound < Math.ceil(db.critical.length / 2)) {
    contentScore -= 15;
    weakSignals.push("Missing core skills for this role — recruiters will notice immediately");
  }

  // ── WRITING QUALITY (25%) ────────────────────────────────────────────────
  let writingScore = 100;

  const sentences = resumeText.split(/[.!?]+/).filter((s) => s.trim().length > 5);
  const avgWords = sentences.length
    ? sentences.reduce((s, sent) => s + sent.split(/\s+/).length, 0) / sentences.length
    : 0;
  if (avgWords > 25) { writingScore -= 20; weakSignals.push("Sentences too long — keep bullets under 20 words"); }

  const passivePatterns = /\b(was|were|been|being|is|are)\s+\w+ed\b/gi;
  const passiveCount = (resumeText.match(passivePatterns) ?? []).length;
  if (passiveCount > 3) { writingScore -= 15; weakSignals.push(`${passiveCount} passive-voice phrases — prefer active voice`); }

  const fillerWords = ["responsible for", "duties included", "helped with", "assisted in", "worked on"];
  const fillerHits = fillerWords.filter((f) => resumeText.toLowerCase().includes(f)).length;
  if (fillerHits > 0) { writingScore -= fillerHits * 8; weakSignals.push("Filler phrases detected (\"responsible for\", \"duties included\") — replace with impact statements"); }

  formatScore  = Math.max(0, formatScore);
  contentScore = Math.max(0, contentScore);
  writingScore = Math.max(0, writingScore);

  const score = Math.round(formatScore * 0.40 + contentScore * 0.35 + writingScore * 0.25);

  let readabilityTier: GreenhouseResult["readabilityTier"];
  let tip: string;

  if (score >= 75) {
    readabilityTier = "high";
    tip = "Strong Greenhouse profile — recruiters will likely advance this to a hiring-manager review. Tailor your summary to the specific job description for best results.";
  } else if (score >= 55) {
    readabilityTier = "medium";
    tip = "Moderate Greenhouse readability. Greenhouse goes straight to human reviewers — fix the weak signals below to stand out in the recruiter's 6-second scan.";
  } else {
    readabilityTier = "low";
    tip = "Low Greenhouse readability. Greenhouse has no algorithmic ATS filter — this goes directly to a person. Fix format and achievement gaps before applying.";
  }

  return { formatScore, contentScore, writingScore, score, readabilityTier, tip, weakSignals };
}
