# ResumeBuilder — Competitive Feature Roadmap
> What separates a good resume builder from the best ones in the market.  
> Benchmarked against: Novoresume, Enhancv, Zety, Kickresume, Resume.io, FlowCV, LinkedIn Builder.  
> This file: new ideas only — nothing already planned in PHASE1/2/3 files.

---

## What the Top Apps Have That We Don't (Yet)

| Feature | Novoresume | Enhancv | Zety | Kickresume | Us |
|---|---|---|---|---|---|
| Cover Letter Builder | ✓ | ✓ | ✓ | ✓ | ✗ |
| JD Tailoring / Gap Analysis | ✓ | ✓ | ✓ | ✓ | ✗ |
| Multiple Resume Versions | ✓ | ✓ | ✓ | ✓ | ✗ |
| AI Bullet Writer | paid | paid | paid | paid | ✗ |
| Shareable Resume Link | ✓ | ✓ | paid | ✓ | ✗ |
| LinkedIn Import | paid | ✗ | ✗ | ✓ | ✗ |
| DOCX Export | ✓ | ✗ | paid | ✓ | ✗ |
| Photo / Avatar Support | ✓ | ✓ | ✓ | ✓ | ✗ |
| 2-Column Layout | ✓ | ✓ | ✓ | ✓ | ✗ |
| Custom Sections | ✓ | ✓ | ✓ | ✓ | ✗ |
| Undo / Redo | ✗ | ✗ | ✗ | ✗ | ✗ → **we can win** |
| Mobile Builder | partial | ✗ | partial | ✗ | ✗ → **we can win** |
| Interview Prep | ✗ | ✓ | ✗ | ✗ | ✗ → **we can win** |
| Recruiter Link Analytics | ✗ | ✗ | ✗ | ✗ | ✗ → **we can win** |
| Grammar / Buzzword Check | ✓ | ✓ | ✓ | ✓ | ✗ |
| Skills Gap vs Target Role | ✗ | ✓ | ✗ | ✗ | ✗ → **we can win** |

---

## Features by Priority

---

### TIER 1 — Immediate Competitive Parity
> Must-haves. Every serious competitor has these. Without them, users leave.

---

#### 1.1 — Cover Letter Builder

**Why**: 90% of job applications ask for one. Users who build a resume here should build the cover letter here too — same session, no context switch.

**How it works**:
- Add "Cover Letter" tab alongside the resume builder
- Pre-filled: candidate name, job title (user enters target role), company name
- 3 paragraphs: Hook (why this role), Body (2-3 strongest matches from their resume experience), Close (CTA)
- Uses the same template font/color scheme as the resume for visual consistency
- Separate PDF export: `John_Doe_CoverLetter_Google.pdf`

**Data reuse from resume store**:
```
name, email, phone → auto-filled in header
experience[0].title → "current/most recent role"  
skills.languages/frameworks → suggested in body
```

**Implementation**:
- New Zustand slice: `coverLetterStore`
- New page: `/builder/cover-letter`
- CoverLetterPreview.tsx — mirrors ResumePreview layout
- Backend: new `/export/cover-letter` PDF endpoint

**Effort**: Medium (1-2 weeks). No new infrastructure needed.

---

#### 1.2 — Multiple Resume Versions

**Why**: A software engineer applying to "ML Engineer", "Backend Engineer", and "Full Stack" roles needs three different resumes with different skill emphasis, bullet reordering, and summaries. Every competitor supports this.

**How it works**:
- User creates a "base" resume, then clones it → "ML Engineer Version", "Backend Version"
- Each version is a full independent copy in the store / cloud
- Resume switcher in the header: `[My Resumes ▼]` dropdown
- Visual thumbnail card on a `/dashboard` page

**Implementation**:
- `resumeStore`: add `resumeId` (UUID) to state
- LocalStorage key: `resume_${id}` instead of single `resume`
- Dashboard page (`/dashboard`) — grid of resume cards with thumbnail, last-edited date, clone/delete buttons
- Backend (Phase 2): PostgreSQL `resumes` table with `user_id`, `resume_json`, `label`, `updated_at`

**Effort**: Medium. The state shape is already clean.

---

#### 1.3 — Job Description (JD) Tailoring — Gap Analysis

**Why**: Users don't just want a generic resume — they want one that passes the ATS for a specific job. This is the single highest-value feature in the market. Zety, Kickresume, Novoresume all charge for it.

