# ResumeForge — UI/UX Design Plan (v2)
> **Goal**: The cleanest, fastest resume builder on any screen — phone to 4K.  
> **Principle**: One focused view at a time. Navigation that never gets in the way.  
> **North star**: A first-time user on a phone completes a full resume in under 10 minutes without reading docs.

---

## 1. Core Design Direction

### What Changed in v2

| v1 Pain Point | v2 Solution |
|---|---|
| Panels stacked below preview — scroll hell | Collapsible sidebar with tabs |
| Template picker at the bottom, hard to find | Always-visible in sidebar, sticky |
| Import button buried | Prominent in sidebar + welcome screen |
| 6 feature cards visible at once | One active panel at a time in sidebar |
| Mobile collapses poorly | Sidebar becomes full-screen drawer on mobile |
| User doesn't know where they are | Sidebar shows step progress always |
| Too many steps visible at once | Sidebar navigation = clear mental map |

**Core architectural shift**: Move from a two-column split layout to a **three-zone layout**:
1. **Left sidebar** — navigation, step list, quick actions
2. **Center** — form (the work area)
3. **Right** — live preview + feature panel

On mobile, only one zone is visible at a time.

---

## 2. Layout Architecture

### 2.1 Desktop (≥ 1024px) — Three-Zone

```
┌──────────┬─────────────────────────────┬────────────────────────────┐
│          │                             │                            │
│ SIDEBAR  │   FORM AREA                 │  PREVIEW AREA              │
│ (240px)  │   (flex 1)                  │  (380px)                   │
│          │                             │                            │
│ [Logo]   │  ┌─────────────────────┐    │  ┌──────────────────────┐  │
│          │  │  Step 3: Experience  │    │  │  Template ▼          │  │
│ ─────    │  │                     │    │  │  [Compact grid of    │  │
│ Steps:   │  │  [ form fields ]    │    │  │   12 templates]      │  │
│ ✓ 1      │  │                     │    │  └──────────────────────┘  │
│ ✓ 2      │  │  [ + Add entry ]    │    │                            │
│ ◉ 3      │  │                     │    │  ┌──────────────────────┐  │
│ ○ 4      │  └─────────────────────┘    │  │  Live Preview        │  │
│ ○ 5      │                             │  │  (A4 paper card)     │  │
│ ○ 6      │  [ ← Back ] [ Next → ]      │  │                      │  │
│ ○ 7      │                             │  └──────────────────────┘  │
│ ○ 8      │                             │                            │
│ ○ 9      │                             │  ┌──────────────────────┐  │
│ ─────    │                             │  │ Score│ATS│JD│Export  │  │
│ [Import] │                             │  │ ─────────────────    │  │
│ [↓ PDF]  │                             │  │ [tab content]        │  │
│          │                             │  └──────────────────────┘  │
│ [⚙ Dark] │                             │                            │
└──────────┴─────────────────────────────┴────────────────────────────┘
```

**Sidebar is collapsible** — collapse button at the top-right of sidebar collapses to 56px icon-only rail.

```
Expanded (240px):          Collapsed (56px):
┌──────────┐               ┌────┐
│ [Logo]   │               │ RF │
│ ───────  │               │ ── │
│ ✓ Personal│              │ ✓  │
│ ✓ Summary │              │ ✓  │
│ ◉ Experience│            │ ◉  │
│ ○ Education │            │ ○  │
│ [←→ collapse]│           │[→] │
└──────────┘               └────┘
```

### 2.2 Tablet (768px–1023px) — Sidebar as Overlay Drawer

```
┌─────────────────────────────────────┐
│  [☰]  Step 3: Experience    [↓ PDF] │   ← Compact topbar
├─────────────────────────────────────┤
│                                     │
│    FORM AREA (full width)           │
│                                     │
│    [ form fields ]                  │
│                                     │
│    [ + Add entry ]                  │
│                                     │
├─────────────────────────────────────┤
│  [← Back]  ●●●●○○○○○  [Next →]     │   ← Sticky bottom nav + progress dots
└─────────────────────────────────────┘
```

- Tapping [☰] slides in the sidebar as an overlay drawer (300ms ease)
- Tapping outside the drawer closes it
- Preview accessible via floating "👁 Preview" button in bottom bar
- Template picker accessible inside the sidebar drawer

### 2.3 Mobile (< 768px) — Full Screen Zones

```
┌─────────────────────────┐
│ [☰]  Experience   [PDF] │   ← Sticky topbar (52px)
├─────────────────────────┤
│                         │
│                         │
│   [ Form only ]         │   ← Full screen, no preview
│                         │
│                         │
├─────────────────────────┤
│ [← Back] ●●●○○ [Next→] │   ← Sticky bottom nav (56px)
│                  [👁]   │
└─────────────────────────┘
```

