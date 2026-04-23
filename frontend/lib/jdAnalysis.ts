export interface JDKeyword {
  word: string;
  count: number;
  category: "tech" | "soft" | "domain" | "action";
  isRequired: boolean; // appeared in "must-have" / "required" context
  present: boolean; // found in resume
}

export interface JDAnalysisResult {
  matchScore: number; // 0–100
  keywords: JDKeyword[];
  presentCount: number;
  missingCritical: string[];
  missingNiceToHave: string[];
  quickWins: string[];
  wordCount: number;
}

// Tech skill patterns
const TECH_PATTERNS = [
  /\b(python|javascript|typescript|java|golang|go|rust|ruby|php|swift|kotlin|scala|c\+\+|c#|\.net|r\b)\b/gi,
  /\b(react|vue|angular|next\.?js|svelte|node\.?js|express|fastapi|django|flask|spring|rails)\b/gi,
  /\b(docker|kubernetes|k8s|aws|gcp|azure|terraform|ansible|jenkins|github actions|ci\/cd|devops)\b/gi,
  /\b(postgresql|mysql|mongodb|redis|elasticsearch|cassandra|dynamodb|sqlite|oracle|sql\b)\b/gi,
  /\b(machine learning|deep learning|nlp|llm|pytorch|tensorflow|scikit.learn|pandas|numpy|spark)\b/gi,
  /\b(git|jira|confluence|figma|postman|graphql|rest|grpc|kafka|rabbitmq|linux|bash)\b/gi,
];

const SOFT_SKILL_PATTERNS = [
  /\b(communication|collaboration|teamwork|leadership|problem.solving|critical.thinking)\b/gi,
  /\b(agile|scrum|kanban|cross.functional|stakeholder|mentoring|mentorship)\b/gi,
  /\b(analytical|detail.oriented|self.starter|ownership|accountability|adaptable)\b/gi,
];

const REQUIRED_SIGNALS = [
  /\b(required|must.have|must have|mandatory|essential|minimum|need|needs)\b/gi,
];

const PREFERRED_SIGNALS = [
  /\b(preferred|nice.to.have|bonus|plus|advantage|optional|desired|ideally)\b/gi,
];

function extractContext(jd: string, keyword: string, windowSize = 80): string {
  const idx = jd.toLowerCase().indexOf(keyword.toLowerCase());
  if (idx < 0) return "";
  const start = Math.max(0, idx - windowSize);
  const end = Math.min(jd.length, idx + keyword.length + windowSize);
  return jd.slice(start, end);
}

function isRequired(jd: string, keyword: string): boolean {
  const ctx = extractContext(jd, keyword);
  return REQUIRED_SIGNALS.some((r) => { r.lastIndex = 0; return r.test(ctx); });
}

function isPreferred(jd: string, keyword: string): boolean {
  const ctx = extractContext(jd, keyword);
  return PREFERRED_SIGNALS.some((r) => { r.lastIndex = 0; return r.test(ctx); });
}

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9+#.\s/-]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length > 2);
}

function countOccurrences(text: string, word: string): number {
  const r = new RegExp(`\\b${word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "gi");
  return (text.match(r) ?? []).length;
}

export function analyzeJD(
  jdText: string,
  resumeText: string
): JDAnalysisResult {
  if (!jdText.trim()) {
    return {
      matchScore: 0,
      keywords: [],
      presentCount: 0,
      missingCritical: [],
      missingNiceToHave: [],
      quickWins: [],
      wordCount: 0,
    };
  }

  const jdLower = jdText.toLowerCase();
  const resumeLower = resumeText.toLowerCase();
  const wordCount = tokenize(jdText).length;

  const foundKeywords = new Map<string, JDKeyword>();

  // Extract tech keywords
  for (const pattern of TECH_PATTERNS) {
    pattern.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = pattern.exec(jdLower)) !== null) {
      const word = m[0].toLowerCase().trim();
      if (foundKeywords.has(word)) continue;
      foundKeywords.set(word, {
        word,
        count: countOccurrences(jdText, word),
        category: "tech",
        isRequired: isRequired(jdText, word),
        present: resumeLower.includes(word),
      });
    }
  }

  // Extract soft skill keywords
  for (const pattern of SOFT_SKILL_PATTERNS) {
    pattern.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = pattern.exec(jdLower)) !== null) {
      const word = m[0].toLowerCase().trim();
      if (foundKeywords.has(word)) continue;
      foundKeywords.set(word, {
        word,
        count: countOccurrences(jdText, word),
        category: "soft",
        isRequired: isRequired(jdText, word),
        present: resumeLower.includes(word),
      });
    }
  }

  const keywords = Array.from(foundKeywords.values()).sort(
    (a, b) => b.count - a.count
  );

  const presentCount = keywords.filter((k) => k.present).length;
  const total = keywords.length || 1;
  const matchScore = Math.round((presentCount / total) * 100);

  const missingCritical = keywords
    .filter((k) => !k.present && (k.isRequired || k.count >= 2))
    .map((k) => k.word);

  const missingNiceToHave = keywords
    .filter((k) => !k.present && !k.isRequired && k.count < 2)
    .map((k) => k.word);

  // Quick wins = missing high-frequency keywords that are easy to add
  const quickWins = keywords
    .filter((k) => !k.present && k.count >= 2)
    .slice(0, 5)
    .map((k) => k.word);

  return {
    matchScore,
    keywords,
    presentCount,
    missingCritical,
    missingNiceToHave,
    quickWins,
    wordCount,
  };
}

export function resumeToText(resume: Record<string, unknown>): string {
  const parts: string[] = [];
  const p = (resume.personal ?? {}) as Record<string, string>;
  if (p.name) parts.push(p.name);
  if (p.title) parts.push(p.title);
  if (resume.summary) parts.push(resume.summary as string);

  const skills = (resume.skills ?? {}) as Record<string, string[]>;
  for (const arr of Object.values(skills)) {
    if (Array.isArray(arr)) parts.push(arr.join(" "));
  }

  for (const exp of (resume.experience as Record<string, unknown>[]) ?? []) {
    parts.push((exp.title ?? "") as string);
    parts.push((exp.company ?? "") as string);
    for (const b of (exp.bullets as string[]) ?? []) parts.push(b);
  }

  for (const proj of (resume.projects as Record<string, unknown>[]) ?? []) {
    parts.push((proj.name ?? "") as string);
    parts.push((proj.description ?? "") as string);
    if (Array.isArray(proj.tech)) parts.push((proj.tech as string[]).join(" "));
  }

  for (const cert of (resume.certifications as Record<string, unknown>[]) ?? []) {
    parts.push((cert.name ?? "") as string);
  }

  for (const ach of (resume.achievements as Record<string, unknown>[]) ?? []) {
    parts.push((ach.title ?? "") as string);
    parts.push((ach.description ?? "") as string);
  }

  return parts.join(" ");
}
