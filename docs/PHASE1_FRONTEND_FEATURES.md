# Phase 1 — Frontend Development Plan
> **Goal:** Transform the current step-wizard into a professional, fast, side-by-side live editor with a GUVI-grade ATS scoring engine. Zero backend changes needed for most of this phase. 100% free.

---

## Table of Contents
1. [Layout Overhaul — Template-First + Side-by-Side Editor](#1-layout-overhaul--template-first--side-by-side-editor)
2. [Live HTML/CSS Resume Preview (No API Calls)](#2-live-htmlcss-resume-preview-no-api-calls)
3. [ATS Score Engine — GUVI-Grade Rebuild](#3-ats-score-engine--guvi-grade-rebuild)
4. [Fast Form Completion UX](#4-fast-form-completion-ux)
5. [Improve Existing Step Components](#5-improve-existing-step-components)
6. [Accessibility & Performance](#6-accessibility--performance)
7. [Implementation File-by-File Checklist](#7-implementation-file-by-file-checklist)

---

## 1. Layout Overhaul — Template-First + Side-by-Side Editor

### Current Problem
- User fills the whole form then sees the resume at step 9 (preview)
- Preview calls the FastAPI PDF endpoint — slow (5–30 sec, cold start)
- No feedback on how the resume looks while filling in data
- Template is selected at step 8 — too late

### Target Layout

```
┌─────────────────────────────────────────────────────────────────┐
│  ResumeForge         [Import Resume]        ATS: 74 ●●●●○○      │  ← sticky header
├──────────────────────────┬──────────────────────────────────────┤
│                          │                                       │
│  FORM PANEL (left 45%)   │   LIVE PREVIEW PANEL (right 55%)     │
│                          │                                       │
│  [1][2][3][4][5][6][7]   │   ┌─────────────────────────────┐    │
│                          │   │  John Doe                   │    │
│  ── Personal Info ──     │   │  john@email.com · +91...    │    │
│                          │   │                             │    │
│  Full Name *             │   │  EXPERIENCE                 │    │
│  ┌──────────────────┐    │   │  Software Engineer          │    │
│  │ John Doe         │    │   │  Google · Jan 2022–Present  │    │
│  └──────────────────┘    │   │  • Built REST APIs...       │    │
│                          │   │                             │    │
│  Email *                 │   │  EDUCATION                  │    │
│  ┌──────────────────┐    │   │  B.Tech CSE · VIT · 2022    │    │
│  │ john@email.com   │    │   │                             │    │
│  └──────────────────┘    │   │  SKILLS                     │    │
│                          │   │  Python · React · AWS...    │    │
│  [← Back]    [Next →]    │   └─────────────────────────────┘    │
│                          │                                       │
│                          │   [Change Template]  [↓ Download PDF] │
├──────────────────────────┴──────────────────────────────────────┤
│  ATS SCORE BAR — live, always visible at bottom                  │
└─────────────────────────────────────────────────────────────────┘
```

### Step 0: Template Selection (Landing Gate)
Before the builder opens, show a **full-screen template picker**:

```
┌────────────────────────────────────────────────────┐
│  Choose your resume style                          │
│  You can change this anytime later                │
│                                                    │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐        │
│  │ MINIMAL  │  │ MODERN   │  │ CLASSIC  │        │
│  │          │  │          │  │          │        │
│  │ [Preview]│  │ [Preview]│  │ [Preview]│        │
│  │          │  │          │  │          │        │
│  │ ○ Select │  │ ● Select │  │ ○ Select │        │
│  └──────────┘  └──────────┘  └──────────┘        │
│                                                    │
│              [Start Building →]                    │
└────────────────────────────────────────────────────┘
```

**Implementation:**
- Add `templateSelected: boolean` to Zustand store
- If `!templateSelected`, render `<TemplateGate />` fullscreen
- After picking template → set `templateSelected: true` → show builder
- Template can still be changed via floating button in preview panel

### Responsive Behavior
- **Desktop (>= 1024px):** Side-by-side layout (45% form / 55% preview)
- **Tablet (768–1023px):** Tabs at top — "Edit" | "Preview" — user switches manually
- **Mobile (<768px):** Form only; sticky "Preview" FAB button opens preview in a slide-over panel

---

## 2. Live HTML/CSS Resume Preview (No API Calls)

### Current Problem
`ResumePreview.tsx` calls `/api/generate-pdf` for every preview — slow, requires backend up, hits rate limits.

### Solution: Pure HTML/CSS Renderer
Replace the PDF preview with a **pixel-perfect HTML/CSS clone** of each template. Updates instantly as user types (debounced 300ms). PDF is generated only on "Download PDF" click.

### Architecture

```
frontend/
├── components/
│   ├── LivePreview.tsx           ← NEW: wrapper with zoom, page count
│   └── templates/
│       ├── MinimalTemplate.tsx   ← NEW: HTML/CSS version of minimal.tex
│       ├── ModernTemplate.tsx    ← NEW: HTML/CSS version of modern.tex
│       └── ClassicTemplate.tsx  ← NEW: HTML/CSS version of classic.tex
```

### `LivePreview.tsx` — Component Spec

```tsx
// Renders the selected HTML/CSS template with the live resume data
// Updates on every store change (debounced 300ms)
// Scales to fit in the preview panel via CSS transform: scale()

interface LivePreviewProps {
  template: "minimal" | "modern" | "classic";
  resume: ResumeData;
  scale?: number;  // default: auto-fit
}
```

**Key behaviors:**
- A4 paper dimensions in the preview: `794px × 1123px` (96dpi equivalent)
- Outer container clips to the preview panel width, scales down with `transform: scale(fitRatio)`
- Page overflow indicator: "Page 2 of 2" badge when content overflows A4 height
- Skeleton shimmer shown for first 300ms on load

### Template Component Spec — `ModernTemplate.tsx` (example)

```tsx
// Matches modern.tex.jinja2 visually — indigo accent, clean sections
// Pure HTML + Tailwind inline styles (no Tailwind classes — avoids purge issues)
// All content is plain text (no HTML injection from user data)

export function ModernTemplate({ resume }: { resume: ResumeData }) {
  return (
    <div style={{ fontFamily: "Georgia, serif", fontSize: "11px", padding: "32px 40px", color: "#1e293b" }}>
      {/* Header */}
      <div style={{ borderBottom: "2px solid #4f46e5", paddingBottom: 12, marginBottom: 16 }}>
        <h1 style={{ fontSize: 22, fontWeight: 700 }}>{resume.personal.name}</h1>
        <div style={{ display: "flex", gap: 12, color: "#64748b", fontSize: 9, marginTop: 4 }}>
          <span>{resume.personal.email}</span>
          <span>{resume.personal.phone}</span>
          <span>{resume.personal.location}</span>
          {resume.personal.linkedin && <a href={resume.personal.linkedin}>LinkedIn</a>}
          {resume.personal.github && <a href={resume.personal.github}>GitHub</a>}
        </div>
      </div>
      {/* Summary */}
      {resume.summary && <Section title="SUMMARY"><p>{resume.summary}</p></Section>}
      {/* Experience */}
      ...
    </div>
  );
}
```

### Template Change Mid-Edit
- Floating "Change Template" button in the preview panel header
- Opens a mini template picker modal (3 thumbnails) — no page navigation needed
- Switching template instantly re-renders the live preview
- PDF template selection follows automatically

### Zoom Controls in Preview Panel

```
[50%]  [75%]  [100%]  [Fit]     ←  zoom buttons, top-right of preview panel
```

---

## 3. ATS Score Engine — GUVI-Grade Rebuild

### What GUVI Does That We Don't

| Feature | Current | GUVI-Style Target |
|---|---|---|
| Score display | Progress bar | Circular donut + percentage |
| Rule feedback | List of pass/fail | Prioritized "Quick Wins" panel |
| Role specificity | Generic rules | Role-targeted keyword matching |
| Keyword analysis | Yes/no per skill | Frequency + importance weight |
| Bullet analysis | Per-bullet verb check | Per-bullet impact score (0–10) |
| Real-time update | On ATS tab open | Live update as user types |
| Section scores | Yes | Yes + trend arrows (↑↓) |
| Industry benchmark | None | "Better than X% of applicants" |
| Missing keywords | None | Top 10 missing, ranked by importance |
| Readability | None | Flesch-Kincaid score |

### New ATS Architecture

```
frontend/lib/
├── ats/
│   ├── engine.ts          ← Rebuilt core (replaces atsRules.ts)
│   ├── keywordDB.ts       ← NEW: 2000+ skills by role/industry
│   ├── roleDetector.ts    ← NEW: auto-detect user's target role from resume
│   ├── bulletScorer.ts    ← NEW: per-bullet impact score 0–10
│   ├── readability.ts     ← NEW: Flesch-Kincaid implementation
│   └── benchmarks.ts      ← NEW: industry score benchmarks
```

### `keywordDB.ts` — Role-Specific Keyword Database

```typescript
// No API needed — static JSON bundled with the app
// 2000+ keywords across 20+ roles

export const KEYWORD_DB: Record<string, RoleKeywords> = {
  "software-engineer": {
    critical: ["REST API", "microservices", "Git", "SQL", "unit testing", "CI/CD", "Agile"],
    important: ["Docker", "Kubernetes", "AWS", "Redis", "PostgreSQL", "system design", "code review"],
    bonus: ["TypeScript", "GraphQL", "gRPC", "Terraform", "observability", "SLO", "SRE"],
  },
  "data-scientist": {
    critical: ["Python", "machine learning", "SQL", "pandas", "NumPy", "scikit-learn", "statistics"],
    important: ["TensorFlow", "PyTorch", "feature engineering", "model deployment", "A/B testing", "Jupyter"],
    bonus: ["MLflow", "Spark", "Databricks", "LLM", "NLP", "computer vision", "Airflow"],
  },
  "product-manager": {
    critical: ["product roadmap", "stakeholders", "user stories", "KPIs", "OKRs", "Agile", "Jira"],
    important: ["user research", "A/B testing", "product strategy", "cross-functional", "GTM", "metrics"],
    bonus: ["SQL", "Figma", "data-driven", "NPS", "churn", "retention", "funnel analysis"],
  },
  "frontend-developer": {
    critical: ["React", "JavaScript", "TypeScript", "HTML", "CSS", "responsive design", "REST API"],
    important: ["Next.js", "Redux", "Webpack", "performance optimization", "accessibility", "Jest"],
    bonus: ["Vue.js", "GraphQL", "WebSockets", "PWA", "micro-frontends", "Storybook", "Figma"],
  },
  "devops-engineer": {
    critical: ["CI/CD", "Docker", "Kubernetes", "AWS", "Linux", "infrastructure as code", "monitoring"],
    important: ["Terraform", "Jenkins", "GitLab CI", "Prometheus", "Grafana", "Helm", "Ansible"],
    bonus: ["eBPF", "service mesh", "Istio", "cost optimization", "SRE", "chaos engineering"],
  },
  // ... 15+ more roles
};

export type TargetRole = keyof typeof KEYWORD_DB;
export const ROLE_LABELS: Record<TargetRole, string> = {
  "software-engineer": "Software Engineer",
  "data-scientist": "Data Scientist",
  "product-manager": "Product Manager",
  "frontend-developer": "Frontend Developer",
  "devops-engineer": "DevOps Engineer",
  // ...
};
```

### `roleDetector.ts` — Auto-Detect Role

```typescript
// Scans resume title, experience titles, and skills to guess the target role
// User can override via dropdown

export function detectRole(resume: ResumeData): TargetRole {
  const text = [
    resume.personal.name,
    ...resume.experience.map(e => e.title),
    ...Object.values(resume.skills).flat(),
  ].join(" ").toLowerCase();

  const scores: Record<TargetRole, number> = {} as any;
  for (const [role, keywords] of Object.entries(KEYWORD_DB)) {
    scores[role as TargetRole] = keywords.critical
      .filter(k => text.includes(k.toLowerCase())).length;
  }
  return Object.entries(scores).sort((a, b) => b[1] - a[1])[0][0] as TargetRole;
}
```

### `bulletScorer.ts` — Per-Bullet Impact Score (0–10)

```typescript
// Score each bullet 0–10 based on:
// +2: starts with strong action verb
// +2: contains a metric/number
// +2: contains a result keyword (reduced, increased, improved, achieved)
// +1: length 10–25 words (sweet spot)
// +1: mentions a skill from the skills section
// +1: no pronouns
// +1: no passive voice
// -2: contains buzzwords (passionate, team player, etc.)

export function scoreBullet(bullet: string, skills: string[]): BulletScore {
  let score = 0;
  const reasons: string[] = [];
  const lower = bullet.toLowerCase();

  const startsWithActionVerb = STRONG_ACTION_VERBS.some(v => lower.startsWith(v));
  if (startsWithActionVerb) { score += 2; reasons.push("Strong action verb"); }
  else reasons.push("⚠ Doesn't start with a strong action verb");

  const hasNumber = /\d+/.test(bullet);
  if (hasNumber) { score += 2; reasons.push("Contains a metric"); }
  else reasons.push("⚠ No numbers/metrics — quantify your impact");

  // ... etc

  return { score: Math.min(10, score), reasons, suggestion: generateSuggestion(bullet) };
}
```

### New `ATSScorecard.tsx` — GUVI-Style UI

```
┌──────────────────────────────────────────────────────────────────┐
│  ATS COMPATIBILITY SCORE                    Target Role: [▼ SE ] │
│                                                                   │
│     ┌─────────────────┐   Quick Wins (do these now):            │
│     │      82          │   1. Add "Docker" to skills (+6 pts)   │
│     │    /100          │   2. Add metric to bullet 3 (+4 pts)   │
│     │   ████░░         │   3. Add LinkedIn URL (+3 pts)         │
│     └─────────────────┘   ─────────────────────────────────────  │
│      Better than 73%      Missing Keywords (role-specific):      │
│      of resumes           • CI/CD  • System Design  • Docker     │
│                           • PostgreSQL  • Code Review            │
├──────────────────────────────────────────────────────────────────┤
│  Section Scores                                                   │
│                                                                   │
│  Contact    ████████░░  87%  ✓                                   │
│  Experience ██████░░░░  65%  ↑ Add metrics to bullets            │
│  Education  █████████░  92%  ✓                                   │
│  Skills     ████████░░  80%  ↑ Add Docker, CI/CD                 │
│  Content    ███████░░░  72%  ↑ Strengthen summary                │
│  Format     ██████████ 100%  ✓                                    │
├──────────────────────────────────────────────────────────────────┤
│  Bullet Impact Scores (Experience)                               │
│                                                                   │
│  "Built REST APIs..."           8/10  ████████░░  Great          │
│  "Worked on backend..."         3/10  ███░░░░░░░  Weak ↗ Fix     │
│  "Responsible for testing..."   2/10  ██░░░░░░░░  Weak ↗ Fix     │
│                                                                   │
│  Readability Score: 68/100 (Good)   Keyword Density: 23 keywords │
└──────────────────────────────────────────────────────────────────┘
```

### Key ATS Component Changes

**1. Circular Score Donut**
```tsx
// components/ats/ScoreDonut.tsx
// SVG-based circular progress, no library needed
// Color: red < 60, amber 60-79, green >= 80
// Animated on mount and on score change

function ScoreDonut({ score }: { score: number }) {
  const circumference = 2 * Math.PI * 45;
  const strokeDashoffset = circumference - (score / 100) * circumference;
  return (
    <svg width="120" height="120" viewBox="0 0 100 100">
      <circle cx="50" cy="50" r="45" fill="none" stroke="#e2e8f0" strokeWidth="8" />
      <circle cx="50" cy="50" r="45" fill="none"
        stroke={score >= 80 ? "#10b981" : score >= 60 ? "#f59e0b" : "#ef4444"}
        strokeWidth="8" strokeDasharray={circumference}
        strokeDashoffset={strokeDashoffset}
        strokeLinecap="round" transform="rotate(-90 50 50)"
        style={{ transition: "stroke-dashoffset 0.8s ease" }}
      />
      <text x="50" y="54" textAnchor="middle" fontSize="20" fontWeight="700">{score}</text>
    </svg>
  );
}
```

**2. Quick Wins Panel**
```tsx
// Top 3 highest-impact, incomplete rules — sorted by (severity_weight * !passed)
// Each item shows: icon, text, estimated point gain

function QuickWins({ cats }: { cats: CategoryResult[] }) {
  const wins = cats.flatMap(c => c.rules)
    .filter(r => !r.passed)
    .sort((a, b) => SEVERITY_WEIGHT[b.severity] - SEVERITY_WEIGHT[a.severity])
    .slice(0, 3);

  return (
    <div>
      <h4>Quick Wins</h4>
      {wins.map(w => (
        <div key={w.id} className="flex gap-2 items-start p-2 rounded-lg bg-amber-50">
          <span>⚡</span>
          <div>
            <p className="font-medium text-sm">{w.tip}</p>
            <p className="text-xs text-slate-400">+{SEVERITY_WEIGHT[w.severity]} pts</p>
          </div>
        </div>
      ))}
    </div>
  );
}
```

**3. Missing Keywords Panel (Role-Specific)**
```tsx
// Shows keywords from KEYWORD_DB that are missing from the resume text
// Grouped: Critical Missing / Important Missing / Bonus
// "Add to Skills" one-click button next to each

function MissingKeywords({ resume, role }: { resume: ResumeData, role: TargetRole }) {
  const resumeText = resumeToText(resume).toLowerCase();
  const db = KEYWORD_DB[role];

  const missingCritical = db.critical.filter(k => !resumeText.includes(k.toLowerCase()));
  const missingImportant = db.important.filter(k => !resumeText.includes(k.toLowerCase()));

  return (
    <div>
      {missingCritical.length > 0 && (
        <div>
          <span className="text-red-600 font-semibold text-xs">Critical Missing:</span>
          <div className="flex flex-wrap gap-1 mt-1">
            {missingCritical.map(k => (
              <button key={k} onClick={() => addSkill(k)}
                className="text-xs bg-red-50 text-red-700 border border-red-200 rounded px-2 py-0.5 hover:bg-red-100">
                + {k}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
```

**4. Per-Bullet Impact Scores in Experience Step**
- Each bullet textarea shows a small score badge: `7/10 ●●●●●●●○○○`
- Click badge → tooltip with reasons + AI suggestion
- Color: green (8-10), amber (5-7), red (0-4)
- Updates in real-time as user edits the bullet

**5. Live ATS Score in Header**
```tsx
// Sticky header shows mini ATS score at all times
// "ATS: 74" with a 5-dot progress bar
// Updates as user types (debounced 500ms)

<header>
  <span>ATS: {score}</span>
  <div className="flex gap-0.5">
    {[1,2,3,4,5].map(i => (
      <div key={i} className={`w-2 h-2 rounded-full ${i <= Math.ceil(score/20) ? "bg-indigo-600" : "bg-slate-200"}`} />
    ))}
  </div>
</header>
```

**6. Industry Benchmark**
```typescript
// benchmarks.ts
export const BENCHMARKS: Record<TargetRole, { p25: number, p50: number, p75: number }> = {
  "software-engineer": { p25: 48, p50: 65, p75: 82 },
  "data-scientist":    { p25: 45, p50: 62, p75: 79 },
  "frontend-developer":{ p25: 50, p50: 67, p75: 83 },
  // ...
};

// Display: "Better than 73% of Software Engineer resumes"
export function getBenchmarkText(score: number, role: TargetRole): string {
  const b = BENCHMARKS[role];
  if (score >= b.p75) return `Better than 75% of ${ROLE_LABELS[role]} resumes`;
  if (score >= b.p50) return `Better than 50% of ${ROLE_LABELS[role]} resumes`;
  if (score >= b.p25) return `Better than 25% of ${ROLE_LABELS[role]} resumes`;
  return `Below average for ${ROLE_LABELS[role]} — use Quick Wins to improve`;
}
```

**7. Readability Score**
```typescript
// lib/ats/readability.ts
// Flesch Reading Ease: 206.835 - 1.015*(words/sentences) - 84.6*(syllables/words)
// Score interpretation: 70-80 = easy (ideal for resumes), <50 = too complex

export function fleschScore(text: string): { score: number; label: string } {
  const sentences = text.split(/[.!?]+/).filter(s => s.trim().length > 3).length || 1;
  const words = text.trim().split(/\s+/).length;
  const syllables = countSyllables(text);  // simple heuristic: vowel groups

  const score = Math.max(0, Math.min(100,
    206.835 - 1.015 * (words / sentences) - 84.6 * (syllables / words)
  ));

  const label = score >= 70 ? "Easy to read" : score >= 50 ? "Moderate" : "Too complex";
  return { score: Math.round(score), label };
}
```

---

## 4. Fast Form Completion UX

### Problem
Current form is slow to fill — no autocomplete, no smart defaults, no paste-to-fill.

### 4.1 Skill Autocomplete (`SkillsStep.tsx`)

Replace comma-separated text inputs with a **tag-input with autocomplete**:

```tsx
// components/ui/SkillTagInput.tsx
// User types "Reac" → dropdown shows: React, React Native, React Query, React Router
// Press Enter or click to add as a chip/tag
// Chips are removable via × button
// Source: static JSON of 2000+ curated tech skills (bundled, no API)

const SKILLS_LIST = ["React", "Next.js", "TypeScript", "JavaScript", "Python", "FastAPI",
  "Docker", "Kubernetes", "AWS", "PostgreSQL", "Redis", "Git", "CI/CD", /* ... 2000+ */];

function SkillTagInput({ value, onChange, placeholder }: Props) {
  const [query, setQuery] = useState("");
  const suggestions = SKILLS_LIST.filter(s =>
    s.toLowerCase().includes(query.toLowerCase()) && !value.includes(s)
  ).slice(0, 6);

  return (
    <div className="flex flex-wrap gap-1 p-2 border rounded-lg focus-within:ring-2">
      {value.map(skill => (
        <span key={skill} className="chip">
          {skill} <button onClick={() => removeSkill(skill)}>×</button>
        </span>
      ))}
      <input value={query} onChange={e => setQuery(e.target.value)}
        onKeyDown={handleKeyDown} placeholder={placeholder} />
      {suggestions.length > 0 && <Dropdown items={suggestions} onSelect={addSkill} />}
    </div>
  );
}
```

### 4.2 Smart Date Pickers (`ExperienceStep.tsx`, `EducationStep.tsx`)

Replace text input for dates with a **Month + Year selector**:

```tsx
// components/ui/MonthYearPicker.tsx
// Two dropdowns: Month (Jan-Dec) and Year (current-30 years)
// Much faster than typing "Jan 2022"
// Outputs standardized "Jan 2022" format to satisfy ATS date rule

function MonthYearPicker({ value, onChange }: Props) {
  const [month, year] = parseDate(value);
  return (
    <div className="flex gap-2">
      <select value={month} onChange={e => onChange(`${e.target.value} ${year}`)}>
        {MONTHS.map(m => <option key={m}>{m}</option>)}
      </select>
      <select value={year} onChange={e => onChange(`${month} ${e.target.value}`)}>
        {YEARS.map(y => <option key={y}>{y}</option>)}
      </select>
    </div>
  );
}
```

### 4.3 Bullet Point Enhancement In-Line

Each bullet textarea gets an **"✨ Enhance"** button:

```tsx
// When clicked: shows a loading spinner for 500ms (simulated), then replaces
// bullet with an enhanced version using simple local rules (not AI yet):
// - Capitalize first letter
// - Add strong action verb if missing
// - Suggest adding a metric placeholder: "[X]% improvement" if no number

function BulletEnhancer({ bullet, onAccept }: Props) {
  const enhanced = enhanceBulletLocally(bullet);  // lib/bulletEnhancer.ts
  return (
    <div className="mt-1 p-2 bg-indigo-50 rounded-lg border border-indigo-100 text-sm">
      <p className="text-xs text-indigo-500 font-medium mb-1">✨ Suggested improvement:</p>
      <p className="text-slate-700">{enhanced}</p>
      <div className="flex gap-2 mt-2">
        <button onClick={() => onAccept(enhanced)} className="text-xs btn-primary py-1">Accept</button>
        <button className="text-xs btn-ghost py-1">Dismiss</button>
      </div>
    </div>
  );
}
```

### 4.4 Paste-to-Parse (Quick Fill)

In `PersonalStep.tsx`, add a **"Paste LinkedIn Bio"** button:
- User pastes their LinkedIn About section
- Simple regex extracts: phone, email, LinkedIn URL, GitHub URL, location
- Pre-fills matching fields

In `SummaryStep.tsx`, add a **"Generate from Experience"** button:
- Reads first experience title + skills
- Uses a template: `"{title} with {N}+ years of experience in {top 3 skills}. Proven track record of {first bullet summary}."`
- One-click fills the summary field

### 4.5 Progress Completion Bar (Always Visible)

In the form panel header:

```
Resume Completeness: ████████░░░  78%
Fill Projects to reach 90%  →
```

```typescript
// lib/completenessScore.ts
// Separate from ATS score — measures data completeness, not quality

export function computeCompleteness(resume: ResumeData): { score: number; nextAction: string } {
  let score = 0;
  if (resume.personal.name)            score += 5;
  if (resume.personal.email)           score += 5;
  if (resume.personal.phone)           score += 5;
  if (resume.personal.location)        score += 3;
  if (resume.personal.linkedin)        score += 4;
  if (resume.personal.github)          score += 3;
  if (resume.summary.length >= 100)    score += 10;
  if (resume.experience.length >= 1)   score += 15;
  if (resume.experience.length >= 2)   score += 5;
  if (resume.experience.every(e => e.bullets.length >= 3)) score += 10;
  if (resume.education.length >= 1)    score += 10;
  if (Object.values(resume.skills).flat().length >= 8) score += 10;
  if (resume.projects.length >= 1)     score += 8;
  if (resume.projects.length >= 2)     score += 4;
  if (resume.certifications.length >= 1) score += 3;
  // Total: 100

  const nextAction =
    !resume.personal.name         ? "Add your name" :
    resume.experience.length === 0 ? "Add work experience" :
    resume.projects.length === 0   ? "Add projects to reach 90%" :
    resume.summary.length < 100    ? "Complete your summary" :
    "Your resume looks complete!";

  return { score, nextAction };
}
```

### 4.6 Keyboard Navigation & Shortcuts

```typescript
// Global keyboard shortcuts (add to builder/page.tsx via useEffect)
// "?" key → opens shortcut help modal

const SHORTCUTS = {
  "Alt+1": "Go to Personal step",
  "Alt+2": "Go to Summary step",
  "Alt+3": "Go to Experience step",
  "Alt+4": "Go to Education step",
  "Alt+5": "Go to Skills step",
  "Alt+6": "Go to Projects step",
  "Alt+7": "Go to Certifications step",
  "Ctrl+Shift+P": "Open preview panel (mobile)",
  "Ctrl+D":       "Download PDF",
  "Ctrl+Z":       "Undo last change",
  "?":            "Show keyboard shortcuts",
};
```

### 4.7 "Add More" Collapsible Sections

In `ExperienceStep.tsx`, `ProjectsStep.tsx` etc. — don't show all fields at once:

```
┌── Work Experience ──────────────────────────────────────────────┐
│  Job Title *    Company *    Start    End    [x Current]         │
│  [──────────]   [──────────] [▼Mon][▼Y] [▼Mon][▼Y]             │
│                                                                   │
│  Key Achievements (bullets)                                       │
│  • [──────────────────────────────────────────] [✨] [×]         │
│  • [──────────────────────────────────────────] [✨] [×]         │
│  [+ Add bullet]                                                   │
│                                                                   │
│  [▼ Optional fields: Location, Description]                      │  ← collapsed by default
└─────────────────────────────────────────────────────────────────-┘
[+ Add Another Experience]
```

---

## 5. Improve Existing Step Components

### `PersonalStep.tsx`
- **Real-time validation** — email format check, phone number format, LinkedIn URL format
- **Character limits** — show `12/100` counter for name field
- **Auto-format LinkedIn** — if user pastes `linkedin.com/in/foo` or just `foo`, normalize to full URL
- **Auto-format GitHub** — same normalization
- **"Profile Photo" field** — optional, stored as data URL in store (shown in HTML preview only, not in PDF)

### `SummaryStep.tsx`
- **Live word count** — "147 characters (ideal: 150–400)"
- **Buzzword detector** — inline warning if user types "passionate" or "team player"
- **Passive voice detector** — highlight passive voice phrases in red
- **"Generate Summary" button** — one-click template from experience data (see 4.4)
- **Readability score** — live Flesch score badge (Easy / Moderate / Complex)

### `ExperienceStep.tsx`
- **Month/Year pickers** instead of text (see 4.2)
- **Per-bullet impact score** badge (see 3 — BulletScorer)
- **"✨ Enhance" button** per bullet (see 4.3)
- **Date validation** — warn if end date < start date
- **"Duplicate entry"** button — quickly clone a job for similar roles
- **Drag handles** — @dnd-kit already installed, enable reordering between experience entries

### `SkillsStep.tsx`
- **Tag-input with autocomplete** replacing text areas (see 4.1)
- **Skill level selector** — dropdown per skill: Beginner / Intermediate / Expert (optional)
- **"Missing skills" banner** — shows role-specific missing skills from ATS engine
- **Auto-categorize** — if user adds "React" to Languages, suggest moving to Frameworks
- **Skill cloud preview** — shows a visual tag cloud of all skills in the preview

### `ProjectsStep.tsx`
- **GitHub URL auto-fill** — paste GitHub repo URL → fetch `README` first line and repo description via GitHub API (free, no auth, 60 req/hr)
  ```typescript
  const res = await fetch(`https://api.github.com/repos/owner/repo`);
  const data = await res.json();
  // Auto-fill: project name, description, tech stack (from topics)
  ```
- **Tech stack tag input** (same as SkillTagInput component)
- **Live URL validator** — green checkmark when project URL is reachable

### `CertificationsStep.tsx`
- **Popular certs dropdown** — searchable list of top certifications (AWS, Google, Meta, Oracle, etc.) to auto-fill name + issuer
- **Credential URL validator** — validate Credly/Coursera/Google links
- **Expiry warning** — if date is more than 3 years ago, show "Consider renewing" notice

### `EducationStep.tsx`
- **GPA format auto-detect** — if user enters `8.5`, detect as 10-point scale; if `3.8`, detect as 4-point scale
- **Degree dropdown** — searchable: B.Tech, B.E., B.Sc, M.Tech, MBA, MCA, Ph.D, etc.
- **"Current student" toggle** — disables end date, shows "Expected: [Month Year]"

---

## 6. Accessibility & Performance

### Accessibility (WCAG 2.1 AA)
- All form inputs must have `<label>` elements — currently some use `placeholder` only
- Error messages must be associated with inputs via `aria-describedby`
- All icon-only buttons need `aria-label` ("Close modal", "Remove skill", etc.)
- Focus trap in modals — currently missing
- Tab order through form fields must be logical
- Color contrast: all text must be >= 4.5:1 against background

### Performance
- **Lazy load step components** with `React.lazy` + `Suspense`
  ```tsx
  const ExperienceStep = React.lazy(() => import("./steps/ExperienceStep"));
  ```
- **Debounce ATS calculation** — currently runs on every render; must run via `useCallback` + 500ms debounce
- **Memoize step components** — `React.memo` on all step components; they only re-render when their relevant slice of the store changes
- **Virtual scroll in skill autocomplete** — if suggestions list > 50 items, use windowing
- **Bundle analysis** — add `ANALYZE=true next build` to package.json scripts

### Dark Mode
```typescript
// tailwind.config.ts — already has dark: variants, just needs toggle
// store/resumeStore.ts — add: theme: "light" | "dark"
// On mount: read from localStorage, apply to <html className="dark">
```

---

## 7. Implementation File-by-File Checklist

### New Files to Create
- [ ] `frontend/components/LivePreview.tsx`
- [ ] `frontend/components/templates/MinimalTemplate.tsx`
- [ ] `frontend/components/templates/ModernTemplate.tsx`
- [ ] `frontend/components/templates/ClassicTemplate.tsx`
- [ ] `frontend/components/TemplateGate.tsx` (step 0 template picker)
- [ ] `frontend/components/ats/ScoreDonut.tsx`
- [ ] `frontend/components/ats/QuickWins.tsx`
- [ ] `frontend/components/ats/MissingKeywords.tsx`
- [ ] `frontend/components/ats/BulletScoreList.tsx`
- [ ] `frontend/components/ui/SkillTagInput.tsx`
- [ ] `frontend/components/ui/MonthYearPicker.tsx`
- [ ] `frontend/components/ui/BulletEnhancer.tsx`
- [ ] `frontend/lib/ats/engine.ts` (replaces atsRules.ts)
- [ ] `frontend/lib/ats/keywordDB.ts`
- [ ] `frontend/lib/ats/roleDetector.ts`
- [ ] `frontend/lib/ats/bulletScorer.ts`
- [ ] `frontend/lib/ats/readability.ts`
- [ ] `frontend/lib/ats/benchmarks.ts`
- [ ] `frontend/lib/completenessScore.ts`
- [ ] `frontend/data/skillsList.ts` (2000+ skills)
- [ ] `frontend/data/certsList.ts` (popular certs)
- [ ] `frontend/data/degreesList.ts`

### Files to Modify
- [ ] `frontend/app/builder/page.tsx` — side-by-side layout, template gate
- [ ] `frontend/components/ATSScorecard.tsx` — full GUVI-style rebuild
- [ ] `frontend/components/ResumePreview.tsx` — replace with LivePreview
- [ ] `frontend/components/steps/ExperienceStep.tsx` — MonthYearPicker, BulletScorer
- [ ] `frontend/components/steps/SkillsStep.tsx` — SkillTagInput
- [ ] `frontend/components/steps/SummaryStep.tsx` — live word count, buzzword detector
- [ ] `frontend/components/steps/ProjectsStep.tsx` — GitHub auto-fill
- [ ] `frontend/components/steps/CertificationsStep.tsx` — certs dropdown
- [ ] `frontend/components/steps/EducationStep.tsx` — GPA auto-detect, degree dropdown
- [ ] `frontend/components/steps/PersonalStep.tsx` — URL normalization, real-time validation
- [ ] `frontend/store/resumeStore.ts` — add targetRole, theme, templateSelected
- [ ] `frontend/types/resume.ts` — add BulletScore, TargetRole types

### Build Order (Sequential)
1. Create all `lib/ats/` files — no UI dependencies
2. Create `data/skillsList.ts`, `data/certsList.ts` — static data
3. Create `components/ui/SkillTagInput.tsx`, `MonthYearPicker.tsx` — reusable atoms
4. Build `MinimalTemplate.tsx`, `ModernTemplate.tsx`, `ClassicTemplate.tsx`
5. Build `LivePreview.tsx` using the template components
6. Build `TemplateGate.tsx`
7. Rebuild `ATSScorecard.tsx` using new ATS engine components
8. Update all step components with new UI atoms
9. Rebuild `builder/page.tsx` for the side-by-side layout
10. Test on mobile — switch to tab layout, verify FAB preview button