**Sidebar on mobile** = full-screen drawer from the left, opened by [☰]:

```
┌─────────────────────────┐
│  [×]   ResumeForge      │
│  ─────────────────────  │
│  ✓  Personal            │
│  ✓  Summary             │
│  ◉  Experience  ←       │  ← current
│  ○  Education           │
│  ○  Skills              │
│  ○  Projects            │
│  ○  Certifications      │
│  ○  Achievements        │
│  ○  Custom              │
│  ─────────────────────  │
│  [⬆ Import Resume]      │
│  [📄 Templates]         │
│  [📤 Export PDF]        │
│  [⚙ Settings]           │
└─────────────────────────┘
```

---

## 3. Sidebar — Design Spec

### 3.1 Step Navigation

Each step in the sidebar shows:
- Status icon: ✓ (complete, emerald) | ◉ (active, indigo) | ○ (pending, muted)
- Step name
- Badge: "3 items" for multi-entry sections (experience, projects, etc.)
- Click any step to jump directly (no forced linear flow)

```tsx
// Sidebar step item
<button className="flex items-center gap-3 w-full px-3 py-2 rounded-lg
                   hover:bg-slate-100 dark:hover:bg-slate-800 group">
  <StepIcon status={stepStatus} />                    // ✓ ◉ ○
  <span className="text-sm font-medium flex-1">{name}</span>
  {count && <Badge>{count}</Badge>}
</button>
```

### 3.2 Quick Actions (Bottom of Sidebar)

Always accessible, no scrolling:
- **Import Resume** — upload PDF/DOCX (triggers parse flow)
- **Download PDF** — triggers current state export
- **Templates** — expands inline template grid or opens modal
- **Dark / Light** — theme toggle
- **Reset** — clear all (with confirmation)

### 3.3 Template Picker in Sidebar

**Problem with current**: User has to scroll to the very bottom of the right panel.  
**Fix**: Templates are accessible directly from the sidebar — click "Templates" to expand an inline grid:

```
Sidebar expanded:
┌──────────────────────────┐
│  Templates   [▲ close]   │
│  ─────────────────────   │
│  ┌──────┐ ┌──────┐       │
│  │Modern│ │Classic│      │  ← 2-column thumbnail grid
│  └──────┘ └──────┘       │
│  ┌──────┐ ┌──────┐       │
│  │Minimal│ │Bold  │      │
│  └──────┘ └──────┘       │
│  ... (scroll within)     │
└──────────────────────────┘
```

On mobile: "Templates" in the sidebar drawer opens a full-screen bottom sheet with large preview thumbnails.

---

## 4. Template Picker — Redesign

### Current Problem
Template picker is a horizontal scroll or stacked list far below the preview — users miss it entirely.

### New Design: Sticky Mini-Picker in Preview Header

```
Preview area header (always visible):
┌────────────────────────────────────────┐
│  [Modern ▼]          [↓ PDF] [DOCX]   │
└────────────────────────────────────────┘
```

Clicking "Modern ▼" opens a compact dropdown showing all 12 templates as small thumbnails. One click switches the live preview instantly.

On mobile: Full-screen bottom sheet slides up with large template cards.

```
Template bottom sheet (mobile):
┌─────────────────────────────┐
│  Choose Template      [×]   │
│  ─────────────────────────  │
│  ┌────────────────────────┐ │
│  │ ◉  Modern (current)    │ │
│  └────────────────────────┘ │
│  ┌────────────────────────┐ │
│  │    Classic             │ │
│  └────────────────────────┘ │
│  ┌────────────────────────┐ │
│  │    Minimal             │ │
│  └────────────────────────┘ │
│  ... 9 more                 │
└─────────────────────────────┘
```

---

## 5. Form Area — Component Specs

### 5.1 Step Title Bar

```
┌─────────────────────────────────────────┐
│  💼 Work Experience                     │
│  Add your jobs, internships, and roles  │
│                       [+ Add Entry]     │
└─────────────────────────────────────────┘
```

- Left: icon + step name + description
- Right: primary action for the step (Add Entry, Add Skill, etc.)
- No separate "Add" button buried below content

### 5.2 Experience Cards — Accordion

Collapsed view (compact, scannable):
```
┌────────────────────────────────────────────────────┐
│ ≡  Software Engineer @ Google    Jan 2022–Dec 2023  [↓] │
└────────────────────────────────────────────────────┘
```