**How it works**:
- Button in the builder: `[Tailor for a Job ↗]` → opens a side drawer
- User pastes the JD text (or a LinkedIn/Indeed URL in the future)
- Parser extracts:
  - Required skills (keywords)
  - Preferred skills
  - Job title / seniority signals
  - Key phrases from responsibilities
- Cross-references with user's resume → shows:
  - ✅ Present in your resume
  - ⚠️ Mentioned in JD but weak/missing
  - ❌ Critical keyword absent
- Generates a **Match Score** (0–100%) separate from ATS score
- "Quick Wins" panel: "Add 'Agile' to your skills section — it appears 4× in the JD"

**Backend**:
```python
# jd_service.py
import re
from collections import Counter

def extract_keywords(jd_text: str) -> dict:
    # TF-IDF or simple frequency count against skill dictionary
    # Returns { "required": [...], "preferred": [...], "phrases": [...] }
```

**Frontend**: `JDAnalysisPanel.tsx` — collapsible right drawer, color-coded keyword tags, match percentage donut

**Effort**: Medium-High. The keyword DB (TECH_SKILLS) is already in parse_service.py.

---

#### 1.4 — DOCX Export

**Why**: Many HR portals (especially Indian companies — Infosys, TCS, Wipro portals) only accept `.docx`. Novoresume charges for this. We offer it free → immediate differentiator.

**How it works**:
- `python-docx` library generates a styled .docx from the resume data
- Mirrors the selected template's visual layout as closely as possible
- Download button in the preview panel: `[↓ PDF]  [↓ DOCX]  [↓ TXT]`

**Backend**:
```python
# export_service.py
from docx import Document
from docx.shared import Pt, RGBColor, Inches

def build_docx(resume_data: dict, template: str) -> bytes:
    doc = Document()
    # Set margins, add sections, apply styles
    ...
    return doc_bytes
```

**Frontend**: Add second download button — `ExportMenu.tsx` with dropdown for format choice

**Effort**: Low-Medium. `python-docx` is well-documented.

---

#### 1.5 — Custom Sections

**Why**: A researcher needs a "Publications" section. A designer needs a "Portfolio" section. A lawyer needs "Bar Admissions". Every major builder supports this. Users who can't add custom sections will leave.

**How it works**:
- "Add Custom Section" button at the bottom of the section order panel
- User types section name → gets a free-form text editor (list of bullet entries)
- Each custom entry: `title`, `subtitle`, `date`, `bullets[]`
- Custom sections appear in section order panel (can be reordered, styled)
- Rendered in preview like a generic "Other" section

**Implementation**:
```typescript
// types/resume.ts
export interface CustomSection {
  id: string;
  label: string;          // "Publications", "Volunteer Work", etc.
  entries: CustomEntry[];
}
export interface CustomEntry {
  id: string;
  title: string;
  subtitle: string;
  date: string;
  bullets: string[];
}
// ResumeData
customSections: CustomSection[];
```

**Effort**: Medium. Requires new store slice, new step component, new renderer in ResumePreview.

---

#### 1.6 — Photo / Avatar Support

**Why**: European, Middle Eastern, Asian job markets often expect a photo. Enhancv, Novoresume, and Zety all support it. Our templates currently have no photo slot.

**How it works**:
- Upload button in PersonalStep.tsx → crop modal (react-image-crop)
- Photo stored as base64 in resume state
- Templates with photo: show avatar in top-right corner of header (or left sidebar for 2-column templates)
- Toggle: "Include photo in PDF" (for US/UK markets where photo is discouraged)

**Implementation**:
```typescript
// resumeStore: personal.photo: string (base64 | "")
// ResumePreview: if photo && template.supportsPhoto → render <img>
```

**Effort**: Low-Medium. react-image-crop is well-maintained.

---

### TIER 2 — Strong Differentiators
> Features competitors either charge for or don't have at all. These create switching cost.

---

#### 2.1 — AI Bullet Point Writer / Enhancer

**Why**: Users know what they did but can't articulate it well. "Maintained website" → "Led performance optimization of e-commerce frontend, reducing LCP by 40% and boosting conversion rate 12%." Every top app charges $10–20/mo for this. We can offer it free with Gemini API.

**How it works**:
- Each bullet in ExperienceStep / ProjectsStep gets an "✨ Enhance" button
- User clicks → sends the weak bullet + context (job title, company, tech stack) to Gemini
- Returns 3 improved alternatives with impact metrics, action verbs, and quantification prompts
- User picks or discards

