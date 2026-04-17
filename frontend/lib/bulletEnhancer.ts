/**
 * Rule-based bullet point enhancer.
 * Zero API calls. Zero cost. Works offline.
 * Detects weak patterns and rewrites bullets using professional templates.
 */

// ── Weak starter patterns ──
const WEAK_STARTERS: { pattern: RegExp; label: string }[] = [
  { pattern: /^(was responsible for|responsible for)/i, label: "responsible for" },
  { pattern: /^(i (worked|helped|assisted|did|made|had|was))/i, label: "first-person" },
  { pattern: /^(worked (on|with|in|for))/i, label: "worked on" },
  { pattern: /^(helped (to|with)?)/i, label: "helped" },
  { pattern: /^(assisted (in|with)?)/i, label: "assisted" },
  { pattern: /^(participated in)/i, label: "participated" },
  { pattern: /^(involved in)/i, label: "involved in" },
  { pattern: /^(did the)/i, label: "did the" },
  { pattern: /^(made (a|the)?)/i, label: "made" },
  { pattern: /^(in charge of)/i, label: "in charge of" },
  { pattern: /^(tasked with)/i, label: "tasked with" },
  { pattern: /^(part of a?)/i, label: "part of" },
];

// ── Strong action verbs by domain ──
const ACTION_VERBS = {
  backend:  ["Engineered", "Architected", "Implemented", "Optimized", "Deployed", "Built", "Refactored", "Designed"],
  frontend: ["Built", "Designed", "Developed", "Implemented", "Created", "Optimized", "Improved", "Crafted"],
  data:     ["Analyzed", "Processed", "Transformed", "Optimized", "Reduced", "Improved", "Automated", "Streamlined"],
  testing:  ["Tested", "Validated", "Automated", "Improved", "Reduced", "Maintained", "Monitored", "Debugged"],
  team:     ["Led", "Collaborated", "Coordinated", "Mentored", "Facilitated", "Delivered", "Achieved", "Executed"],
  general:  ["Built", "Developed", "Designed", "Implemented", "Optimized", "Improved", "Delivered", "Achieved"],
};

// ── Detect domain from bullet text ──
function detectDomain(text: string): keyof typeof ACTION_VERBS {
  const t = text.toLowerCase();
  if (/spring|java|api|backend|server|database|sql|rest|microservice/.test(t)) return "backend";
  if (/react|angular|vue|frontend|css|html|ui|ux|component/.test(t)) return "frontend";
  if (/data|analytics|pipeline|etl|ml|model|train|predict/.test(t)) return "data";
  if (/test|qa|junit|selenium|bug|fix|debug|coverage/.test(t)) return "testing";
  if (/team|lead|mentor|manage|coordinate|sprint|agile/.test(t)) return "team";
  return "general";
}

// ── Pick a random strong verb for domain ──
function pickVerb(domain: keyof typeof ACTION_VERBS, avoid?: string): string {
  const verbs = ACTION_VERBS[domain].filter((v) =>
    !avoid || !v.toLowerCase().startsWith(avoid.toLowerCase().slice(0, 3))
  );
  return verbs[Math.floor(Math.random() * verbs.length)];
}

// ── Metric detection ──
function hasMetric(text: string): boolean {
  return /\d+\s*(%|x|\+|k\b|m\b|ms\b|sec|min|hr|day|week|month|year|user|request|call|deploy|ticket|member)/i.test(text)
    || /\$\d|₹\d|\d+\s*(percent|times|fold)/i.test(text);
}

// ── First-person pronoun detection ──
function hasFirstPerson(text: string): boolean {
  return /\b(i|me|my|myself|we|our|us)\b/i.test(text);
}

