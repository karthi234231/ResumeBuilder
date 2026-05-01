# PROJECT_INTELLIGENCE.md

> Machine-readable project intelligence for **ResumeForge** (ResumeBuilder).  
> Generated: 2026-05-01. Enables full project comprehension without reading source code.

---

## 1. Project Overview

### Purpose and Problem Solved
ResumeForge is a zero-account, local-first resume builder that lets users:
- Build professional resumes through a 9-step guided form
- Export to PDF (compiled from LaTeX) or DOCX
- Parse and import existing resumes (PDF/DOCX)
- Score ATS (Applicant Tracking System) compatibility (20+ rules)
- Match resumes against job descriptions (TF-IDF cosine similarity)
- Enhance bullet points via Gemini AI or local fallback
- Share resumes via URL slugs (no server persistence required)

### Target Users
- Job seekers at any career level (entry through executive)
- Anyone wanting a professional, ATS-optimized resume
- Users who prefer not to create accounts or store data in the cloud

### Tech Stack and Frameworks

| Layer | Technology | Version | Purpose |
|-------|-----------|---------|---------|
| Frontend | Next.js | 14.2.3 | React app (static export to `out/`) |
| | React | 18.3.1 | UI library |
| | TypeScript | 5.4.5 | Type safety |
| | Tailwind CSS | 3.4.3 | Utility-first styling |
| | Zustand | 4.5.2 | State management + localStorage |
| | Framer Motion | 11.2.9 | Animations and transitions |
| | dnd-kit | 6.1.0 | Drag-and-drop (bullet reorder) |
| Backend | FastAPI | 0.111.0 | REST API (async Python) |
| | PyMuPDF (fitz) | 1.24.3 | PDF text extraction + layout analysis |
| | python-docx | 1.1.2 | DOCX parsing and generation |
| | Jinja2 | 3.1.4 | LaTeX template rendering |
| | scikit-learn | 1.4.2 | TF-IDF vectorization for JD matching |
| | Pydantic | 2.7.1 | API request/response validation |
| | google-genai | >=1.5.0 | Gemini Vision (optional fallback parser) |

### Runtime Environment
- **Frontend**: Node 20, static export, deployed to Netlify CDN (`resumeforge-kj.netlify.app`)
- **Backend**: Python 3.11+, Uvicorn ASGI server, requires `pdflatex` or `tectonic` for PDF compilation
- **Local dev**: Frontend on `localhost:3000`, Backend on `localhost:8000`

---

## 2. Architecture & Directory Map