Expanded view (active entry only):
```
┌────────────────────────────────────────────────────┐
│ ≡  Software Engineer @ Google    Jan 2022–Dec 2023  [↑] │
├────────────────────────────────────────────────────┤
│  Job Title _________________  Company _____________  │
│  Location __________________  [Start] ─── [End]    │
│                                        ☐ Currently  │
│                                                      │
│  Bullets:                                            │
│  • ________________________________ [✦AI] [×]       │
│  • ________________________________ [✦AI] [×]       │
│  [+ Add bullet]                                      │
│                                                      │
│                     [Duplicate] [Delete]             │
└────────────────────────────────────────────────────┘
```

First entry is expanded by default. Adding a new entry auto-expands it, collapses the previous.

### 5.3 Skills — Tag Chips

```
Languages:  [Python ×][TypeScript ×][Go ×][ type to add... ▾ ]
                                            ↓ autocomplete
                                     Java  Ruby  Rust  Kotlin
```

- Type 2+ chars → dropdown suggestions from the tech DB
- Enter or click → adds chip
- Backspace on empty input → removes last chip
- Drag chips to reorder
- Works great on mobile (native keyboard + tap to add)

### 5.4 Inputs — States

```
Default:    border-slate-200  bg-white
Focus:      border-indigo-500  ring-2 ring-indigo-500/20
Filled:     border-slate-300  (subtle, shows it has content)
Error:      border-red-400  ring-2 ring-red-400/20
Review:     border-amber-400  + "Auto-filled – please verify" below
```

All inputs: `min-h-[44px]` for touch accessibility.

---

## 6. Feature Tabs Panel (Below Preview)

### Structure

```
┌──────────────────────────────────────────────────────┐
│  Score  │  ATS  │  JD Match  │  Health  │  Export    │
├──────────────────────────────────────────────────────┤
│                                                       │
│  [Active tab content — compact, no overflow]         │
│                                                       │
└──────────────────────────────────────────────────────┘
```

On mobile: this panel becomes a swipeable bottom drawer, opened by a floating "📊" button.

### Tab Content Summaries

| Tab | Content |
|-----|---------|
| **Score** | Completeness % donut + field-level checklist |
| **ATS** | Pass/fail rules list, overall ATS score |
| **JD Match** | Paste JD textarea + keyword match % + missing keywords |
| **Health** | Structural quality checks (bullet length, verb strength, dates) |
| **Export** | PDF · DOCX · Plain Text · Share link — all in one place |

---

## 7. Progressive Disclosure — Quick vs Full Mode

Not everyone needs all 9 sections on first use:

```
Welcome screen or Step 1 header:

  [⚡ Quick — 5 steps]   [📋 Full — 9 steps]
   Personal, Summary,      + Projects,
   Experience,             Certifications,
   Education, Skills       Achievements, Custom
```

Default: Quick Mode. Extra steps shown in sidebar as "○ Optional" group.
User can switch modes anytime — data is preserved.

---

## 8. Responsive Behaviour Summary

| Zone | Mobile (<768) | Tablet (768–1024) | Desktop (>1024) |
|------|--------------|-------------------|-----------------|
| Sidebar | Full-screen drawer | Overlay drawer | Fixed left panel |
| Form | Full screen | Full width | Center column |
| Preview | Full-screen modal | Slide-up sheet | Right panel |
| Templates | Bottom sheet (full) | Bottom sheet | Dropdown + sidebar |
| Feature tabs | Floating drawer | Bottom sheet | Fixed below preview |
| Download btn | Topbar icon | Topbar button | Sidebar + preview bar |
| Step nav | Sidebar drawer | Dots in bottom bar | Sidebar list |

---

## 9. Navigation Flow — No Dead Ends

Every path a user might take has a clear next action:

```
Landing → Welcome Screen
  ├→ [Start Fresh]  → Step 1 (Personal)
  ├→ [Import Resume] → Parse → Step 1 (review auto-filled)
  └→ [Load Backup]  → Step 1 (restored)

Builder (any step)
  ├→ [Sidebar: click any step]  → jump to that step
  ├→ [Next →]                  → next step
  ├→ [← Back]                  → previous step
  ├→ [Sidebar: Download PDF]   → export immediately
  └→ [Sidebar: Templates]      → switch template + preview updates

Preview area
  ├→ [Template dropdown]       → switch template
  ├→ [↓ PDF]                   → download
  └→ [Export tab]              → all formats + share link
```

---

## 10. Welcome / Onboarding Screen