**Prompt template**:
```
You are a professional resume writer. Improve this bullet point for a [job_title] role.
Bullet: "[original_bullet]"
Context: role at [company], tech used: [tech_stack]
Rules: start with a strong action verb, quantify results, keep under 2 lines.
Return exactly 3 alternatives. No explanations.
```

**Backend**:
```python
# ai_service.py
import google.generativeai as genai  # free tier: 60 req/min

async def enhance_bullet(bullet: str, context: dict) -> list[str]:
    ...
```

**Rate limiting**: Upstash Redis, 10 enhancements per session (free tier)

**Effort**: Medium. Gemini API is free with a Google account.

---

#### 2.2 — Undo / Redo (Ctrl+Z / Ctrl+Y)

**Why**: No major resume builder has this. It is genuinely the most requested feature on every resume builder feedback board. First one to do it well wins that user segment.

**How it works**:
- Zustand `temporal` middleware (zundo library — 2KB, zero deps)
- Tracks the last 50 state snapshots
- Keyboard shortcut: `Ctrl+Z` (undo), `Ctrl+Y` / `Ctrl+Shift+Z` (redo)
- Undo/Redo buttons in toolbar

**Implementation**:
```typescript
// resumeStore.ts
import { temporal } from 'zundo';

export const useResumeStore = create<ResumeState>()(
  temporal(
    (set) => ({ ... }),
    { limit: 50 }
  )
);

// Use the temporal store for undo/redo
export const useTemporalStore = <T>(
  selector: (state: TemporalState<ResumeState>) => T
) => useStore(useResumeStore.temporal, selector);
```

**Effort**: Low. `zundo` is a drop-in Zustand middleware.

---

#### 2.3 — Shareable Resume Link + View Analytics

**Why**: "Can you send me your resume?" → "Here's a link: resumeforge.app/r/abc123". Much better than emailing a PDF. Enhancv does this. Analytics on top is something NOBODY offers free.

**How it works**:
- "Share" button in preview header → generates a unique slug (nanoid)
- Backend stores resume JSON at `/share/{slug}` — public read, no auth required
- Public view URL: `/r/{slug}` — shows the resume in read-only preview mode
- **Analytics** (our differentiator):
  - View count (times opened)
  - Approximate location (country from IP, via ipapi.co free tier)
  - Device type (mobile vs desktop)
  - Last viewed timestamp
- Dashboard shows analytics card: "Your resume was viewed 14 times, last from India, 2 hours ago"

**Why analytics matters**: Job seekers send resumes to recruiters and don't know if they've been opened. This solves a real anxiety.

**Backend**:
```python
# share_service.py
# POST /share → generate slug, store resume + created_at
# GET  /share/{slug} → return resume JSON
# POST /share/{slug}/view → log view event (IP, UA, timestamp)
# GET  /share/{slug}/analytics → return view stats (protected, user-auth required)
```

**Effort**: Medium-High (needs Phase 2 auth + Supabase).

---

#### 2.4 — Real-Time Grammar + Buzzword Detector

**Why**: "Responsible for managing the synergistic cross-functional team to leverage cutting-edge paradigms" — this is on a real resume. Every word of jargon reduces ATS and recruiter score. A real-time detector catches it inline.

**Two sub-features**:

**A) Buzzword / Weak-verb detector**:
```typescript
const WEAK_VERBS = new Set([
  'responsible for', 'assisted with', 'helped', 'worked on',
  'involved in', 'contributed to', 'participated in',
]);
const BUZZWORDS = new Set([
  'synergy', 'paradigm', 'leverage', 'dynamic', 'innovative',
  'proactive', 'passionate', 'hardworking', 'team player', 'go-getter',
]);
// Highlight in yellow, suggest replacement
```

**B) Quantification nudge**:
- If a bullet has no number (%, $, x, users, teams, etc.) → show a subtle nudge icon: "💡 Add a metric — numbers increase recruiter response 40%"
- Not an error, just a soft prompt

**Implementation**: Inline text analysis in ExperienceStep and ProjectsStep bullet fields. Pure frontend, zero API calls.

**Effort**: Low. Pure frontend, regex-based.

---

#### 2.5 — Two-Column Layout Support

**Why**: 2-column resumes fit more information on one page. They look modern and are preferred in tech, design, and Europe. Currently all templates are single-column.