```
ResumeBuilder/
├── frontend/                          # Next.js static-export app
│   ├── app/                           # Next.js App Router pages
│   │   ├── page.tsx                   # Landing page (hero + CTAs)
│   │   ├── builder/page.tsx           # Main resume builder (9-step form)
│   │   ├── cover-letter/page.tsx      # Cover letter (WIP placeholder)
│   │   ├── dashboard/page.tsx         # Dashboard (WIP placeholder)
│   │   ├── interview-prep/page.tsx    # Interview prep (WIP placeholder)
│   │   ├── r/[slug]/page.tsx          # Shareable resume read-only viewer
│   │   ├── layout.tsx                 # Root layout (theme hydration script)
│   │   └── globals.css                # Global Tailwind directives + custom CSS
│   ├── components/
│   │   ├── steps/                     # 9 form step components
│   │   │   ├── PersonalStep.tsx       # Contact info inputs
│   │   │   ├── SummaryStep.tsx        # Rich-text summary editor
│   │   │   ├── ExperienceStep.tsx     # Work history (bullets, dates, DnD)
│   │   │   ├── EducationStep.tsx      # Degree/school entries
│   │   │   ├── SkillsStep.tsx         # 5-category skill tag inputs
│   │   │   ├── ProjectsStep.tsx       # Project entries with bullets
│   │   │   ├── CertificationsStep.tsx # Certification entries
│   │   │   ├── AchievementsStep.tsx   # Award/achievement entries
│   │   │   └── CustomSectionsStep.tsx # User-defined freeform sections
│   │   ├── ATSScorecard.tsx           # ATS rule runner + score donut
│   │   ├── JDAnalysisPanel.tsx        # JD paste + match score + missing keywords
│   │   ├── ResumeHealthPanel.tsx      # Section completeness quality metrics
│   │   ├── SkillsGapAnalyzer.tsx      # Role-specific skill gap bars
│   │   ├── LivePreview.tsx            # Real-time resume preview wrapper
│   │   ├── ResumePreview.tsx          # Formatted resume HTML display (~500 lines)
│   │   ├── TemplatePicker.tsx         # 12-template grid selector
│   │   ├── ShareableResumePanel.tsx   # UUID slug generator + link display
│   │   ├── PlainTextExportPanel.tsx   # Plain text download
│   │   ├── FormatToolbar.tsx          # Bold/italic formatting controls
│   │   ├── PhotoUpload.tsx            # Profile photo upload (base64)
│   │   ├── InlineEditableField.tsx    # Single-line auto-save input
│   │   ├── RichEditableField.tsx      # HTML editor for summary
│   │   ├── ThemeToggle.tsx            # Dark/light theme button
│   │   ├── BuilderSidebar.tsx         # Step navigation sidebar
│   │   ├── StatusBar.tsx              # Progress + action feedback bar
│   │   └── ui/SkillTagInput.tsx       # Skill input with 300+ autocomplete
│   ├── store/
│   │   └── resumeStore.ts             # Zustand store (~600 lines); single source of truth
│   ├── lib/
│   │   ├── ats/
│   │   │   ├── bulletScorer.ts        # Bullet quality 0–10 scoring
│   │   │   ├── keywordDB.ts           # 11 role keyword tiers (critical/important/bonus)
│   │   │   ├── benchmarks.ts          # Percentile benchmarks by role
│   │   │   ├── readability.ts         # Flesch-Kincaid readability
│   │   │   ├── passiveVoice.ts        # Passive/weak voice detection
│   │   │   └── platformSimulator.ts   # Taleo/Workday/Greenhouse ATS simulation
│   │   ├── atsRules.ts                # 20+ weighted ATS compliance rules
│   │   ├── bulletEnhancer.ts          # Local bullet enhancement (fallback)
│   │   ├── jdAnalysis.ts              # Frontend JD matching helpers
│   │   └── resumeHealth.ts            # Section completeness scoring
│   ├── data/
│   │   └── skillsList.ts              # 300+ canonical skill names for autocomplete
│   ├── types/
│   │   └── resume.ts                  # TypeScript interfaces + template definitions
│   ├── package.json                   # npm dependencies
│   ├── next.config.mjs                # Static export mode config
│   ├── tailwind.config.ts             # Tailwind theme customization
│   ├── tsconfig.json                  # TypeScript config (strict)
│   ├── .env.local.example             # Frontend env var template
│   └── netlify.toml                   # Netlify build + SPA redirect rules
│
├── backend/
│   ├── main.py                        # FastAPI app entry, CORS configuration
│   ├── models/
│   │   └── resume.py                  # Pydantic models (Personal, Experience, etc.)
│   ├── routes/
│   │   ├── generate.py                # POST /api/generate-pdf, /api/preview-latex
│   │   ├── parse.py                   # POST /api/parse-resume
│   │   ├── export.py                  # POST /api/export/docx
│   │   ├── enhance.py                 # POST /api/enhance-bullet(s) + /alternatives
│   │   └── match.py                   # POST /api/match-jd, /api/match-jd/quick
│   ├── services/
│   │   ├── parse_service.py           # Resume parser logic (~800 lines)
│   │   ├── latex_service.py           # LaTeX compilation (local + API fallback)
│   │   └── template_service.py        # Jinja2 template rendering + escaping
│   ├── templates/                     # 12 LaTeX .tex.jinja2 templates
│   │   ├── minimal.tex.jinja2
│   │   ├── modern.tex.jinja2
│   │   ├── classic.tex.jinja2
│   │   ├── bold.tex.jinja2
│   │   ├── academic.tex.jinja2
│   │   ├── compact.tex.jinja2
│   │   ├── elegant.tex.jinja2
│   │   ├── executive.tex.jinja2
│   │   ├── sharp.tex.jinja2
│   │   ├── stellar.tex.jinja2
│   │   ├── swiss.tex.jinja2
│   │   └── tech.tex.jinja2
│   ├── skill_aliases.yaml             # Lowercase variants → canonical skill names (~280 entries)
│   ├── skills_taxonomy.yaml           # Skill category buckets
│   ├── requirements.txt               # Python dependencies
│   ├── .env.example                   # Backend env var template
│   └── .env                           # Actual secrets (gitignored)
│
├── docs/                              # Research and planning documents
│   ├── ATS_RESEARCH.md
│   ├── COMPETITIVE_FEATURES.md
│   ├── FEATURES.md
│   ├── IMPLEMENTATION_REVIEW.md
│   ├── PARSER_RESEARCH.md
│   ├── PHASE1_FRONTEND_FEATURES.md
│   ├── PHASE2_BACKEND_FEATURES.md
│   └── UI_DESIGN_PLAN.md
│
├── README.md
├── PROJECT_INTELLIGENCE.md            # This file
└── .gitignore
```

### Folder Interactions
- `frontend/store/resumeStore.ts` is read by every component; no prop-drilling
- `frontend/components/steps/*.tsx` write to the store on every input event
- `frontend/components/ResumePreview.tsx` reads store and renders the resume HTML
- `frontend/lib/ats/*.ts` and `lib/atsRules.ts` run purely on client; no backend call
- Backend routes consume `backend/models/resume.py` Pydantic models for validation
- Backend services (`parse_service.py`, `template_service.py`, `latex_service.py`) are called by routes
- `skill_aliases.yaml` is loaded at backend startup and used during parse normalization

---

## 3. UI Structure

### 3.1 Landing Page (`app/page.tsx`)
- **Visible to user**: Hero section with headline, subheading, "Build My Resume" CTA, feature highlights (LaTeX PDF, ATS, AI bullets), possibly template previews
- **Layout**: Full-width hero, centered text, CTA button, below-fold feature cards
- **State**: None (static page); clicking CTA navigates to `/builder`
- **Interactions**: Single CTA click → `router.push('/builder')`

### 3.2 Builder Page (`app/builder/page.tsx`)
- **Visible to user**: Split-pane layout: left = form steps + sidebar, right = live resume preview
- **Layout**:
  - Left pane: `BuilderSidebar` (step list) + active step form component
  - Right pane: `LivePreview` / `ResumePreview` + `TemplatePicker` above it
  - Overlaid panels: `ATSScorecard`, `JDAnalysisPanel`, `ResumeHealthPanel`, `SkillsGapAnalyzer`
  - Bottom: `StatusBar` showing progress and action feedback
