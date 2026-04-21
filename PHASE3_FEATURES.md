# ResumeForge — Phase 3 Feature Proposals

> Status: proposal only — nothing implemented yet.  
> Stack: Next.js 14 / TypeScript / Tailwind / Zustand / FastAPI / Python

---

## Priority 1 — Smarter Resume Parsing

### Problem with current parser
The current `parse_service.py` is pure regex. It misses:
- Names that aren't the first line (e.g. name after a logo area)
- Company names written across two lines
- Dates in formats like `Q1 2023`, `Summer 2022`, `2022–23`
- Multi-sentence project descriptions (only first sentence kept)
- Tech stack lines that are labelled differently ("Built using:", "Stack:", etc.)

### What to do instead

**Backend — add spaCy NER**
```
pip install spacy
python -m spacy download en_core_web_sm
```

spaCy's `en_core_web_sm` model detects:
| Entity label | Use |
|---|---|
| `PERSON` | Candidate name |
| `ORG` | Company name, institution name |
| `DATE` | Start/end dates (any format) |
| `GPE` / `LOC` | Location |
| `PRODUCT` | Tech/product names |

Implementation plan:
1. Run NER on header block → extract `PERSON` as name, `GPE` as location
2. Run NER on each experience block → `ORG` as company name, `DATE` as dates
3. Run NER on education block → `ORG` as institution, `DATE` as graduation year
4. Keep regex as fallback when NER confidence < 0.6
5. For dates: use `python-dateutil` to normalize any extracted date string into `Mon YYYY` format

**Project description: preserve as-is**
- Current code already sets `description = clean` for the first non-bullet line
- Rule to add: if a line is > 60 chars and not a bullet, treat it as the description — **do not split, do not rewrite it**
- Only strip leading/trailing whitespace, leading bullet characters
- The description field should land in the resume exactly as written

