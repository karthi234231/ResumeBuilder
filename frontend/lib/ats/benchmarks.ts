import { TargetRole, ROLE_LABELS } from "./keywordDB";

interface Benchmark { p25: number; p50: number; p75: number }

const BENCHMARKS: Record<TargetRole, Benchmark> = {
  "software-engineer":  { p25: 44, p50: 63, p75: 81 },
  "backend-developer":  { p25: 42, p50: 61, p75: 80 },
  "frontend-developer": { p25: 46, p50: 64, p75: 82 },
  "fullstack-developer":{ p25: 43, p50: 62, p75: 80 },
  "data-scientist":     { p25: 40, p50: 59, p75: 78 },
  "data-analyst":       { p25: 38, p50: 57, p75: 76 },
  "devops-engineer":    { p25: 41, p50: 60, p75: 79 },
  "mobile-developer":   { p25: 42, p50: 61, p75: 79 },
  "qa-engineer":        { p25: 39, p50: 58, p75: 77 },
  "product-manager":    { p25: 36, p50: 55, p75: 74 },
  "business-analyst":   { p25: 37, p50: 56, p75: 75 },
  "ux-designer":        { p25: 38, p50: 57, p75: 76 },
  "cloud-architect":    { p25: 43, p50: 62, p75: 81 },
  "finance-analyst":    { p25: 35, p50: 54, p75: 73 },
  "marketing-manager":  { p25: 34, p50: 53, p75: 72 },
  "executive":          { p25: 32, p50: 51, p75: 70 },
  "fresher":            { p25: 30, p50: 48, p75: 66 },
};

export function getBenchmarkText(score: number, role: TargetRole): string {
  const b = BENCHMARKS[role] ?? { p25: 40, p50: 58, p75: 76 };
  const label = ROLE_LABELS[role] ?? "this role";
  if (score >= b.p75) return `Top 25% of ${label} resumes`;
  if (score >= b.p50) return `Above average for ${label}`;
  if (score >= b.p25) return `Below average for ${label} — keep improving`;
  return `Needs work for ${label} — use Quick Wins below`;
}

export function getBenchmarkPct(score: number, role: TargetRole): number {
  const b = BENCHMARKS[role] ?? { p25: 40, p50: 58, p75: 76 };
  // Linear interpolation to estimate approximate percentile
  if (score >= b.p75) return Math.min(99, Math.round(75 + ((score - b.p75) / (100 - b.p75)) * 24));
  if (score >= b.p50) return Math.round(50 + ((score - b.p50) / (b.p75 - b.p50)) * 25);
  if (score >= b.p25) return Math.round(25 + ((score - b.p25) / (b.p50 - b.p25)) * 25);
  return Math.max(1, Math.round((score / b.p25) * 24));
}
