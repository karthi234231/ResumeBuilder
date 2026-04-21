const STRONG_VERBS = [
  "engineered","architected","designed","built","developed","implemented","optimized",
  "deployed","automated","reduced","increased","improved","led","managed","delivered",
  "launched","scaled","transformed","streamlined","integrated","migrated","refactored",
  "accelerated","established","spearheaded","overhauled","coordinated","facilitated",
  "achieved","collaborated","created","resolved","debugged","tested","analyzed",
  "monitored","configured","maintained","enhanced","drove","boosted","eliminated",
];

const WEAK_OPENERS = [
  "responsible for","worked on","helped","assisted","participated","involved in",
  "was part of","tasked with","in charge of","part of","made","did",
];

const RESULT_WORDS = [
  "reduced","increased","improved","achieved","saved","boosted","accelerated","cut",
  "grew","doubled","tripled","eliminated","decreased","enhanced","generated","gained",
];

export interface BulletScore {
  score: number;       // 0–10
  grade: "strong" | "good" | "average" | "weak";
  color: string;
  issues: string[];
  tip: string;
}

export function scoreBullet(bullet: string): BulletScore {
  const empty: BulletScore = {
    score: 0, grade: "weak", color: "#ef4444",
    issues: ["Empty bullet point"], tip: "Write what you achieved in this role",
  };
  if (!bullet.trim()) return empty;

  let points = 0;
  const issues: string[] = [];
  const lower = bullet.trim().toLowerCase();
  const words = lower.replace(/^[•\-–—▪]\s*/, "").split(/\s+/).filter(Boolean);
  const firstWord = words[0] ?? "";

  // +2.5 — strong action verb start
  const strongStart = STRONG_VERBS.some((v) => firstWord.startsWith(v));
  if (strongStart) {
    points += 2.5;
  } else {
    // Check weak opener
    const weak = WEAK_OPENERS.some((w) => lower.startsWith(w));
    if (weak) {
      points -= 0.5;
      issues.push("Start with a strong action verb instead (e.g. Built, Reduced, Designed)");
    } else {
      issues.push("Start with a strong action verb (Built, Designed, Optimized, Led…)");
    }
  }

  // +2.5 — quantified metric
  const hasMetric =
    /\d+\s*(%|x|\+|k\b|m\b|ms\b|sec|min|hr|day|week|month|year|user|request|call|deploy|ticket|member|team|endpoint|service)/i.test(bullet) ||
    /\$\s*\d|₹\s*\d|\d+\s*(percent|times|fold|x\b)/i.test(bullet);
  if (hasMetric) {
    points += 2.5;
  } else {
    issues.push("Add a metric — e.g. 'by 35%', 'for 10K+ users', 'saving 2 hrs/week'");
  }

  // +1 — result/impact word
  if (RESULT_WORDS.some((w) => lower.includes(w))) points += 1;

  // +1 — ideal length (8–30 words)
  const wc = words.length;
  if (wc >= 8 && wc <= 30) {
    points += 1;
  } else if (wc < 6) {
    issues.push("Too short — add more context about what and how");
  } else if (wc > 35) {
    issues.push("Too long — trim to under 30 words for best readability");
  }

  // +1 — no first-person pronouns
  if (!/\b(i|me|my|myself|we|our|us)\b/i.test(bullet)) {
    points += 1;
  } else {
    issues.push("Remove 'I', 'my', 'we', 'our' — resume bullets use implied subject");
  }

  // +0.5 — no passive voice ("was implemented by", "were tested", etc.)
  if (!/\b(was|were|been)\s+\w+ed\b/i.test(bullet)) points += 0.5;

  // +0.5 — mentions a tech or tool keyword
  const techTerms = /\b(api|database|sql|java|python|react|docker|kubernetes|aws|azure|gcp|typescript|spring|node|django|microservice|ci\/cd|redis|postgres|kafka|terraform|git|jenkins|grafana|prometheus)\b/i;
  if (techTerms.test(bullet)) points += 0.5;

  // Normalize: max raw points ≈ 9, map to 0–10
  const clamped = Math.max(0, Math.min(9, points));
  const score   = Math.round((clamped / 9) * 10);

  const grade =
    score >= 8 ? "strong" :
    score >= 6 ? "good"   :
    score >= 4 ? "average": "weak";

  const color =
    score >= 8 ? "#059669" :
    score >= 6 ? "#d97706" :
    score >= 4 ? "#ea580c" : "#dc2626";

  const tip = issues.length > 0 ? issues[0] : "Great bullet — keep it up!";

  return { score, grade, color, issues, tip };
}