**Auto-categorization of skills**
- After NER scan, run a second pass using the existing `TECH_SKILLS` keyword DB
- Add `soft_skills` category: ["leadership", "communication", "problem solving", "teamwork", "agile", "scrum"]
- Score each detected token against all categories → assign to the highest-confidence category
- Deduplicate across categories (e.g. "Spring" shouldn't appear in both `frameworks` and `tools`)

---

## Priority 2 — Drag-and-Drop Section Order in Preview

### What the user sees
Each section in the live preview has a drag handle `⠿` on the left edge. Grab it → drag the entire section up or down. The resume reorders in real time. PDF export respects the new order.

### Implementation

**Library:** `@dnd-kit/core` + `@dnd-kit/sortable`  
(Best choice: actively maintained, works with React 18, no HTML5 drag API limitations, supports touch/mobile)

```
npm install @dnd-kit/core @dnd-kit/sortable @dnd-kit/utilities
```

**Store change** — add `sectionOrder` to `resumeStore`:
```ts
sectionOrder: string[]   // default: ["summary","experience","education","skills","projects","certifications"]
setSectionOrder: (order: string[]) => void
```

**ResumePreview change**
- Wrap all sections in `<SortableContext>` with `verticalListSortingStrategy`
- Each section wrapped in `useSortable()` hook
- Drag handle visible only on hover (thin left-edge icon)
- On `onDragEnd` → call `setSectionOrder(newOrder)`

**Persistence:** `sectionOrder` added to Zustand `partialize` → saved to localStorage automatically.

---

## Priority 3 — Per-Section Styling (Font Size, Color, Font Family)

### What the user sees
When hovering over any section heading in the live preview, a small floating toolbar appears:
- **Font size:** `S` / `M` / `L` / `XL` buttons (maps to 8 / 9 / 10 / 11pt)
- **Color:** 6 color swatches + a `#hex` input
- **Font:** dropdown with 4 choices (Sans-serif, Serif, Monospace, Condensed)
- **Bold toggle** for section heading text

Alternatively: a collapsible "Style" sidebar panel in the builder that shows all sections listed with their controls.

### Implementation

**New type:**
```ts
interface SectionStyle {
  fontSize?: number       // in pt, applied to body text of that section
  headingColor?: string   // hex — overrides template accent
  fontFamily?: "sans" | "serif" | "mono" | "condensed"
  headingBold?: boolean
}

interface ResumeStyles {
  summary?: SectionStyle
  experience?: SectionStyle
  education?: SectionStyle
  skills?: SectionStyle
  projects?: SectionStyle
  certifications?: SectionStyle
  global?: SectionStyle   // baseline for whole resume
}
```

**Store change:** add `styles: ResumeStyles` + `setSectionStyle(section, style)` action.

**ResumePreview change:** each template reads `styles[sectionName]` and injects inline `style` overrides on top of template defaults.

**Persisted** in Zustand `partialize` → survives page refresh.

---

## Priority 4 — Resume Completeness Score (Sidebar Widget)

A small ring chart or progress bar visible in the builder sidebar showing:

| Check | Points |
|---|---|
| Name + email + phone filled | 15 |
| LinkedIn or GitHub present | 5 |
| Summary written (> 50 chars) | 10 |
| At least 1 experience entry | 15 |
| Each experience has ≥ 2 bullets | 10 |
| At least 1 bullet has a metric | 10 |
| Education filled | 10 |
| Skills: at least 3 languages | 10 |
| At least 2 projects | 10 |
| At least 1 certification | 5 |
| **Total** | **100** |

Color: red < 40, amber 40–69, green ≥ 70.  
Clicking a failing item jumps directly to that step.

---

## Priority 5 — Undo / Redo (Ctrl+Z / Ctrl+Y)

The current store has no history. Adding it:

**Library:** `zundo` — Zustand middleware specifically for undo/redo, zero-config.
```
npm install zundo
```

Wrap the existing `create()` call with `temporal()` middleware. Then:
```ts
const { undo, redo, clear } = useTemporalStore()
```

Bind `Ctrl+Z` → `undo()` and `Ctrl+Y` / `Ctrl+Shift+Z` → `redo()` in a global `useEffect` in the builder page.

Limit history to last 30 actions to avoid memory bloat.

---

## Priority 6 — One-Click Duplicate Entry

Each experience, project, and education card gets a **"Duplicate"** icon button next to the delete button. Clicking it adds a copy of that entry with a new `id` immediately below.

Use-case: user has two similar jobs at the same company (contractor → full-time). Much faster than re-filling every field.

Store change: `duplicateExperience(id)`, `duplicateProject(id)`, `duplicateEducation(id)` actions — each clones the entry, assigns a new `uid()`, and splices it after the original.

---

## Priority 7 — Page Overflow Warning

When the resume content overflows one A4 page, show a red dashed line in the preview at the 297mm mark with a small warning badge: `⚠ Content exceeds 1 page`.

Implementation: use a `ResizeObserver` on the `resume-preview` div. If `scrollHeight > 1123px` (297mm at 96dpi), show the overflow indicator.

No packages needed — pure DOM measurement.

---

## Priority 8 — Export as JSON (Backup & Restore)

Two buttons in the builder toolbar:
- **Export JSON** — downloads `resume_backup_2025-04-21.json` containing the full `ResumeData` + `styles` + `sectionOrder`
- **Import JSON** — file picker that reads the JSON and calls `loadFromParsed()` to restore everything

This lets users maintain multiple resume versions as local files without needing a backend or user accounts.

---

## Priority 9 — Custom Section Support

Add an **"Add custom section"** button at the bottom of the step list. User types a section name (e.g. "Publications", "Volunteer Work", "Languages"), and an open-text area + bullet list editor appears — identical to the Summary step but repeatable.

Store change: `customSections: { id, title, content, bullets }[]`

Preview: custom sections render after certifications (or in their drag-drop position), using the same `<Section>` heading style as other sections.

---

## Priority 10 — Shareable Resume Link (Needs Backend)

Generate a short URL (`/r/abc123`) that renders the resume as a read-only HTML page. No PDF needed — the same `ResumePreview` component rendered server-side.

Backend: store resume JSON in a database (SQLite + SQLAlchemy) with a random 8-char slug. Route `GET /r/{slug}` returns rendered HTML.

Frontend: "Share" button in toolbar → copies link to clipboard → shows toast "Link copied".

Link expires after 30 days.

---

## Quick Wins (Can be done in < 1 hour each)

| Feature | What it does | Where |
|---|---|---|
| **Duplicate bullet** | Copy a bullet to the next line | Experience, Projects step |
| **Reorder bullets** | Up/down arrows on each bullet | Experience, Projects step |
| **Character counter** | Shows chars remaining on Summary (limit 600) | Summary step |
| **Required field indicators** | Red `*` on name, email — builder won't progress | PersonalStep |
| **Print button** | `window.print()` with print CSS (no PDF backend needed) | Builder toolbar |
| **Keyboard nav** | Tab between form fields without mouse | All steps |
| **Clear section button** | One-click wipe of a section (already in store, not exposed in UI) | Each step |

---

## Feature Decision Log

| Feature | Decision | Reason |
|---|---|---|
| AI bullet rewriting | **Skip** | Not accurate enough — user confirmed keep text as-is |
| External LLM API for parsing | **Skip** | Project design principle: zero external API calls |
| spaCy NER for parsing | **Use** | Best accuracy without API, runs locally |
| @dnd-kit for drag-drop | **Use** | Best React DnD library currently (2024–2025) |
| zundo for undo/redo | **Use** | Native Zustand middleware, minimal code change |
| User accounts / cloud save | **Later** | Needs auth infrastructure — not in scope for Phase 3 |

---

## Implementation Order Recommended

```
1. Parsing improvements (spaCy + preserve descriptions)   → backend only
2. Drag-and-drop section order                            → frontend
3. Per-section styling                                    → frontend + store
4. Completeness score widget                              → frontend only
5. Undo/redo                                              → store change
6. Quick wins (duplicate, reorder bullets, char counter)  → frontend
7. Page overflow warning                                  → frontend only
8. JSON export/import                                     → frontend only
9. Custom sections                                        → store + frontend
10. Shareable link                                        → backend + frontend
```