**Layout options**:
- Column A (left, ~35%): Contact, Skills, Certifications, Education
- Column B (right, ~65%): Summary, Experience, Projects, Achievements
- User-configurable which sections go in which column (drag-drop in a column picker)

**Templates to add**:
- "Sidebar Dark" — dark left sidebar, white right panel
- "Two-Column Classic" — thin separator line, both columns white
- "Modern Split" — gradient sidebar with photo support

**Implementation**:
- `templateConfig.ts`: add `layout: "single" | "two-column"` to template spec
- `ResumePreview.tsx`: render with CSS flexbox columns when layout = "two-column"
- `SectionOrderPanel.tsx`: add column assignment UI when two-column template selected

**Effort**: Medium-High. Requires template system refactor.

---

#### 2.6 — LinkedIn Profile Import (OAuth)

**Why**: Kickresume offers this. LinkedIn has an official API (Partner Program) but it's restricted. The practical free alternative: user downloads their LinkedIn profile as PDF → we already parse PDFs. Add a UI hint for this flow.

**Short-term (now)**:
- Add UI hint: "Have a LinkedIn profile? Download it as PDF from LinkedIn and import it here →"
- The existing PDF parser already handles most LinkedIn PDF exports

**Long-term (when API access available)**:
- LinkedIn OAuth → request `r_liteprofile` + `r_emailaddress` + `r_fullprofile`
- Map LinkedIn API response → resume data format
- Pre-fill all sections from LinkedIn JSON

**Effort**: Short-term = 0 (just a tooltip). Long-term = High (needs LinkedIn partner approval).

---

### TIER 3 — Power User Features
> Features that create loyal power users and word-of-mouth. Advanced, unique, defensible.

---

#### 3.1 — Skills Gap Analyzer (vs Target Role)

**Why**: "I want to become a DevOps Engineer. What skills am I missing?" Nobody does this well. Enhancv hints at it but doesn't go deep.

**How it works**:
- User selects or types a target role: "ML Engineer at a FAANG"
- System has a role → required skills map:
```typescript
const ROLE_SKILL_MAP: Record<string, string[]> = {
  "ml engineer":     ["Python", "TensorFlow", "PyTorch", "scikit-learn", "SQL", "Docker", "MLflow"],
  "backend engineer": ["Java", "Spring Boot", "PostgreSQL", "REST API", "Docker", "Redis", "Kafka"],
  "frontend engineer": ["React", "TypeScript", "Next.js", "CSS", "GraphQL", "Jest"],
  "devops engineer":  ["Docker", "Kubernetes", "Terraform", "Jenkins", "AWS", "Linux", "CI/CD"],
  ...
}
```
- Compare against resume's skills → show:
  - ✅ You have (8/15 required skills)
  - ❌ Missing: MLflow, Spark, Airflow
  - 📚 Learning resources for missing skills (free links to official docs, freeCodeCamp, etc.)
- "Readiness Score": 53% — "Your resume shows 8 months of target-role preparation needed"

**Effort**: Medium. Needs a good role-skill database (can be manually curated to start).

---

#### 3.2 — Interview Question Generator

**Why**: Nobody does this in a resume builder. Based on the resume, predict what an interviewer will ask. This is a high-value add-on that creates daily active usage beyond "just building a resume."

**How it works**:
- Button: "Prepare for Interview" (visible after resume is complete)
- Scans experience bullets + skills → generates likely questions per section:
  - Behavioral: "You mentioned leading a team of 5. Describe a conflict you resolved."
  - Technical: "Your resume shows React + GraphQL. Explain how you'd design a component that fetches paginated data."
  - Situation-based: "You worked at [Company] during [dates]. What was your biggest challenge?"
- User can mark questions as "Practiced" or "Need work"
- STAR method framework shown inline for behavioral questions

**Implementation**:
- Free with Gemini API: `generateInterviewQuestions(resumeData)` → list of Q&A pairs
- `/interview-prep` page with flashcard UI
- LocalStorage persists "practiced" state

**Effort**: Medium. High product impact per hour invested.

---

#### 3.3 — ATS Simulation (Parse Your Own Resume)

**Why**: Users ask: "Will the ATS actually read my resume correctly?" Show them.

**How it works**:
- Button in the preview: "Simulate ATS Parse"
- Runs the user's current resume PDF through our own `parse_service.py`
- Shows a side-by-side diff:
  - Left: what the user intended
  - Right: what the ATS extracted
