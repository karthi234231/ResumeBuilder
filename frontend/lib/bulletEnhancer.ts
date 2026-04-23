/**
 * Enterprise-grade rule-based bullet point enhancer.
 * Zero API calls — works fully offline as a backend fallback.
 *
 * Covers: pronoun removal, weak-phrase replacement, domain-aware action verbs,
 * quantification nudges, sentence structure improvement, and capitalisation.
 */

// ─────────────────────────────────────────────────────────────────────────────
// Weak opener patterns → strip and replace with a strong verb
// ─────────────────────────────────────────────────────────────────────────────
const WEAK_STARTERS: { pattern: RegExp; label: string }[] = [
  { pattern: /^(was\s+)?responsible\s+for\s+/i,           label: "responsible for" },
  { pattern: /^(was\s+)?involved\s+in\s+/i,               label: "involved in" },
  { pattern: /^(was\s+)?tasked\s+with\s+/i,               label: "tasked with" },
  { pattern: /^(was\s+)?in\s+charge\s+of\s+/i,            label: "in charge of" },
  { pattern: /^part\s+of\s+(a\s+|the\s+)?/i,              label: "part of" },
  { pattern: /^worked\s+(on|with|in|for|towards)\s+/i,     label: "worked on" },
  { pattern: /^helped\s+(to\s+|with\s+)?/i,               label: "helped" },
  { pattern: /^assisted\s+(in|with)?\s*/i,                 label: "assisted" },
  { pattern: /^participated\s+in\s+/i,                     label: "participated in" },
  { pattern: /^contributed\s+to\s+/i,                      label: "contributed to" },
  { pattern: /^did\s+(the\s+)?/i,                          label: "did" },
  { pattern: /^made\s+(a\s+|the\s+)?/i,                   label: "made" },
  { pattern: /^tried\s+to\s+/i,                            label: "tried to" },
  { pattern: /^(attempted|managed)\s+to\s+/i,              label: "attempted to" },
  { pattern: /^handled\s+/i,                               label: "handled" },
  { pattern: /^(also\s+)?supported\s+(the\s+)?/i,          label: "supported" },
  { pattern: /^did\s+(some\s+)?work\s+(on|with)\s+/i,     label: "did work on" },
  { pattern: /^(was\s+)?working\s+(on|with)\s+/i,         label: "working on" },
  { pattern: /^(was\s+)?dealing\s+with\s+/i,              label: "dealing with" },
  { pattern: /^(was\s+)?focused\s+on\s+/i,                label: "focused on" },
  { pattern: /^(was\s+)?assigned\s+to\s+/i,               label: "assigned to" },
  { pattern: /^(was\s+)?given\s+(the\s+)?responsibility/i, label: "given responsibility" },
  { pattern: /^(was\s+)?expected\s+to\s+/i,               label: "expected to" },
];