- **State**: All driven by `resumeStore.ts` (Zustand)
- **Inputs**: Step form fields, template picker selection, tab selections for panels
- **Interactions**:
  - "Next"/"Back" buttons cycle steps
  - "Download PDF" → POST to `/api/generate-pdf` → triggers browser download
  - "Parse Resume" → file input → POST to `/api/parse-resume` → populates store
  - "Enhance Bullet" → POST to `/api/enhance-bullet` → updates bullet text
  - "Check JD Match" → POST to `/api/match-jd` → shows score + keywords
  - "Share" → generates UUID slug → stores in localStorage
- **Loading states**: Spinner overlays on PDF download, parse, enhancement

### 3.3 Form Step Components (`components/steps/*.tsx`)

#### PersonalStep.tsx
- **Visible**: Name, email, phone, location, LinkedIn URL, GitHub URL, portfolio URL inputs
- **Layout**: 2-column grid on desktop, 1-column on mobile
- **State**: Reads/writes `resumeStore.personal`
- **Validation**: Email format, required fields (name, email)
- **Extras**: `PhotoUpload` component embedded for profile photo

#### SummaryStep.tsx
- **Visible**: Rich-text textarea for professional summary
- **Layout**: Full-width textarea with `FormatToolbar` above
- **State**: Reads/writes `resumeStore.summary` as HTML string
- **Interactions**: Toolbar applies `<strong>`/`<em>` tags via selection ranges

#### ExperienceStep.tsx
- **Visible**: List of experience entries; each has company, title, location, start/end date, "current" checkbox, and bulleted achievements
- **Layout**: Accordion-style cards with expand/collapse; DnD reorder handles per bullet
- **State**: Reads/writes `resumeStore.experience[]`
- **Interactions**: Add entry, delete entry, add bullet, delete bullet, reorder bullets (dnd-kit), "Enhance" button per bullet

#### EducationStep.tsx
- **Visible**: Degree, field of study, institution, location, GPA, graduation date, honors/awards inputs
- **Layout**: Stacked form cards; add/remove entries
- **State**: Reads/writes `resumeStore.education[]`

#### SkillsStep.tsx
- **Visible**: 5 category tabs: Languages, Frameworks, Tools, Databases, Cloud
- **Layout**: Tag-pill display with `SkillTagInput` autocomplete per category
- **State**: Reads/writes `resumeStore.skills.{languages, frameworks, tools, databases, cloud}`
- **Interactions**: Type to autocomplete from 300+ skills, Enter to add, click tag × to remove

#### ProjectsStep.tsx
- **Visible**: Project name, tech stack tags, description, bullet achievements
- **Layout**: Similar to ExperienceStep (accordion cards)
- **State**: Reads/writes `resumeStore.projects[]`

#### CertificationsStep.tsx
- **Visible**: Certification name, issuing organization, issue date, credential URL
- **State**: Reads/writes `resumeStore.certifications[]`

#### AchievementsStep.tsx
- **Visible**: Achievement title, issuing org, date, description
- **State**: Reads/writes `resumeStore.achievements[]`

#### CustomSectionsStep.tsx
- **Visible**: User-defined section name + freeform entries (title, subtitle, description, bullets)
- **Layout**: Add section → name it → add entries
- **State**: Reads/writes `resumeStore.customSections[]`

### 3.4 ATSScorecard (`components/ATSScorecard.tsx`)
- **Visible**: Score ring (SVG donut 0–100), rule-by-rule pass/fail list, badge (Excellent/Good/Fair/Needs Work), quick win suggestions
- **Layout**: Panel overlay or sidebar tab; score ring top-center, rule list below
- **State**: Reads `resumeStore` data; runs 20+ local rules; no API
- **Interactions**: Rules expand to show detail; suggestions link to relevant form step

### 3.5 JDAnalysisPanel (`components/JDAnalysisPanel.tsx`)
- **Visible**: Textarea for JD paste, "Analyze" button, match % score, matched keyword chips, missing keyword chips, suggestion text
- **Layout**: Panel with textarea top, results below
- **State**: Local panel state (JD text); reads store for resume text
- **Interactions**: "Analyze" → POST `/api/match-jd` → renders results

### 3.6 ResumeHealthPanel (`components/ResumeHealthPanel.tsx`)
- **Visible**: Section completeness bars (Personal, Summary, Experience, etc.), overall quality score
- **Layout**: List of sections with progress bars (0–100%)
- **State**: Reads `resumeStore`; runs `lib/resumeHealth.ts` logic locally

### 3.7 SkillsGapAnalyzer (`components/SkillsGapAnalyzer.tsx`)
- **Visible**: Dropdown to select target role (11 options), coverage bars for critical/important/bonus keywords
- **Layout**: Role selector top, tiered keyword lists with coverage indicators below
- **State**: Local role selection; reads `resumeStore.skills`; uses `lib/ats/keywordDB.ts`

### 3.8 ResumePreview (`components/ResumePreview.tsx`, ~500 lines)
- **Visible**: Styled HTML rendering of the resume matching the selected template's visual style
- **Layout**: A4-proportioned white card with template-appropriate typography, colors, and section ordering
- **State**: Reads entire `resumeStore`; re-renders on any change
- **Interactions**: Clicking fields opens `InlineEditableField` for in-place edits; photo draggable on canvas

### 3.9 TemplatePicker (`components/TemplatePicker.tsx`)
- **Visible**: 3×4 or 4×3 grid of template cards, each showing name, accent color swatch, style tags (ATS-Max, Colorful, etc.), and description
- **Interactions**: Click selects template; stored in `resumeStore.template`

### 3.10 ThemeToggle (`components/ThemeToggle.tsx`)
- **Visible**: Sun/moon icon button in header
- **Interactions**: Click toggles `dark` class on `<html>`; persists to localStorage