- Highlights fields that were misread, truncated, or missed
- "Your job title 'Sr. Software Eng.' may be read as 'Sr Eng' — consider spelling it out"

**Why unique**: No competitor does this. It closes the loop between resume creation and ATS parsing, and it markets our parser quality.

**Effort**: Low. We already have the parser. Just need to wire up the UI diff view.

---

#### 3.4 — Plain Text / ATS-Safe Export

**Why**: Many ATS systems (Taleo, Workday, Greenhouse) accept copy-pasted text or `.txt` files. Users need a clean plain-text version for these portals.

**How it works**:
- Export option: `[↓ TXT]` in the export menu
- Generates structured plain text:
```
JOHN DOE
john@email.com | +91 9876543210 | linkedin.com/in/john

EXPERIENCE
Software Engineer — Google (Jan 2022 – Present)
• Built REST APIs serving 2M+ requests/day
• Reduced query latency 40% via Redis caching
```
- Copyable text box in UI (no file download needed for quick paste)

**Effort**: Very Low. Frontend-only. Pure string formatting.

---

#### 3.5 — Anonymous / Blind Resume Mode

**Why**: Blind hiring is growing. Some companies strip names/photos to reduce bias. Users applying to such companies need a quick toggle to create an anonymous version.

**How it works**:
- Toggle in the export panel: "Anonymous Mode"
- When ON: name → "Candidate A", email → redacted, phone → redacted, photo hidden
- All other content unchanged
- PDF exports with "Candidate_Resume.pdf" filename
- Instant toggle — no separate save needed

**Implementation**: `resumeStore.anonymousMode: boolean` → `ResumePreview` reads flag and renders placeholders

**Effort**: Very Low. Pure UI toggle + conditional render.

---

#### 3.6 — Resume Health Score + Actionable Checklist

**Why**: The current ATS score is a number. A checklist with specific fixes is 10× more actionable and keeps users engaged.

**Items in the checklist**:
```
✅ Contact info complete (name, email, phone)
✅ Summary is present (2-3 sentences)
⚠️ Work experience has 4 bullets — aim for 5+ per role
❌ No quantified achievements in experience (add numbers: %, $, users, etc.)
✅ Skills section has 10+ skills
⚠️ Education graduation year not specified
❌ No LinkedIn URL in contact section
✅ Resume fits on 1 page
⚠️ Summary contains weak phrase "responsible for" — use action verbs
❌ 2 bullets are under 60 chars — merge or expand
```

- Color-coded: green / yellow / red
- Clicking a checklist item → jumps to that section in the form
- Score updates live as items are fixed

**Implementation**: `resumeHealthChecks.ts` — pure function `checkResumeHealth(resume: ResumeData) → HealthItem[]`. No API calls.

**Effort**: Low-Medium. All checks are client-side rule evaluations.

---

#### 3.7 — Template Accent Color + Spacing Presets

**Why**: We have per-section heading colors. But users want to change the ENTIRE template accent color in one click, and control margin/line-spacing for one-page fitting.

**What to add to the global style controls**:
- **Accent color preset swatches** — 12 preset palettes (Midnight, Ocean, Forest, Crimson, etc.) + custom hex
- **Page density**: Compact / Standard / Spacious (controls `entryGap`, `sectionGap`, `lineHeight` globally)
- **Margin control**: Narrow / Standard / Wide (affects PDF page margins)
- **Font pairing**: Heading + Body separate font choices (e.g., "Serif heading + Sans body")

**Why it matters**: Many users can't fit their resume on one page. "Compact" mode shrinks gaps without changing font size. This is more surgical than the existing scale options.

**Effort**: Low. Most of the style system is already in place.

---

#### 3.8 — Mobile-Optimized Builder

**Why**: FlowCV and most competitors fail on mobile. Students in India often only have a smartphone. First resume builder with a genuinely good mobile UX wins that demographic.