// ─────────────────────────────────────────────────────────────────────────────
// 50+ strong action verbs per domain
// ─────────────────────────────────────────────────────────────────────────────
const ACTION_VERBS: Record<string, string[]> = {
  backend: [
    "Architected", "Engineered", "Implemented", "Developed", "Built",
    "Deployed", "Refactored", "Optimized", "Designed", "Integrated",
    "Automated", "Migrated", "Provisioned", "Scaled", "Secured",
    "Configured", "Containerized", "Orchestrated", "Profiled", "Benchmarked",
    "Instrumented", "Hardened", "Modularized", "Abstracted", "Exposed",
    "Streamlined", "Consolidated", "Restructured", "Accelerated", "Reduced",
    "Eliminated", "Resolved", "Diagnosed", "Monitored", "Upgraded",
    "Introduced", "Established", "Standardized", "Centralized", "Decoupled",
    "Extended", "Enhanced", "Launched", "Shipped", "Delivered",
    "Maintained", "Documented", "Debugged", "Stabilized", "Validated",
  ],
  frontend: [
    "Designed", "Built", "Developed", "Crafted", "Implemented",
    "Architected", "Optimized", "Refactored", "Delivered", "Launched",
    "Revamped", "Modernized", "Migrated", "Integrated", "Introduced",
    "Improved", "Enhanced", "Accelerated", "Reduced", "Eliminated",
    "Automated", "Componentized", "Standardized", "Established", "Shipped",
    "Created", "Transformed", "Streamlined", "Consolidated", "Upgraded",
    "Overhauled", "Engineered", "Styled", "Composed", "Structured",
    "Prototyped", "Validated", "Resolved", "Debugged", "Maintained",
    "Tested", "Documented", "Extended", "Customized", "Animated",
    "Configured", "Containerized", "Deployed", "Profiled", "Benchmarked",
  ],
  data: [
    "Analyzed", "Designed", "Engineered", "Built", "Developed",
    "Processed", "Transformed", "Optimized", "Automated", "Streamlined",
    "Reduced", "Improved", "Implemented", "Deployed", "Integrated",
    "Migrated", "Consolidated", "Modeled", "Validated", "Cleaned",
    "Orchestrated", "Scheduled", "Monitored", "Profiled", "Benchmarked",
    "Visualized", "Delivered", "Launched", "Established", "Standardized",
    "Accelerated", "Identified", "Extracted", "Loaded", "Ingested",
    "Aggregated", "Enriched", "Classified", "Predicted", "Trained",
    "Evaluated", "Productionized", "Scaled", "Secured", "Documented",
    "Diagnosed", "Resolved", "Upgraded", "Shipped", "Collaborated",
  ],
  devops: [
    "Automated", "Deployed", "Provisioned", "Configured", "Orchestrated",
    "Containerized", "Scaled", "Monitored", "Secured", "Streamlined",
    "Reduced", "Accelerated", "Improved", "Implemented", "Integrated",
    "Migrated", "Upgraded", "Standardized", "Established", "Built",
    "Engineered", "Designed", "Architected", "Maintained", "Hardened",
    "Eliminated", "Resolved", "Diagnosed", "Profiled", "Benchmarked",
    "Centralized", "Decoupled", "Consolidated", "Launched", "Shipped",
    "Delivered", "Validated", "Documented", "Extended", "Enhanced",
    "Overhauled", "Restructured", "Introduced", "Modernized", "Refactored",
    "Parameterized", "Templated", "Packaged", "Released", "Versioned",
  ],
  leadership: [
    "Led", "Mentored", "Spearheaded", "Drove", "Championed",
    "Facilitated", "Coordinated", "Delivered", "Achieved", "Established",
    "Launched", "Initiated", "Directed", "Managed", "Oversaw",
    "Aligned", "Influenced", "Partnered", "Collaborated", "Negotiated",
    "Prioritized", "Streamlined", "Transformed", "Accelerated", "Improved",
    "Reduced", "Increased", "Grew", "Scaled", "Built",
    "Recruited", "Onboarded", "Developed", "Coached", "Empowered",
    "Delegated", "Rallied", "Unified", "Presented", "Reported",
    "Analyzed", "Resolved", "Mitigated", "Planned", "Executed",
    "Strategized", "Defined", "Introduced", "Standardized", "Shipped",
  ],
  testing: [
    "Automated", "Designed", "Implemented", "Built", "Developed",
    "Improved", "Reduced", "Increased", "Validated", "Verified",
    "Maintained", "Debugged", "Diagnosed", "Resolved", "Identified",
    "Eliminated", "Streamlined", "Standardized", "Established", "Introduced",
    "Deployed", "Integrated", "Monitored", "Profiled", "Benchmarked",
    "Accelerated", "Delivered", "Documented", "Extended", "Enhanced",
    "Refactored", "Migrated", "Upgraded", "Configured", "Orchestrated",
    "Executed", "Triaged", "Analyzed", "Reported", "Tracked",
    "Prevented", "Covered", "Hardened", "Secured", "Parallelized",
    "Optimized", "Launched", "Shipped", "Collaborated", "Caught",
  ],
  general: [
    "Developed", "Built", "Designed", "Implemented", "Delivered",
    "Launched", "Improved", "Optimized", "Reduced", "Increased",
    "Automated", "Streamlined", "Engineered", "Architected", "Created",
    "Established", "Introduced", "Drove", "Led", "Collaborated",
    "Coordinated", "Achieved", "Resolved", "Maintained", "Upgraded",
    "Migrated", "Integrated", "Deployed", "Scaled", "Refactored",
    "Documented", "Validated", "Monitored", "Profiled", "Standardized",
    "Consolidated", "Overhauled", "Accelerated", "Shipped", "Executed",
    "Facilitated", "Championed", "Spearheaded", "Transformed", "Enhanced",
    "Extended", "Centralized", "Diagnosed", "Secured", "Benchmarked",
  ],
};

// All action verbs flattened — for "already starts with one?" check
const ALL_ACTION_VERB_SET = new Set(
  Object.values(ACTION_VERBS)
    .flat()
    .map((v) => v.toLowerCase()),
);