### 3.11 BuilderSidebar (`components/BuilderSidebar.tsx`)
- **Visible**: Vertical list of 9 step names with icons; current step highlighted
- **Interactions**: Click navigates directly to that step; hamburger on mobile

### 3.12 Shareable Resume Page (`app/r/[slug]/page.tsx`)
- **Visible**: Read-only `ResumePreview` with optional anonymous mode (contact info hidden)
- **State**: Reads resume data from localStorage by slug UUID; view count incremented

### 3.13 StatusBar (`components/StatusBar.tsx`)
- **Visible**: Bottom bar showing form completion %, last save time, action buttons (Download PDF, Share, ATS Check)

### 3.14 PhotoUpload (`components/PhotoUpload.tsx`)
- **Visible**: Photo upload zone (drag-drop or click); preview of uploaded photo
- **State**: Writes base64 JPEG to `resumeStore.personal.photo`

### 3.15 FormatToolbar (`components/FormatToolbar.tsx`)
- **Visible**: Bold / Italic / Link buttons above rich text fields
- **Interactions**: Applies HTML tags to selected text range in editor

### 3.16 SkillTagInput (`components/ui/SkillTagInput.tsx`)
- **Visible**: Text input with dropdown autocomplete from 300+ canonical skills; selected skills shown as removable pill tags
- **Interactions**: Type → dropdown filters; Enter/click → adds tag; × → removes tag

---

## 4. UX Flow

### 4.1 Primary User Journey: Build Resume from Scratch
1. User lands on `/` (landing page) → clicks "Build My Resume"
2. Navigates to `/builder` → PersonalStep shown
3. Fills name, email, phone, location (required) → clicks "Next"
4. SummaryStep → writes professional summary → "Next"
5. ExperienceStep → adds job entries + bullets → optionally clicks "Enhance" per bullet
6. Continues through Education → Skills → Projects → Certifications → Achievements → Custom Sections
7. Right pane shows live preview updating in real time at every step
8. User selects a template from `TemplatePicker`
9. User opens `ATSScorecard` tab → reviews score → fixes flagged issues
10. Optionally pastes JD in `JDAnalysisPanel` → sees missing keywords → adds to resume
11. Clicks "Download PDF" → loading spinner → PDF downloaded from backend
12. Optionally generates a shareable link

### 4.2 Parse Existing Resume Journey
1. On any step, user clicks "Upload Existing Resume" or parse button
2. File picker → PDF or DOCX selected (max 5 MB)
3. Frontend POSTs to `/api/parse-resume` → loading state
4. Backend extracts text, detects sections, normalizes fields
5. Response JSON populates entire `resumeStore` (replacing current data)
6. User sees their parsed resume data in all form steps + live preview
7. User then edits, enhances, exports

### 4.3 JD Matching Journey
1. User opens `JDAnalysisPanel`
2. Pastes job description text
3. Clicks "Analyze" → POST `/api/match-jd`
4. Score + missing keywords shown
5. User adds missing keywords to skills or bullets manually
6. Re-analyzes to confirm improvement

### 4.4 Bullet Enhancement Journey
1. User is in ExperienceStep or ProjectsStep
2. Clicks "Enhance" on a specific bullet
3. POST to `/api/enhance-bullet` with bullet text + detected domain
4. Loading indicator on that bullet
5. Enhanced bullet replaces original text (or user picks from alternatives)
6. "Alternatives" shows 3 variants (Impact / Leadership / Technical angles)

### 4.5 Shareable Link Journey
1. User clicks "Share" in StatusBar or header
2. UUID slug generated; resume snapshot stored in localStorage under slug
3. URL shown: `resumeforge-kj.netlify.app/r/[slug]`
4. User copies link; anonymous mode toggle hides contact info
5. Recipient opens link → read-only preview rendered from localStorage

### 4.6 Navigation Logic
- Steps are sequential (1→9) with Next/Back buttons
- Direct navigation via `BuilderSidebar` (jump to any step)
- Panels (ATS, JD, Health, Skills Gap) are overlay tabs, not steps
- `/r/[slug]` is completely separate from builder flow

### 4.7 Loading States
- PDF download: Full-pane spinner with "Generating PDF…" text
- Resume parse: Full-pane spinner with "Parsing resume…"
- Bullet enhance: Inline spinner on the specific bullet row
- JD analysis: Button loading state; results fade in

### 4.8 Error and Edge Cases
- Backend unavailable → PDF download shows error toast; ATS/JD still works (client-side)
- Gemini unavailable → parse falls back to regex; bullet enhancement falls back to local heuristic
- LaTeX compile error → `generate.py` returns 500 with stderr output; frontend shows error message
- File > 5 MB → backend rejects with 413; frontend shows file size error
- No bullets in experience → ATS rule flags "missing bullets" with suggestion
- Empty skills → SkillsGapAnalyzer shows 0% coverage for all tiers
- Shared slug not in localStorage → shareable page shows "Resume not found" message

---

## 5. Styling & CSS System

### 5.1 Methodology
- **Primary**: Tailwind CSS 3.4.3 (utility-first)
- **Supplementary**: `globals.css` with custom CSS for non-Tailwind patterns
- **No CSS modules**, no SCSS, no CSS-in-JS

### 5.2 Global Styles (`app/globals.css`)
- `@tailwind base;`, `@tailwind components;`, `@tailwind utilities;` directives
- Custom base resets (font smoothing, box-sizing)
- Custom scrollbar styles
- Print media queries for resume preview
- Dark mode overrides via `.dark` class on `<html>`