**What "mobile-optimized" means**:
- On screens < 768px: hide the live preview, full-width form
- Sticky bottom bar: `[Preview ▲]` → full-screen preview modal on tap
- Large tap targets (min 44px) for all inputs
- Section nav: horizontal scroll pill tabs, not sidebar
- Keyboard-aware: form fields don't get covered by virtual keyboard
- Export: "Send to email" button (users often can't download to phone easily)

**Implementation**:
- CSS breakpoints: `md:` prefix for existing two-panel layout
- MobilePreviewModal.tsx — full-screen modal for preview on small screens
- `useIsMobile()` hook

**Effort**: Medium. The current layout is desktop-only by design, needs responsive overhaul.

---

### TIER 4 — Future / Ecosystem Plays
> These require more infrastructure but create a moat.

---

#### 4.1 — Resume Portfolio Page (`/portfolio/{username}`)

A public page showcasing:
- Resume in browser (not PDF download)
- Links to GitHub, Portfolio, LinkedIn extracted from resume
- Projects section displayed as cards with tech stack badges
- Custom domain support (optional, premium)

This turns the resume builder into a personal branding platform — much harder to leave.

#### 4.2 — Career Center / Team Mode

For universities and bootcamps:
- Admin creates a "team" (batch of students)
- Each student gets their own account under the team
- Admin sees all resumes → can comment inline
- Batch PDF export ("Download all resumes as ZIP")
- Template enforcement (all students use the university-branded template)

#### 4.3 — Resume Version A/B Testing

- Create two versions of the same resume (different summary, different skill emphasis)
- Share both as links
- See which gets more views / clicks
- Used by serious job seekers who send 50+ applications

#### 4.4 — Chrome Extension — One-Click Apply

- Extension watches for job application forms on LinkedIn, Indeed, Naukri
- Detects form fields (name, email, experience, skills)
- Auto-fills from the user's active resume version
- Shows resume score for that specific job inline in the browser

---

## Priority Order for Implementation

| # | Feature | Impact | Effort | Do When |
|---|---|---|---|---|
| 1 | DOCX Export | High | Low | Now |
| 2 | Undo / Redo (zundo) | High | Low | Now |
| 3 | Plain Text / ATS-Safe Export | High | Very Low | Now |
| 4 | Anonymous Mode | Medium | Very Low | Now |
| 5 | Resume Health Checklist | High | Low | Now |
| 6 | Buzzword / Weak-Verb Detector | High | Low | Now |
| 7 | Custom Sections | High | Medium | Soon |
| 8 | Cover Letter Builder | Very High | Medium | Soon |
| 9 | JD Tailoring / Gap Analysis | Very High | Medium | Soon |
| 10 | Multiple Resume Versions | Very High | Medium | Soon |
| 11 | Photo / Avatar Support | Medium | Medium | Soon |
| 12 | AI Bullet Enhancer (Gemini) | Very High | Medium | Soon |
| 13 | ATS Simulation (parse own PDF) | High | Low | Soon |
| 14 | Skills Gap Analyzer | High | Medium | After auth |
| 15 | Shareable Link + Analytics | Very High | High | After auth |
| 16 | Two-Column Layout | High | High | After auth |
| 17 | Interview Question Generator | High | Medium | After auth |
| 18 | Global Accent Color + Spacing | Medium | Low | After auth |
| 19 | Mobile Builder | High | High | After auth |
| 20 | LinkedIn Import | High | Very High | Long term |

---

## What Makes This Unique vs Competitors

| Our Advantage | Why It Matters |
|---|---|
| **Free AI parser (PDF/DOCX → form auto-fill)** | Competitors charge for import. We're free. |
| **Collect-first parser — zero data loss** | Most parsers silently drop plain-text lines. Ours doesn't. |
| **Per-section font + color + scale** | No competitor has section-level granular styling. |
| **Undo/Redo** | No competitor has this. First to ship wins. |
| **ATS Simulation** | Show users exactly what the ATS reads. Nobody does this. |
| **Resume Health Checklist** | Specific, clickable, jumps to the problem. Not just a number. |
| **Recruiter Analytics on shared link** | No free competitor tracks this. Massive user value. |
| **100% Free** | Most feature-rich free resume builder in the market. |

---

## Stack Notes for New Features

| Feature | Library / Service | Cost |
|---|---|---|
| Undo/Redo | `zundo` (Zustand temporal middleware) | Free |
| Photo crop | `react-image-crop` | Free |
| DOCX export | `python-docx` | Free |
| AI bullet writer | Google Gemini API (`google-generativeai`) | Free (60 req/min) |
| Grammar check | `compromise` NLP (browser, no API) | Free |
| Shareable link | Supabase + nanoid | Free tier |
| Analytics | Supabase Postgres + ipapi.co | Free tier |
| LinkedIn import | LinkedIn API (Partner Program) | Free (application required) |
| Mobile | Tailwind responsive classes + custom hooks | Free |