// ─────────────────────────────────────────────────────────────────────────────
// Domain-detection keyword map
// ─────────────────────────────────────────────────────────────────────────────
const DOMAIN_KEYWORDS: Record<string, string[]> = {
  backend: [
    "api", "rest", "graphql", "grpc", "backend", "server", "microservice",
    "java", "spring", "python", "django", "flask", "fastapi", "node",
    "express", "database", "sql", "postgres", "mysql", "mongodb", "redis",
    "kafka", "rabbitmq", "cache", "endpoint", "authentication", "authorization",
    "gateway", "orm", "hibernate", "jpa", "jdbc",
  ],
  frontend: [
    "react", "angular", "vue", "svelte", "nextjs", "frontend", "ui", "ux",
    "css", "scss", "tailwind", "html", "dom", "component", "widget", "design",
    "accessibility", "responsive", "animation", "page", "form", "dashboard",
    "typescript", "javascript", "browser", "web", "spa", "pwa", "storybook",
  ],
  data: [
    "data", "analytics", "pipeline", "etl", "elt", "spark", "hadoop",
    "airflow", "dbt", "warehouse", "lake", "bigquery", "snowflake",
    "ml", "machine learning", "model", "train", "predict", "feature",
    "notebook", "pandas", "numpy", "scipy", "visualization", "report",
    "insight", "metric", "kpi", "tableau", "powerbi", "looker",
  ],
  devops: [
    "devops", "ci", "cd", "jenkins", "github actions", "gitlab ci",
    "docker", "kubernetes", "helm", "terraform", "ansible", "aws", "azure",
    "gcp", "cloud", "infrastructure", "iac", "deployment", "release",
    "monitoring", "logging", "alerting", "observability", "sre", "on-call",
    "prometheus", "grafana", "datadog", "newrelic",
  ],
  leadership: [
    "led", "lead", "manager", "management", "team", "mentor", "sprint",
    "agile", "scrum", "stakeholder", "roadmap", "strategy", "hiring",
    "onboard", "coordinate", "cross-functional", "product", "planning",
    "okr", "initiative", "presentation", "executive", "director",
  ],
  testing: [
    "test", "qa", "quality", "selenium", "cypress", "playwright", "jest",
    "junit", "pytest", "coverage", "regression", "integration test",
    "unit test", "end-to-end", "e2e", "bug", "defect", "debug",
    "automation", "smoke", "sanity", "testng", "mocha", "chai",
  ],
};

// ─────────────────────────────────────────────────────────────────────────────
// Utility helpers
// ─────────────────────────────────────────────────────────────────────────────

/** Detect the most relevant domain for a bullet based on keyword density. */
function detectDomain(text: string): string {
  const lower = text.toLowerCase();
  const scores: Record<string, number> = {};
  for (const [domain, keywords] of Object.entries(DOMAIN_KEYWORDS)) {
    scores[domain] = keywords.filter((kw) => lower.includes(kw)).length;
  }
  const best = Object.entries(scores).sort((a, b) => b[1] - a[1])[0];
  return best && best[1] > 0 ? best[0] : "general";
}

/** Pick a random strong verb for the domain, optionally avoiding a prefix. */
function pickVerb(domain: string, avoidPrefix?: string): string {
  const verbs = ACTION_VERBS[domain] ?? ACTION_VERBS.general;
  const pool = avoidPrefix
    ? verbs.filter((v) => !v.toLowerCase().startsWith(avoidPrefix.toLowerCase().slice(0, 3)))
    : verbs;
  return (pool.length ? pool : verbs)[Math.floor(Math.random() * (pool.length || verbs.length))];
}

/** Return true if the bullet already begins with a recognised action verb. */
function startsWithActionVerb(text: string): boolean {
  const first = (text.split(/\s+/)[0] ?? "").replace(/,$/, "").toLowerCase();
  return ALL_ACTION_VERB_SET.has(first);
}

/** Remove all first-person language from the bullet. */
function removeFirstPerson(text: string): string {
  let t = text;

  // Strip leading pronouns iteratively
  const leadingRe = /^(I|We|My|Our|Me)\s+/i;
  while (leadingRe.test(t)) {
    t = t.replace(leadingRe, "").trim();
  }

  // Mid-sentence first person
  t = t.replace(/\bI am\b/gi, "am");
  t = t.replace(/\bI was\b/gi, "was");
  t = t.replace(/\bI have\b/gi, "have");
  t = t.replace(/\bI had\b/gi, "had");
  t = t.replace(/\bI will\b/gi, "will");
  t = t.replace(/\bI\b /gi, "");
  t = t.replace(/\bmy\b/gi, "the");
  t = t.replace(/\bour\b/gi, "the team's");
  t = t.replace(/\bwe\b/gi, "the team");
  t = t.replace(/\bus\b/gi, "the team");

  return t.trim();
}

/** Return true if the bullet contains a quantified metric. */
export function hasMetric(text: string): boolean {
  return (
    /\d+\s*(%|x|\+|k\b|m\b|ms\b|sec|min|hr|day|week|month|year|user|request|call|deploy|ticket|member|point|story|issue)/i.test(
      text,
    ) || /\$\d|₹\d|\d+\s*(percent|times|fold|x)/i.test(text)
  );
}