### 5.3 Tailwind Configuration (`tailwind.config.ts`)
- `darkMode: 'class'` — dark mode toggled via `.dark` class
- Content paths scan all `app/`, `components/`, `lib/` TypeScript files
- Custom theme extensions (inferred):
  - Extended color palette (brand indigo, neutrals)
  - Extended font families (Geist Sans/Mono via Next.js font loader)
  - Possibly extended spacing or border radius

### 5.4 Color System

| Context | Light Mode | Dark Mode | Usage |
|---------|-----------|-----------|-------|
| Background | white / gray-50 | gray-900 / gray-950 | Page backgrounds |
| Surface | white | gray-800 | Cards, panels |
| Border | gray-200 | gray-700 | Dividers |
| Text primary | gray-900 | gray-50 | Body text |
| Text muted | gray-500 | gray-400 | Labels, hints |
| Accent (brand) | indigo-600 | indigo-400 | Buttons, highlights |
| Success | green-600 | green-400 | ATS pass indicators |
| Warning | amber-500 | amber-400 | Partial scores |
| Error | red-600 | red-400 | Failed rules, errors |

Template accent colors (from template definitions):
- Minimal: `#1a1a1a` (near-black)
- Modern: `#4f46e5` (indigo)
- Classic: `#1e293b` (slate-900)
- Executive: `#1a1a1a` (near-black with white header)
- Academic: `#1e3a5f` (navy blue)
- Tech: `#0ea5e9` (sky blue)

### 5.5 Typography
- **Primary font**: Geist Sans (Next.js Google Fonts integration)
- **Monospace**: Geist Mono (for code-like content)
- **Resume preview fonts** (rendered in browser HTML): match each template's LaTeX font choice
  - Minimal: Georgia (serif)
  - Modern: Helvetica/Arial (sans-serif)
  - Classic: Palatino (serif)
  - Academic: Georgia (serif)
  - Executive: Custom weight-heavy sans-serif
- **Font sizes**: Tailwind scale (`text-sm`, `text-base`, `text-lg`, `text-xl`, etc.)

### 5.6 Responsive Behavior
- **Desktop (lg+)**: Split-pane builder (form left, preview right); sidebar visible
- **Tablet (md)**: Sidebar collapses; preview below form; panels as modals
- **Mobile (sm)**: Single-column; sidebar as bottom sheet; preview toggled via button
- Tailwind breakpoints: `sm` (640px), `md` (768px), `lg` (1024px), `xl` (1280px)
- `netlify.toml` configured for SPA catch-all redirect (no 404 on slug routes)

### 5.7 Animations and Transitions
- **Framer Motion**: Used for:
  - Step transitions (slide in/out between form steps)
  - Panel open/close animations (scale + opacity)
  - ATS score ring animation (count-up)
  - Toast notifications (slide in from bottom)
  - Loading overlays (fade in/out)
- **Tailwind transitions**: `transition`, `duration-200`, `ease-in-out` on hover states
- **CSS animations**: Score ring SVG stroke-dashoffset animation for count-up effect

---

## 6. Functional Logic

### 6.1 Resume Store (`store/resumeStore.ts`)
- **Purpose**: Single Zustand store holding all resume data and UI state
- **Inputs**: Action calls from any component (e.g., `updatePersonal`, `addExperience`, `setBullet`)
- **Outputs**: Reactive state read by all components
- **Key state slices**:
  - `personal`: Personal info fields
  - `summary`: HTML string
  - `experience[]`: Array of experience entries
  - `education[]`: Array of education entries
  - `skills`: `{languages, frameworks, tools, databases, cloud}` arrays
  - `projects[]`, `certifications[]`, `achievements[]`, `customSections[]`
  - `template`: Selected template name (string)
  - `currentStep`: 0–8 integer
  - `sectionOrder`: Array of section names for reordering
  - `history[]`: 30-entry undo stack
  - `styleOverrides`: Per-section color/scale overrides
  - `photoPosition`, `photoSize`: Photo placement on canvas
  - `targetRole`: Selected role for keyword matching
- **Business rules**: `persist` middleware serializes to `localStorage['resume-store']` on every mutation
- **Side effects**: `localStorage` read on mount; `localStorage` written on every action
- **Error handling**: localStorage quota errors caught silently; history capped at 30

### 6.2 ATS Rule Runner (`lib/atsRules.ts`)
- **Purpose**: Evaluate 20+ ATS compliance rules against resume data
- **Inputs**: Full resume data object from store
- **Outputs**: Array of `{ rule, passed, weight, suggestion }` objects; weighted score 0–100
- **Business rules**:
  - Contact section: email, phone, location present
  - Bullet quality: action verb start, quantification, no pronouns
  - Date consistency: all dates in consistent format
  - Keyword coverage: match against `keywordDB.ts` for selected role
  - No "fancy" formatting markers that confuse ATS parsers
- **Dependencies**: `lib/ats/bulletScorer.ts`, `lib/ats/keywordDB.ts`, `lib/ats/passiveVoice.ts`, `lib/ats/readability.ts`
- **Error handling**: Rules are defensive; null/undefined fields treated as failing

### 6.3 Bullet Scorer (`lib/ats/bulletScorer.ts`)
- **Purpose**: Score a single bullet point 0–10
- **Inputs**: Bullet string, optional domain
- **Outputs**: `{ score: number, issues: string[], tips: string[] }`
- **Scoring logic**:
  - +2.5 — Starts with strong action verb from verb list
  - +2.5 — Contains quantified metric (%, $, number + unit)
  - +1.0 — Contains result word (reduced, improved, achieved, etc.)
  - +1.0 — Length 8–30 words (optimal for ATS parsing)
  - +1.0 — No first-person pronouns (I, my, me, we)
  - +0.5 — No passive voice detected
  - +0.5 — Contains a tech keyword