```
┌────────────────────────────────────────────────────────────────┐
│                                                                 │
│              ResumeForge                                        │
│         Professional resumes in minutes.                       │
│                                                                 │
│   ┌───────────────────────┐   ┌───────────────────────────┐   │
│   │   ✏️  Start Fresh     │   │  ⬆️  Import Resume        │   │
│   │                       │   │                           │   │
│   │  Fill 5 quick steps   │   │  Upload PDF or DOCX       │   │
│   │  We guide you through │   │  We auto-fill everything  │   │
│   │  each section         │   │  in seconds               │   │
│   │                       │   │                           │   │
│   │    [ Quick: 5 steps ] │   │   [ Browse file ]         │   │
│   │    [ Full:  9 steps ] │   │   or drag here            │   │
│   └───────────────────────┘   └───────────────────────────┘   │
│                                                                 │
│              Already have a draft?  [Load saved →]            │
│                                                                 │
└────────────────────────────────────────────────────────────────┘
```

---

## 11. Empty Section States

Every empty section shows a ghost example so users know exactly what to enter:

```
Experience (empty):
┌ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ┐
  Software Engineer @ Google  ·  Jan 2022 – Dec 2023
│ • Built REST APIs handling 10M requests/day         │
  • Reduced server costs by 40% via caching
└ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ┘
           [ + Add your first experience ]
```

---

## 12. Design System

### Colors

```
Primary:    Indigo 600  #4F46E5  — actions, active states
Success:    Emerald 600 #059669  — completed steps, positive
Warning:    Amber 500   #F59E0B  — low confidence, suggestions
Error:      Red 500     #EF4444  — required fields, errors
Neutral:    Slate scale          — all text and surfaces

Surface:    White        #FFFFFF  — cards, inputs
Background: Slate 50    #F8FAFC  — page bg (light mode)
Sidebar:    Slate 900   (dark mode) / White (light mode)
Border:     Slate 200   #E2E8F0
Text:       Slate 900   #0F172A
Text-2:     Slate 600   #475569
Muted:      Slate 400   #94A3B8  — hints, placeholders only
```

### Typography

```
H1:    xl  / 20px / Semibold  — step titles
H2:    lg  / 18px / Semibold  — card headers
Body:  sm  / 14px / Regular   — form labels, body
Small: xs  / 12px / Regular   — hints, metadata
Micro: 10px / Medium          — status badges
Font: Inter
```

### Spacing

```
Cards:   p-4 (16px)
Groups:  gap-4 (16px)
Fields:  gap-3 (12px)
Inline:  gap-2 (8px)
Tight:   gap-1 (4px)
```

### Radius & Shadow

```
Buttons:    rounded-xl  (12px)
Cards:      rounded-2xl (16px)
Inputs:     rounded-xl  (12px)
Sidebar:    no radius on edges, rounded-xl for items

Shadow-sm:  card at rest
Shadow-md:  dropdowns, hover
Shadow-lg:  modals, drawers
```

---

## 13. Keyboard Navigation

```
Ctrl/Cmd + Z         → Undo
Ctrl/Cmd + Y         → Redo
Ctrl/Cmd + Enter     → Next step
Ctrl/Cmd + ←         → Previous step
Ctrl/Cmd + P         → Download PDF
Ctrl/Cmd + D         → Toggle dark mode
Ctrl/Cmd + K         → Command palette (jump to any step/feature)
Escape               → Close drawer/modal/dropdown
Tab                  → Cycle form fields
[                    → Collapse sidebar
]                    → Expand sidebar
```

---

## 14. Accessibility (WCAG 2.2 AA)

- All color pairs ≥ 4.5:1 contrast
- All interactive targets ≥ 44×44px
- All inputs have `<label>` associations
- `aria-live="polite"` for score/status changes
- `aria-expanded` on sidebar and accordion cards
- `role="navigation"` on sidebar
- Focus trapped inside drawers/modals
- `prefers-reduced-motion` disables all animations
- `prefers-color-scheme` auto dark mode

---

## 15. Implementation Priority

### Tier 1 — Foundation (Do First)
- [ ] Collapsible sidebar with step navigation
- [ ] Template picker in sidebar (inline grid) + sticky dropdown in preview
- [ ] Mobile: sidebar as full-screen drawer
- [ ] Sticky bottom navigation bar on mobile/tablet
- [ ] Feature tabs panel below preview (Score | ATS | JD | Health | Export)

### Tier 2 — Core UX Improvements
- [ ] Accordion experience/project cards
- [ ] Tag chip skills input with autocomplete
- [ ] Horizontal step progress dots in bottom bar
- [ ] Quick Mode (5 steps) vs Full Mode (9 steps) toggle
- [ ] Welcome / onboarding screen (Start Fresh vs Import)

### Tier 3 — Delight
- [ ] Ghost example content in empty sections
- [ ] Inline contextual hints (replaces static health panel)
- [ ] Step transition animations (slide left/right)
- [ ] Keyboard shortcut overlay (first visit)
- [ ] Command palette (Ctrl+K) for power users

---

*Last updated: April 2026 | v2 — Sidebar-first, mobile-first redesign*