/** Return true if any first-person pronoun exists. */
function hasFirstPerson(text: string): boolean {
  return /\b(i|me|my|myself|we|our|us)\b/i.test(text);
}

// ─────────────────────────────────────────────────────────────────────────────
// Public API
// ─────────────────────────────────────────────────────────────────────────────

export interface EnhanceResult {
  enhanced: string;
  changes: string[];
  hasMetric: boolean;
  tipToAdd?: string;
}

/**
 * Synchronously enhance a resume bullet point with enterprise-grade rules.
 * Always returns something better than the input.
 */
export function enhanceBullet(raw: string): EnhanceResult {
  let text = raw.trim();
  const changes: string[] = [];

  if (!text) return { enhanced: text, changes: [], hasMetric: false };

  // ── Step 1: Remove leading bullet markers ──────────────────────────────────
  text = text.replace(/^[•\-–—▪]\s*/, "");

  // ── Step 2: Remove first-person language ───────────────────────────────────
  if (hasFirstPerson(text)) {
    const cleaned = removeFirstPerson(text);
    if (cleaned && cleaned !== text) {
      changes.push("Removed first-person pronouns");
      text = cleaned;
    }
  }

  if (!text) return { enhanced: raw.trim(), changes: [], hasMetric: false };

  // ── Step 3: Replace weak/passive openers ──────────────────────────────────
  let weakReplaced = false;
  for (const { pattern, label } of WEAK_STARTERS) {
    if (pattern.test(text)) {
      const rest = text.replace(pattern, "").trim();
      const domain = detectDomain(rest || text);
      const verb   = pickVerb(domain);
      const restLc = rest ? rest[0].toLowerCase() + rest.slice(1) : rest;
      text = `${verb} ${restLc}`;
      changes.push(`Replaced weak opener "${label}" with "${verb}"`);
      weakReplaced = true;
      break;
    }
  }

  // ── Step 4: Prepend action verb if bullet still lacks one ──────────────────
  if (!weakReplaced && !startsWithActionVerb(text)) {
    const domain = detectDomain(text);
    const verb   = pickVerb(domain);
    const restLc = text[0].toLowerCase() + text.slice(1);
    text = `${verb} ${restLc}`;
    changes.push(`Added action verb "${verb}"`);
  }

  // ── Step 5: Capitalise first letter ───────────────────────────────────────
  if (text && text[0] !== text[0].toUpperCase()) {
    text = text[0].toUpperCase() + text.slice(1);
    if (!changes.some((c) => c.includes("Capitalised"))) {
      changes.push("Capitalised first letter");
    }
  }

  // ── Step 6: Remove trailing period (resume convention) ────────────────────
  text = text.replace(/\.$/, "");

  // ── Step 7: Collapse double spaces ────────────────────────────────────────
  text = text.replace(/\s{2,}/g, " ").trim();

  // ── Step 8: Metric nudge tip ──────────────────────────────────────────────
  const metricFound = hasMetric(text);
  const tipToAdd = !metricFound
    ? "Add a number to strengthen this bullet — e.g. 'by 30%', 'for 5K+ users', 'cutting time by 2 hrs'"
    : undefined;

  return { enhanced: text, changes, hasMetric: metricFound, tipToAdd };
}

// ─────────────────────────────────────────────────────────────────────────────
// Section-level analytics
// ─────────────────────────────────────────────────────────────────────────────

export interface BulletAnalysis {
  totalBullets:    number;
  withMetrics:     number;
  withActionVerbs: number;
  withFirstPerson: number;
  metricPct:       number;
  actionVerbPct:   number;
  overallStrength: "strong" | "good" | "weak";
}

export function analyseBullets(bullets: string[]): BulletAnalysis {
  const filled = bullets.filter((b) => b.trim());
  if (!filled.length) {
    return {
      totalBullets: 0, withMetrics: 0, withActionVerbs: 0, withFirstPerson: 0,
      metricPct: 0, actionVerbPct: 0, overallStrength: "weak",
    };
  }

  const withMetrics     = filled.filter(hasMetric).length;
  const withActionVerbs = filled.filter((b) => startsWithActionVerb(b.trim())).length;
  const withFirstPerson = filled.filter(hasFirstPerson).length;

  const metricPct     = Math.round((withMetrics     / filled.length) * 100);
  const actionVerbPct = Math.round((withActionVerbs / filled.length) * 100);

  const overallStrength =
    metricPct >= 50 && actionVerbPct >= 70 ? "strong" :
    metricPct >= 25 || actionVerbPct >= 50  ? "good"   : "weak";

  return {
    totalBullets: filled.length,
    withMetrics, withActionVerbs, withFirstPerson,
    metricPct, actionVerbPct, overallStrength,
  };
}