### 6.4 Resume Parser (`services/parse_service.py`, ~800 lines)
- **Purpose**: Extract structured resume data from PDF or DOCX
- **Inputs**: File bytes + MIME type
- **Outputs**: `ResumeData` Pydantic model with confidence scores per field
- **Multi-strategy pipeline**:
  1. PyMuPDF: Extract text blocks with font size and bold metadata
  2. Section header detection (font size, bold, all-caps heuristics)
  3. Field extraction via regex (email, phone, dates, URLs)
  4. spaCy NER for person name, company, institution, location (optional)
  5. Multi-column detection via KMeans line clustering
  6. Gemini Vision fallback for scanned PDFs (optional, requires API key)
- **Skill normalization**: Fuzzy match via `difflib` (0.88 cutoff) against `skill_aliases.yaml`
- **Date normalization**: All dates converted to `Mon YYYY` format
- **Error handling**: Each extraction step wrapped in try/except; partial results returned with confidence scores; Gemini timeout = 15 seconds

### 6.5 LaTeX Service (`services/latex_service.py`, ~200 lines)
- **Purpose**: Compile LaTeX source to PDF bytes
- **Inputs**: LaTeX source string, photo bytes (optional)
- **Outputs**: PDF bytes or raises exception
- **Compilation pipeline**:
  1. Write `.tex` file and `photo.jpg` to temp directory
  2. Try local `pdflatex` (subprocess, 60-second timeout)
  3. If unavailable, try `tectonic` binary
  4. If both fail, POST to `latex.ytotech.com` API
  5. Read output `resume.pdf`, return bytes, cleanup temp dir
- **Error handling**: Captures `pdflatex` stderr; raises with descriptive message; temp dir always cleaned up

