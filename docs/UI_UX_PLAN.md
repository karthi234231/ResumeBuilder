# ResumeForge — UI/UX Redesign Plan
**Designer's Honest Brief · v1.0**

---

## Self-Rating: Current UI
> "Rate it honestly like a pro designer whose life depends on it."

### Current Score: **5.2 / 10**

| Dimension | Score | Reason |
|---|---|---|
| Visual hierarchy | 4/10 | Nine-step tab strip + left form + right preview = three competing focal points. User never knows where to look. |
| Information density | 4/10 | ATS scorecard, JD match, writing quality, platforms tab — all crammed in one collapsible. Brilliant features, completely buried. |
| Interaction model | 5/10 | Step-form paradigm for resume building is a 2012 idea. Users don't think in "steps", they think in "my resume". |
| Layout & space | 5/10 | 50vw split is mathematically balanced but visually unbalanced — the left form always feels cramped on 1366px screens. |
| Onboarding | 3/10 | User lands directly in the builder with no orientation. Zero "aha moment" before the form starts. |
| Template UX | 6/10 | Horizontal pill row is functional but gives no visual preview of what templates look like. Blind selection. |
| Canvas editing | 8/10 | The WYSIWYG canvas is genuinely differentiating and well-implemented. This is the product's best idea. |
| ATS integration | 9/10 | Research-backed scoring, platform simulation, keyword DB — technically outstanding. Delivery is the problem. |
| Mobile | 3/10 | Bottom-sheet preview is an afterthought. Resume builders are increasingly used on mobile. |
| Typography / brand | 5/10 | Indigo palette is safe. No personality. Feels like every SaaS starter kit. |

**TL;DR:** The *engine* is 9/10. The *experience* is 5/10. You've built a Ferrari with a Ford dashboard.

---

## Proposed Architecture

```
Landing Page
├── Path A: "Check My ATS Score"  →  Score Gateway
└── Path B: "Build My Resume"     →  Section Architect  →  Canvas Editor
                                                                ↓
                                                         Download / Share
```

---

## 1. Landing Page

### Layout
```
┌──────────────────────────────────────────────────────────┐
│  NAVBAR: Logo · How it works · Templates · Pricing       │
├──────────────────────────────────────────────────────────┤
│                                                          │
│   HERO (full viewport height)                            │
│                                                          │
│   "Your resume, built to pass ATS and impress humans."  │
│   [sub] Free · No signup · Download in 60 seconds        │
│                                                          │
│   ┌──────────────────┐  ┌──────────────────┐            │
│   │   📋             │  │   ⚡             │            │
│   │  Check My        │  │  Build My        │            │
│   │  ATS Score       │  │  Resume          │            │
│   │                  │  │                  │            │
│   │  Upload your     │  │  Start from      │            │
│   │  existing resume │  │  scratch or      │            │
│   │  — get scored    │  │  import          │            │
│   │  in 10 seconds   │  │  & edit          │            │
│   │                  │  │                  │            │
│   │  [Check Score →] │  │  [Build Now →]   │            │
│   └──────────────────┘  └──────────────────┘            │
│                                                          │
│   Social proof: "Helped 4,200+ resumes pass ATS"        │
│                                                          │
├──────────────────────────────────────────────────────────┤
│  BELOW FOLD: Template gallery preview (3 cards, static)  │
│  BELOW FOLD: Feature highlights (ATS, Canvas, Platforms) │
│  BELOW FOLD: FAQ                                         │
└──────────────────────────────────────────────────────────┘
```