// ── Remove first-person from bullet ──
function removeFirstPerson(text: string): string {
  // Simplest correct approach: remove "I " and capitalize the verb
  return text
    .replace(/^I ([a-z])/i, (_, c) => c.toUpperCase())      // "I built" → "Built"
    .replace(/\bI ([a-z])/gi, (_, c) => c.toUpperCase())   // mid-sentence "I helped" → "Helped"
    .replace(/\bmy\b/gi, "the")
    .replace(/\bwe\b/gi, "the team")
    .replace(/\bour\b/gi, "the");
}

// ── Main enhancement function ──
export interface EnhanceResult {
  enhanced: string;
  changes: string[];
  hasMetric: boolean;
  tipToAdd?: string;
}

export function enhanceBullet(raw: string): EnhanceResult {
  let text = raw.trim();
  const changes: string[] = [];

  if (!text) return { enhanced: text, changes: [], hasMetric: false };

  // Step 1: Remove first-person
  if (hasFirstPerson(text)) {
    text = removeFirstPerson(text);
    changes.push("Removed first-person pronouns");
  }

  // Step 2: Remove bullet prefix if present
  text = text.replace(/^[•\-–—▪]\s*/, "");

  // Step 3: Replace weak starters
  for (const { pattern, label } of WEAK_STARTERS) {
    if (pattern.test(text)) {
      const rest = text.replace(pattern, "").trim();
      const domain = detectDomain(rest);
      const verb = pickVerb(domain);
      text = `${verb} ${rest}`;
      changes.push(`Replaced weak opener "${label}" with action verb "${verb}"`);
      break;
    }
  }

  // Step 4: Capitalise first letter
  if (text && text[0] !== text[0].toUpperCase()) {
    text = text[0].toUpperCase() + text.slice(1);
    changes.push("Capitalised first letter");
  }

  // Step 5: Ensure ends with no trailing period (resume style)
  text = text.replace(/\.$/, "");

  // Step 6: Metric tip
  const metricFound = hasMetric(text);
  const tipToAdd = !metricFound
    ? "💡 Add a number to this bullet — e.g. 'by 30%', 'for 5K+ users', 'reducing time by 2hrs'"
    : undefined;

  return { enhanced: text, changes, hasMetric: metricFound, tipToAdd };
}

// ── Analyse all bullets and give section-level summary ──
export interface BulletAnalysis {
  totalBullets: number;
  withMetrics: number;
  withActionVerbs: number;
  withFirstPerson: number;
  metricPct: number;
  actionVerbPct: number;
  overallStrength: "strong" | "good" | "weak";
}

const ACTION_VERB_LIST = [
  "built","designed","developed","engineered","created","implemented","deployed",
  "optimized","reduced","increased","improved","led","managed","delivered","automated",
  "refactored","migrated","integrated","architected","launched","achieved","collaborated",
  "streamlined","enhanced","resolved","debugged","tested","analyzed","coordinated",
  "accelerated","drove","spearheaded","scaled","configured","monitored","facilitated",
];

export function analyseBullets(bullets: string[]): BulletAnalysis {
  const filled = bullets.filter((b) => b.trim());
  if (!filled.length) return {
    totalBullets: 0, withMetrics: 0, withActionVerbs: 0, withFirstPerson: 0,
    metricPct: 0, actionVerbPct: 0, overallStrength: "weak",
  };

  const withMetrics = filled.filter(hasMetric).length;
  const withActionVerbs = filled.filter((b) => {
    const w = b.toLowerCase().split(" ")[0];
    return ACTION_VERB_LIST.some((v) => w.startsWith(v));
  }).length;
  const withFirstPerson = filled.filter(hasFirstPerson).length;

  const metricPct    = Math.round((withMetrics / filled.length) * 100);
  const actionVerbPct= Math.round((withActionVerbs / filled.length) * 100);

  const overallStrength =
    metricPct >= 50 && actionVerbPct >= 70 ? "strong" :
    metricPct >= 25 || actionVerbPct >= 50  ? "good"   : "weak";

  return {
    totalBullets: filled.length,
    withMetrics, withActionVerbs, withFirstPerson,
    metricPct, actionVerbPct, overallStrength,
  };
}