### 6.6 Template Service (`services/template_service.py`, ~100 lines)
- **Purpose**: Render LaTeX source from resume data + template
- **Inputs**: `ResumeData` Pydantic object + template name string
- **Outputs**: LaTeX source string
- **Processing**:
  - Load `.tex.jinja2` from `templates/` directory
  - LaTeX-escape all user content (chars: `\`, `$`, `%`, `#`, `_`, `{}`, `~`, `^`, `<`, `>`)
  - Convert HTML bold/italic tags to LaTeX `\textbf{...}` / `\textit{...}`
  - Render via Jinja2 with custom delimiters `\BLOCK{}`, `\VAR{}`, `\#{}`
- **Dependencies**: Jinja2 Environment + FileSystemLoader

### 6.7 Bullet Enhancer Route (`routes/enhance.py`, ~250 lines)
- **Purpose**: AI-powered bullet enhancement
- **Endpoints**: 
  - `POST /api/enhance-bullet` (single)
  - `POST /api/enhance-bullets` (batch)
  - `POST /api/enhance-bullet/alternatives` (3-angle variants)
- **Inputs**: `{ bullet: str, domain?: str }`
- **Outputs**: `{ enhanced: str, score: float }` or `{ impact: str, leadership: str, technical: str }`
- **Business rules**:
  1. Detect domain from bullet content keywords
  2. Call Gemini with domain-specific system prompt
  3. Clean response (regex removes AI preamble, markdown, multi-line artifacts)
  4. If Gemini fails/times out → run local heuristic enhancer
  5. Score enhanced bullet using local scorer
- **Domain detection**: Backend checks bullet for keywords (e.g., "deployed", "API" → backend; "React", "UI" → frontend)
- **Error handling**: Gemini timeout after 15 seconds; clean fallback always guaranteed

### 6.8 JD Matching Route (`routes/match.py`, ~120 lines)
- **Purpose**: TF-IDF cosine similarity between resume text and job description
- **Endpoint**: `POST /api/match-jd`
- **Inputs**: `{ resume_text: str, jd_text: str }`
- **Outputs**: `{ score: float, matched_keywords: list, missing_keywords: list, suggestion: str }`
- **Processing**:
  1. Vectorize both texts with `TfidfVectorizer(ngram_range=(1,2), max_features=500)`
  2. Compute cosine similarity
  3. Extract JD keywords not in resume text
  4. Rank by TF-IDF importance
  5. Generate suggestion string based on score tier (≥75 / ≥50 / <50)
- **Quick endpoint** (`/api/match-jd/quick`): Simple keyword count score, no vectorization

### 6.9 DOCX Export Route (`routes/export.py`, ~200 lines)
- **Purpose**: Generate Microsoft Word `.docx` from resume data
- **Inputs**: `ResumeData` Pydantic object
- **Outputs**: DOCX bytes as file download
- **Processing**: Uses `python-docx` to programmatically build document with headings, paragraphs, bullet lists; no template files used

### 6.10 Local Bullet Enhancer (`lib/bulletEnhancer.ts`)
- **Purpose**: Client-side bullet improvement (offline/fallback)
- **Inputs**: Bullet string, optional domain
- **Outputs**: Enhanced bullet string
- **Business rules**: Pattern-matches weak openers → replaces with domain-appropriate verb from curated 50+ verb bank per domain; appends impact context extracted from original text

---

## 7. Data Flow

### 7.1 State Management Approach
- **Zustand** with `persist` middleware
- Single store (`resumeStore.ts`); all components subscribe directly via hooks
- No prop-passing; components call store actions directly
- Undo/redo via 30-entry history array stored in same store (in-memory only, not persisted)

### 7.2 API Data Sources

| Feature | Endpoint | Direction | Trigger |
|---------|----------|-----------|---------|
| Resume parse | `POST /api/parse-resume` | Upload → store populate | User file upload |
| PDF generation | `POST /api/generate-pdf` | Store → download | "Download PDF" button |
| LaTeX preview | `POST /api/preview-latex` | Store → display | "Preview LaTeX" button |
| DOCX export | `POST /api/export/docx` | Store → download | "Export Word" button |
| Bullet enhance | `POST /api/enhance-bullet` | Bullet → enhanced text | "Enhance" per bullet |
| JD match | `POST /api/match-jd` | Store + JD text → score | "Analyze" button |

All ATS scoring, resume health, skills gap analysis are **client-side only** (no API calls).

### 7.3 Data Lifecycle
1. **Create**: User types in form steps → store updated immediately
2. **Persist**: Zustand `persist` writes to `localStorage` on every mutation
3. **Load**: On page load, Zustand rehydrates from `localStorage`
4. **Export**: Store state serialized to JSON → sent to backend for PDF/DOCX
5. **Parse**: Backend extracts resume data → returned JSON → entire store overwritten
6. **Share**: Store state snapshot stored in `localStorage` under UUID slug key

### 7.4 Storage and Caching
- **localStorage**: Primary persistence; key `resume-store` (Zustand persist); separate keys per shared slug
- **No server-side storage**: No database, no session, no cookies
- **No caching layer**: API calls are stateless; no memoization on backend
- **Photo storage**: Base64 JPEG in store (can be large; ~1.3x original file size)

---

## 8. Configuration & Environment

### 8.1 Frontend Environment Variables
File: `frontend/.env.local` (copy from `.env.local.example`)

```env
NEXT_PUBLIC_API_URL=http://localhost:8000   # Backend API base URL
```

- `NEXT_PUBLIC_` prefix makes it available client-side in Next.js
- In production (Netlify), set via Netlify environment variables UI
- All API calls use this URL as base; if unset, defaults to relative path or fails

### 8.2 Backend Environment Variables
File: `backend/.env` (copy from `.env.example`)

```env
GEMINI_API_KEY=your_key_here   # Optional: Google Gemini API for AI features
```

- If absent: bullet enhancement falls back to local heuristic; parse falls back to regex-only
- Key obtained free from Google AI Studio
- Never committed to git (in `.gitignore`)

### 8.3 Build Configuration

**Frontend (`next.config.mjs`)**:
```js
output: 'export'           // Static site generation to out/
images: { unoptimized: true }  // Required for static export (no Next.js image server)
trailingSlash: true        // Required for Netlify SPA routing
```

**Netlify (`netlify.toml`)**:
```toml
[build]
  command = "npm run build"
  publish = "out"
  
[[redirects]]
  from = "/r/*"
  to = "/r/[slug].html"    # SPA catch-all for shareable resume routes
  status = 200
```

**Tailwind (`tailwind.config.ts`)**:
```ts
darkMode: 'class'           // Dark mode via .dark class (not media query)
content: ['./app/**/*.tsx', './components/**/*.tsx', ...]
```

### 8.4 Backend Runtime Configuration

**CORS** (`main.py`):
```python
allow_origins = [
  "https://resumeforge-kj.netlify.app",
  "http://localhost:3000",
  /regex for *.resumeforge-kj.netlify.app/   # preview deploys
]
allow_credentials = True
allow_methods = ["*"]
allow_headers = ["*"]
```

**LaTeX compilation** (`latex_service.py`):
- Local `pdflatex` → local `tectonic` → `latex.ytotech.com` API (remote fallback)
- Compilation timeout: 60 seconds
- Gemini API timeout: 15 seconds

**File upload limits** (`parse.py`):
- Maximum file size: 5 MB (enforced in route)
- Accepted MIME types: `application/pdf`, `application/vnd.openxmlformats-officedocument.wordprocessingml.document`

### 8.5 Security-Relevant Settings
- **LaTeX escaping**: All user input sanitized before template rendering (prevents LaTeX injection)
- **HTML sanitization**: Rich text limited to `<strong>`, `<em>`, `<a>` tags
- **CORS whitelist**: Only production domain + localhost allowed
- **API key**: Never in frontend code; always backend `.env`
- **File validation**: MIME type and size checked before processing
- **No auth**: Application is fully public; no authentication layer

---

## 9. Assumptions & Inferred Behavior

> All items in this section are **[INFERRED]** from code structure and patterns. Not explicitly documented.

### 9.1 Implicit Logic Inferences

- **[INFERRED]** `resumeStore.ts` is the single most important file in the frontend; any new feature must register its state there first
- **[INFERRED]** The `currentStep` integer maps to array index of step components rendered in `builder/page.tsx`; changing step order requires updating both this mapping and `BuilderSidebar.tsx`
- **[INFERRED]** Photo upload accepts JPEG/PNG but backend LaTeX service saves it as `photo.jpg`; PNG photos may lose transparency silently
- **[INFERRED]** "WIP" pages (`cover-letter`, `dashboard`, `interview-prep`) are placeholder routes with minimal/no implementation; they exist to establish URL structure for future features
- **[INFERRED]** The undo/redo stack (30 entries) is in-memory only, not persisted to localStorage; refreshing page loses undo history but not resume content
- **[INFERRED]** Shared resume links only work on the same browser/device since they rely on localStorage; sharing across devices requires the recipient to have the same localStorage state, which is impossible — links are effectively for display/preview within the same session or demonstrating resume publicly
- **[INFERRED]** `sectionOrder` in the store implies drag-and-drop section reordering is implemented or planned for the resume output (sections can be rearranged before PDF export)
- **[INFERRED]** `styleOverrides` per-section suggests users can customize colors/fonts for individual sections beyond the base template

### 9.2 UI/UX Intent Inferences

- **[INFERRED]** The 12-template grid uses color swatches and tag labels (ATS-Max, Colorful) to guide users toward appropriate choices for their industry without explaining LaTeX internals
- **[INFERRED]** The "Enhance" button per bullet is placed inline (not in a separate panel) to encourage micro-iteration on individual bullets rather than bulk editing
- **[INFERRED]** The right-pane live preview exists specifically to provide immediate visual feedback so users don't need to repeatedly generate PDFs to see changes
- **[INFERRED]** The `TemplatePicker` appearing above the live preview (not as a modal) signals that template selection is a primary, frequent action in the workflow
- **[INFERRED]** ATS panel is a separate overlay (not always visible) because it's a "review" action, not an "editing" action — users check it after filling content

### 9.3 Architecture Intent Inferences

- **[INFERRED]** The fallback chain (Gemini → local heuristic for bullets; pdflatex → tectonic → API for PDF) is designed so the app remains functional even with zero cloud connectivity for core features
- **[INFERRED]** Keeping ATS scoring entirely client-side was a deliberate privacy decision — user resume data never leaves the browser for analysis
- **[INFERRED]** The Jinja2 custom delimiter convention (`\BLOCK{}`, `\VAR{}`) was chosen specifically to avoid escaping issues with LaTeX's heavy use of `{`, `}`, and `\`
- **[INFERRED]** Using scikit-learn TF-IDF on the backend (rather than a frontier LLM for JD matching) was likely a cost/latency decision — TF-IDF is fast, free, deterministic, and offline-capable
- **[INFERRED]** `skill_aliases.yaml` being a separate file (not hardcoded) signals intent to community-maintain or expand the alias list without touching Python code

---

## 10. AI-Oriented Summary

### What the Project Does
ResumeForge is a **local-first, zero-account, professional resume builder** that combines:
1. A **9-step guided form** for structured data entry (no blank-canvas anxiety)
2. **12 LaTeX-compiled templates** for professional-grade PDF typography
3. **20+ ATS compliance rules** scored locally in the browser (instant, private)
4. **Gemini AI bullet enhancement** with local heuristic fallback
5. **TF-IDF job description matching** to optimize keyword coverage
6. **Resume parsing** from PDF/DOCX via multi-strategy extraction

### How UI, UX, CSS, and Logic Connect

```
User Input (form steps)
    ↓
Zustand Store (resumeStore.ts) ← persisted to localStorage
    ↓                    ↓
LivePreview/         ATS Rules (client)
ResumePreview        Skills Gap (client)
    ↓                Health Check (client)
Template-styled
HTML display
    ↓
"Download PDF" → POST /api/generate-pdf
                 → template_service renders .tex
                 → latex_service compiles PDF
                 → browser downloads file

"Enhance Bullet" → POST /api/enhance-bullet
                   → Gemini API or local heuristic
                   → store.updateBullet()

"Analyze JD" → POST /api/match-jd
               → TF-IDF score + keywords
               → displayed in JDAnalysisPanel
```

- **Tailwind** provides consistent spacing/color tokens across all 20+ components without custom CSS
- **Framer Motion** makes step transitions and panel animations feel polished without custom keyframes
- **Zustand** eliminates prop-drilling; any component can read or write resume data directly
- **ResumePreview** is the visual bridge between the data model and the user's perception of the final document

### How to Safely Extend or Modify

| Task | Key Files to Modify | Notes |
|------|-------------------|-------|
| Add a new form field | `types/resume.ts` + `models/resume.py` + step component + `resumeStore.ts` | Update both TS interface and Pydantic model |
| Add a new template | `backend/templates/new.tex.jinja2` + `types/resume.ts` (TEMPLATES array) + `TemplatePicker.tsx` | Follow Jinja2 custom delimiter convention |
| Add a new ATS rule | `lib/atsRules.ts` | Add rule object with weight, category, suggestion |
| Add a new target role | `lib/ats/keywordDB.ts` | Add role with critical/important/bonus keyword arrays |
| Add a new API endpoint | `backend/routes/new.py` + register in `main.py` | Follow FastAPI router pattern from existing routes |
| Add a new skill | `data/skillsList.ts` + `backend/skill_aliases.yaml` | Add canonical name to TS list; add aliases to YAML |
| Change step order | `app/builder/page.tsx` (step array) + `BuilderSidebar.tsx` | Keep in sync |
| Add persistent server storage | Replace localStorage in `resumeStore.ts` persist config with API calls | Significant architecture change; requires backend DB |

### Critical Invariants (Do Not Break)
- All user content must be LaTeX-escaped before template rendering (prevents compile failures and injection)
- `resumeStore` must remain the single state source; never create parallel local state for resume data
- Jinja2 templates must use `\BLOCK{}` / `\VAR{}` delimiters (not `{{ }}`); standard delimiters break LaTeX
- Backend CORS must list all production domains; missing domain = silent 403 in production
- `NEXT_PUBLIC_API_URL` must be set in Netlify environment; missing = PDF generation broken in production
- Photo must be re-encoded as JPEG before embedding in LaTeX (PNG transparency causes compile error)