### Design Notes
- Two CTA cards, NOT two buttons. Cards feel equal weight. Buttons force hierarchy.
- Cards have a subtle hover lift (`translateY(-4px)`) and a thin colored left border (emerald for ATS, indigo for Build).
- "Build My Resume" card is slightly taller with a shimmering gradient border to signal it's the richer path.
- Background: white with a very subtle grid or dot pattern (#f8fafc). Not gradient — gradients date fast.
- Font: `Inter` for UI, `DM Serif Display` for the headline. Gives editorial weight without trying too hard.

---

## 2. Path A — ATS Score Gateway

### Flow
```
Upload Zone  →  Parsing (animated)  →  Score Report  →  "Want to fix it? Build →"
```

### Score Report Page Layout
```
┌─────────────────────────────────────────────────┐
│  ←  Back to home                                │
│                                                 │
│  ┌──────────────┐  ┌─────────────────────────┐  │
│  │  Score Ring  │  │  Tier Badge             │  │
│  │   74 / 100   │  │  "Competitive — likely  │  │
│  │  [Donut SVG] │  │  passes 70% of ATS"     │  │
│  └──────────────┘  └─────────────────────────┘  │
│                                                 │
│  TABS: Keywords · Format · Writing · Platforms  │
│  ─────────────────────────────────────────────  │
│  [Tab content — keyword grid or bar chart]      │
│                                                 │
│  CTA at bottom:                                 │
│  "Fix these issues in the builder →"            │
│  [Opens Builder with resume pre-loaded]         │
└─────────────────────────────────────────────────┘
```

---

## 3. Path B — Section Architect (NEW SCREEN)

**This is the most important UX addition missing from the current product.**

Before the user builds anything, they pick *what goes in their resume*. This is how Google Docs, Notion, and every modern document tool works. You don't write and then delete — you plan then write.

### Layout
```
┌─────────────────────────────────────────────────────────────────┐
│  Progress: [ Plan ] ──────── [ Write ] ──────── [ Download ]    │
│                                                                 │
│  "What sections does your resume need?"                         │
│  Select all that apply — you can add or remove later            │
│                                                                 │
│  ┌───────┐ ┌───────┐ ┌───────┐ ┌───────┐ ┌───────┐ ┌───────┐  │
│  │  ✓    │ │  ✓    │ │  ✓    │ │       │ │       │ │       │  │
│  │  👤   │ │  📝   │ │  💼   │ │  🎓   │ │  🛠️   │ │  📁   │  │
│  │Personal│ │Summary│ │Exp.   │ │Educ.  │ │Skills  │ │Projects│  │
│  └───────┘ └───────┘ └───────┘ └───────┘ └───────┘ └───────┘  │
│                                                                 │
│  ┌───────┐ ┌───────┐ ┌───────┐ ┌───────┐ ┌───────┐ ┌─ + ─┐   │
│  │       │ │       │ │       │ │       │ │       │ │Custom│   │
│  │  📜   │ │  🏆   │ │  🌐   │ │  📣   │ │  📖   │ │ Sec. │   │
│  │Certs. │ │Achieve│ │Language│ │Pub.   │ │Courses │ │      │   │
│  └───────┘ └───────┘ └───────┘ └───────┘ └───────┘ └──────┘   │
│                                                                 │
│  ── Drag to reorder ───────────────────────────────────────── │
│  ┌─────────────────────────────────────────────────────────┐  │
│  │  ≡  Personal Info  ·  ≡  Summary  ·  ≡  Experience      │  │
│  │  ≡  Education      ·  ≡  Skills                         │  │
│  └─────────────────────────────────────────────────────────┘  │
│                                                                 │
│              [ Start Building →  ]                              │
└─────────────────────────────────────────────────────────────────┘
```

### Interaction Rules
1. Cards toggle selected/unselected on click. Selected = filled indigo border + checkmark in corner.
2. Personal Info always selected, cannot be deselected (locked with lock icon).
3. Below the grid, selected sections appear as a horizontal drag-to-reorder pill strip. User sees the order their resume will be in *before* they start typing.
4. Custom section card opens a text input for the section name inline.
5. Estimated page count shown: `Estimated: 1 page` updates live based on selections.
6. Pre-fill option: "Or import an existing resume to auto-fill →" — opens file picker.

---

## 4. Canvas Editor (Redesigned)

### Core Layout Change
```
┌──────────────────────────────────────────────────────────────┐
│  TOPBAR: Logo | Step crumbs | Undo/Redo | Theme | [↓ Export] │
├────────────┬─────────────────────────────────────────────────┤
│            │                                                  │
│  SECTION   │           A4 CANVAS (centered, elevated)        │
│  NAV       │                                                  │
│  (left     │     ┌──────────────────────┐                   │
│  sidebar)  │     │  [Your Name]         │                   │
│            │     │  email · phone · loc │                   │
│  • Personal│     │ ─────────────────── │                   │
│  • Summary │     │  SUMMARY             │                   │
│  • Exp ↓   │     │  [click to edit...]  │                   │
│    › Job 1 │     │ ─────────────────── │                   │
│    › Job 2 │     │  EXPERIENCE          │                   │
│    + Add   │     │  [Job 1]   [+ Add]   │                   │
│  • Education│    │                      │                   │
│  • Skills  │     └──────────────────────┘                   │
│            │                                                  │
│  ─────     │     [Page 1 of 1]  [+ Add Page]                 │
│  ATS: 74   │                                                  │
│  [Details] │                                                  │
│            │                                                  │
├────────────┴─────────────────────────────────────────────────┤
│  STATUS BAR: ATS 74 · Keywords 12/20 · 1 pg · Saving...     │
└──────────────────────────────────────────────────────────────┘
```

### Key Changes from Current
| Current | Proposed |
|---|---|
| 9-step horizontal tab strip | Section nav sidebar — see everything, jump anywhere |
| Form fields on left, preview on right | Canvas IS the editor. No form. |
| ATS panel collapsed at bottom of preview | Mini ATS widget in sidebar (score + 3 quick wins) |
| Template pills (blind selection) | Template gallery modal with visual thumbnails |
| Section gaps control panel | Direct drag handles on the canvas to adjust spacing |
| Fixed 50vw split | Responsive: sidebar (220px) + canvas (fills rest) |

### Floating Context Toolbar
Appears when text is selected on canvas (like Notion / Google Docs):
```
[ B ] [ I ] [ Enhance ✨ ] [ Quantify 📊 ]
```
- **Enhance**: AI rewrites the selected bullet for impact
- **Quantify**: prompts user to add a number to a vague bullet

### Section Panel (Left Sidebar)
- Each section has a visibility toggle (eye icon) — hides section from canvas without deleting data
- Sections show a red dot if incomplete / missing required fields
- Green dot when ATS score for that section is ≥70
- "+" button at bottom of each section group to add entries
- Drag handle on each section to reorder

---

## 5. Two-Page Resume Support

### How It Works
- Page breaks are visualized as a red dashed line across the canvas
- A floating "Page 2" label appears after the break
- Section nav sidebar shows which sections are on which page
- Bottom bar: `Page 1 of 2 · 1,240 words · ~2 min read`

### Page Overflow Handling
- When content overflows 1 page, a banner appears: `"Overflowing by ~22mm — move a section to page 2?"`
- Clicking it opens a mini modal to reassign sections to pages
- User can also manually drag a section below the page break line

### Download with 2 pages
- "Download PDF" works identically — backend renders both pages
- Download modal shows page count: `Downloading 2-page PDF…`

---

## 6. Export / Download Flow

Replace current large button → single small `↓` icon → bottom sheet / modal:

```
┌─────────────────────────────┐
│  Download your resume       │
│                             │
│  ◉  PDF   (best for ATS)   │
│  ○  DOCX  (editable)        │
│  ○  TXT   (plain text ATS)  │
│                             │
│  File name: [Karthik_Jogi_Resume]
│                             │
│  [  Download  ]             │
└─────────────────────────────┘
```

- PDF is pre-selected (most common)
- File name is pre-filled from candidate name, editable
- TXT option for ATS systems that strip all formatting (Taleo)

---

## 7. ATS Score — New Placement Strategy

**Problem with current:** ATS is hidden in a collapsible at the bottom of the preview. Users finish their resume, then check. This is backwards — ATS should be real-time ambient feedback.

**Proposed:**

### A. Mini Widget in Sidebar
```
┌──────────────────┐
│  ATS Score       │
│  ● 74           │
│  [████████░░] 74 │
│  ↑ 3 critical    │
│  [Full report]   │
└──────────────────┘
```
Always visible. Score updates in real-time as user types. Clicking "Full report" opens the full scorecard panel.

### B. Status Bar (Bottom)
```
ATS 74 · ⚠ 3 critical issues · Keywords 12/20 · Page 1 · Auto-saved ✓
```

### C. Inline Warnings (on Canvas)
When a bullet has weak ATS signal, a subtle orange left border appears. Hover shows: `"This bullet has no quantified metric — add a number."`

---

## 8. Template Selection (Gallery Modal)

Replace blind pill selection with a visual gallery:

```
┌──────────────────────────────────────────────────┐
│  Choose a template                               │
│                                                  │
│  Filter: [ All ] [ Classic ] [ Modern ] [ Tech ] │
│                                                  │
│  ┌───────┐ ┌───────┐ ┌───────┐ ┌───────┐        │
│  │ mini  │ │modern │ │execut.│ │  tech │        │
│  │preview│ │preview│ │preview│ │preview│        │
│  │       │ │       │ │       │ │  ✓   │        │
│  └───────┘ └───────┘ └───────┘ └───────┘        │
│  Minimal   Modern   Executive  Tech              │
│                                                  │
│  [  Apply Template  ]                            │
└──────────────────────────────────────────────────┘
```

- Templates render a live micro-preview using the user's actual data
- Selected template has indigo border + checkmark
- "Apply Template" warns if switching will change text colors only (no data lost)

---

## 9. Mobile-First Redesign

Current mobile is a bottom-sheet preview hack. Proposed:

```
MOBILE LAYOUT (< 768px):

┌────────────────────┐
│  TOPBAR: ← · ↓    │
├────────────────────┤
│                    │
│  SECTION EDITOR    │  ← One section at a time
│                    │
│  Summary           │
│  ┌──────────────┐  │
│  │ [textarea]   │  │
│  └──────────────┘  │
│                    │
│  ATS tip: "Add     │
│  2 more keywords"  │
│                    │
├────────────────────┤
│ [← Prev] [Preview] [Next →] │
└────────────────────┘
```

- Section-at-a-time editing on mobile (not canvas)
- "Preview" button in center bottom nav → full-screen canvas
- ATS tip appears contextually per section, not in a tab

---

## 10. Honest Overall Feedback on Current Product

### What Works Well ✅
1. **Canvas editing** — genuinely differentiating. No major competitor does this cleanly at free tier.
2. **ATS engine** — research-backed, weighted scoring, platform simulation. Technically excellent.
3. **Bullet scoring + writing quality** — "Bullet Impact Scores" is a feature that should be in the hero section, not a hidden tab.
4. **Template variety** — 8 templates with distinct design tokens is solid.

### What's Hurting You ❌

**1. Form-first paradigm**
A 9-step form feels like a government application. Users abandon multi-step forms at ~60% by step 4. The canvas editor you've built is better — make it the primary experience.

**2. No onboarding / landing page**
Users start inside the builder. There's no moment of "oh, this is why this product exists." The ATS angle is a strong hook. You're not using it.

**3. ATS is your best feature but users find it last**
You've built Spotify but put the equalizer inside Settings > Advanced > Audio. The ATS score should be in the user's face from minute one — it's your moat.

**4. Template thumbnails don't exist**
"Minimal", "Modern", "Executive" are words. Users buy with their eyes. Without visual previews, template selection is a coin flip.

**5. No visual feedback on save**
No "Last saved 2s ago" indicator makes users anxious. They don't know if their work is safe.

**6. Dense right panel**
The right panel has: zoom controls, template strip, canvas, ATS scorecard, JD analysis. That's 5 responsibilities in one column. Information architecture needs to be flatter.

**7. Typography is safe to the point of bland**
Inter + indigo + slate is every Tailwind app built in 2023. Nothing wrong with it. Nothing memorable either. One editorial font in the headline would give the brand 40% more personality.

**8. Empty state for new users**
When a user opens the builder with no data, they see 9 empty steps. No guidance, no examples, no "here's what a completed resume looks like." The first 30 seconds are critical.

### Priority Order for Fixes
1. **Landing page** — Day 1. You have no funnel entry point.
2. **Section Architect screen** — Week 1. Removes the 9-step mental model.
3. **Template gallery** — Week 1. Visual previews double template engagement.
4. **ATS sidebar widget** — Week 2. Makes your best feature ambient.
5. **Status bar** — Week 2. Reduces anxiety, shows auto-save.
6. **Inline ATS warnings on canvas** — Week 3. Pro-level coaching.
7. **Mobile rewrite** — Month 2. Only after desktop is solid.

---

## Appendix: Color System Proposal

| Token | Current | Proposed |
|---|---|---|
| Brand primary | `#4f46e5` indigo | `#4338ca` deeper indigo — more authority |
| Brand accent | — | `#f59e0b` amber — for ATS warnings, makes them feel important not alarming |
| Success | `#059669` | keep |
| Canvas bg | `#f1f5f9` slate-100 | `#e8edf5` — warmer, paper-adjacent |
| Page shadow | current | `0 8px 40px rgba(0,0,0,0.14)` — more depth, more "document" feel |
| Sidebar bg | `#f8fafc` | `#ffffff` — clean split from canvas bg |

---

*Document version 1.0 · Self-rating: 7.2/10 for this plan (realistic: the section architect and inline ATS warnings are strong, the mobile section is underdeveloped, and I haven't designed the empty states or error states which are where products live or die)*
