# ResumeForge — UI/UX Design Plan
> **Goal**: The most accessible, intuitive resume builder on the market  
> **Principle**: One action at a time. No clutter. No feature headaches.  
> **North star**: A first-time user completes a full resume in under 8 minutes without reading any documentation.

---

## 1. The Problem With the Current UI

| Current Pain | Root Cause |
|---|---|
| Too many panels open at once | Side panels, score panels, JD panel, health panel all visible simultaneously |
| Cognitive overload in the right column | 6+ cards stacked below the preview |
| Style panel was adding noise, not value | Removed ✓ |
| Builder steps not clearly progressive | Users don't know they're on step 3 of 9 |
| Mobile experience needs improvement | Two-panel layout collapses poorly |
| Feature discoverability is random | Power features (JD match, grammar) hidden in plain sight or buried |

**Design philosophy change**: Move from "display everything" → "show what matters now."

---

## 2. Layout Architecture

### 2.1 Desktop (≥ 1024px) — Split Panel

```
┌─────────────────────────────────────────────────────────────────────┐
│  HEADER BAR  [Logo] [Steps] ········· [Undo/Redo] [Import] [↓ PDF] │
├───────────────────────────┬─────────────────────────────────────────┤
│                           │                                         │
│   FORM PANEL (45%)        │   PREVIEW PANEL (55%)                  │
│   ─────────────           │   ─────────────────                    │
│   Step title + desc       │   [Template ▼]  [Order ▼]  [↓ PDF]    │
│                           │                                         │
│   [ Form fields ]         │   ┌─────────────────────────────────┐  │
│                           │   │                                 │  │
│   Smart hints inline      │   │     Live Resume Preview         │  │
│   (not panels)            │   │     (A4 paper white card)       │  │
│                           │   │                                 │  │
│   [ Back ] ·· [ Next → ]  │   └─────────────────────────────────┘  │
│                           │                                         │
│                           │   ┌──────────────────────────────────┐ │
│                           │   │  Score Tab  |  JD  |  Health     │ │
│                           │   │  ─────────────────────────────   │ │
│                           │   │  [tab content — one at a time]   │ │
│                           │   └──────────────────────────────────┘ │
└───────────────────────────┴─────────────────────────────────────────┘
```

**Key change from current**: The score/JD/health panels are now a **tabbed interface** below the preview — only ONE is visible at a time. No more scroll fatigue through 6 stacked cards.

### 2.2 Tablet (768px – 1023px) — Stacked with Preview Toggle

```
┌─────────────────────────────────────┐
│  HEADER                             │
├─────────────────────────────────────┤
│  FORM PANEL (full width)            │
│  + floating "Preview →" bottom bar  │
├─────────────────────────────────────┤
│  Preview slides up as modal sheet   │
│  when "Preview" is tapped           │
└─────────────────────────────────────┘
```

### 2.3 Mobile (< 768px) — Single Column, Step-Focused

```
┌─────────────────────────┐
│  [←] Step 3 of 9        │  Minimal header: just progress
│  Experience             │
├─────────────────────────┤
│                         │
│  [ Form fields only ]   │  Full screen form, no distractions
│                         │
├─────────────────────────┤
│  [ Back ]  [ Next → ]   │  Persistent bottom navigation
│  [👁 Preview]           │  Preview button opens full-screen sheet
└─────────────────────────┘
```

---

## 3. Information Architecture

### 3.1 Step Flow — Simplified Labels

Current steps are functional but feel like a checklist. Rename for clarity:

| # | Current | Proposed | Why |
|---|---------|----------|-----|
| 1 | Personal | **Who are you?** | Conversational, less form-like |
| 2 | Summary | **Your pitch** | Makes the purpose clear |
| 3 | Experience | **Where you worked** | Plain English |
| 4 | Education | **Where you studied** | Plain English |
| 5 | Skills | **What you know** | Plain English |
| 6 | Projects | **What you built** | Concrete |
| 7 | Certifications | **Credentials** | Shorter |
| 8 | Achievements | **Wins & Awards** | More evocative |
| 9 | Extra Sections | **Anything else?** | Open, inviting |

### 3.2 Progressive Disclosure — "Essentials First"

Not everyone needs all 9 steps. Introduce a **Quick Mode** vs **Full Mode**:

```
Quick Mode (5 steps):  Personal → Summary → Experience → Education → Skills
Full Mode  (9 steps):  + Projects + Certifications + Achievements + Custom

Toggle at the top: [Quick ✓] [Full]  — default Quick for new users
```

This halves the perceived complexity for first-time users.

### 3.3 Smart Panel — Replace 6 Cards with 1 Tabbed Panel

The right column below the preview currently has:
1. GlobalStylePanel (REMOVED ✓)
2. ResumeHealthPanel
3. ATSScorecard
4. JDAnalysisPanel
5. SkillsGapAnalyzer
6. PlainTextExportPanel
7. ShareableResumePanel

**Redesign as tabs:**

```
┌─────────────────────────────────────────────────────────────────┐
│  [📊 Score]  [🎯 ATS]  [📋 JD Match]  [🔍 Health]  [📤 Export]  │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  [Active tab content]                                           │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

Each tab is compact, focused, and non-overwhelming.

---

## 4. Design System

### 4.1 Color Palette

```
Primary:    Indigo 600  #4F46E5  — actions, active states, brand
Success:    Emerald 600 #059669  — completed, saved, positive
Warning:    Amber 500   #F59E0B  — suggestions, low confidence
Error:      Red 500     #EF4444  — required fields, errors
Neutral:    Slate scale          — text, borders, backgrounds

Surface:    White        #FFFFFF  — cards, inputs
Surface-2:  Slate 50    #F8FAFC  — page background
Surface-3:  Slate 100   #F1F5F9  — hover states
Border:     Slate 200   #E2E8F0  — card borders, dividers
Text:       Slate 900   #0F172A  — primary text
Text-2:     Slate 600   #475569  — secondary text
Text-muted: Slate 400   #94A3B8  — placeholders, hints

Dark mode mirrors above with slate 800/900 surfaces.
```

### 4.2 Typography Scale

```
Display:   2xl / 24px / Bold       — landing page hero only
H1:        xl  / 20px / Semibold   — step titles
H2:        lg  / 18px / Semibold   — card headers
H3:        base / 16px / Medium    — subsection labels
Body:      sm  / 14px / Regular    — form labels, body text
Small:     xs  / 12px / Regular    — hints, badges, metadata
Micro:     [10px] / Medium         — status pills, timestamps

Font: Inter (sans) for UI
      JetBrains Mono for code-like content (only if needed)
```

### 4.3 Spacing System

All spacing uses Tailwind's 4px base unit. Key spacings:

```
Component padding: p-4 (16px) — cards, modal bodies
Section gaps:      gap-4 (16px) — between form groups
Field gaps:        gap-3 (12px) — between inputs within a group
Inline gaps:       gap-2 (8px)  — icon + text pairs
Tight gaps:        gap-1 (4px)  — badges, pills
```

### 4.4 Radius & Shadow System

```
Buttons:    rounded-xl  (12px)
Cards:      rounded-2xl (16px)
Inputs:     rounded-xl  (12px)
Badges:     rounded-full
Modals:     rounded-2xl (16px)

Shadow-sm:  card at rest
Shadow-md:  card on hover, dropdowns
Shadow-lg:  modals, floating panels
```

---

## 5. Component Redesign Specs

### 5.1 Form Inputs — Three States

```
Default:  border-slate-200, bg-white
Focus:    border-indigo-500, ring-2 ring-indigo-500/20
Error:    border-red-400, ring-2 ring-red-400/20 + error text below
Success:  border-emerald-400 (briefly, after auto-fill)
Review:   border-amber-400 + "Please verify" micro-text (low-confidence auto-fill)
```

All inputs: `min-h-[44px]` for touch accessibility (WCAG 2.5.5).

### 5.2 Step Indicator — Horizontal Progress

Replace vertical/cramped step pills with a clear horizontal progress bar:

```
Step 3 of 9 — Experience
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━░░░░░░░░░░░░░░
 ●──●──●─────────────────────────────────────────○

[1] [2] [3] [4] [5] [6] [7] [8] [9]
 ✓   ✓   ◉   ○   ○   ○   ○   ○   ○
```

- Completed steps: ✓ filled green dot
- Active step: filled indigo dot with label
- Upcoming: empty dot, muted
- Progress bar fills proportionally

### 5.3 Experience Entry Card — Streamlined

Current: 8 fields in a grid, feels dense.  
Proposed: **Accordion-style** with a compact header row:

```
┌────────────────────────────────────────────────────┐
│ ≡  Software Engineer @ Google           Jan–Dec 22  │  ← Header (always visible)
│    [Hyderabad]  ✓ current                      [↓] │
├────────────────────────────────────────────────────┤  ← Expanded body
│  Title ___________  Company ___________             │
│  Location _________  [Start] ── [End] ☐ Current    │
│                                                     │
│  Bullets:                                           │
│  • ________________________________ [✦] [ABC] [×]  │
│  • ________________________________ [✦] [ABC] [×]  │
│  [+ Add bullet]                                     │
└────────────────────────────────────────────────────┘
```

By default, only the **first** entry is expanded. All others are collapsed but show the job title and date. This reduces scroll length by ~60% on resumes with 3+ jobs.

### 5.4 Skills Input — Tag Chips with Autocomplete

Current: Comma-separated text inputs per category.  
Proposed: **Tag chip input** with autocomplete dropdown:

```
Languages: [Python ×] [TypeScript ×] [Go ×] [  type here...  ▾]
                                              ↓
                                       Suggestions:
                                       Java  Ruby  Rust  Kotlin
```

- Type 2 chars → show matching tech suggestions
- Press Enter or click suggestion → adds tag
- Click × to remove
- Drag to reorder within category
- No need for category separation — auto-categorize on input

### 5.5 Smart Hints — Inline, Not Panels

Replace the separate "Resume Health" card with **inline hints** that appear contextually:

```
Experience step:
┌───────────────────────────────────────────────────────┐
│  💡 Bullets with numbers get 40% more recruiter calls  │
│     Add metrics: "$", "%", "×", "users", "team of N"  │
└───────────────────────────────────────────────────────┘
(appears only if 3+ bullets have no numbers)

Summary step:
┌─────────────────────────────────────────────────────────┐
│  ⚠️  "responsible for" detected — try "Led", "Built"    │
└─────────────────────────────────────────────────────────┘
(appears inline below the textarea as user types)
```

These replace the always-visible health checklist panel. Contextual > persistent.

---

## 6. Navigation & Accessibility

### 6.1 Keyboard Navigation

Every action must be reachable by keyboard. Full shortcut map:

```
Ctrl/Cmd + Z       → Undo
Ctrl/Cmd + Y       → Redo
Ctrl/Cmd + S       → Save / Export JSON
Ctrl/Cmd + Enter   → Next step
Ctrl/Cmd + ←       → Previous step
Ctrl/Cmd + P       → Open PDF download
Ctrl/Cmd + D       → Toggle dark mode
Tab                → Navigate form fields (standard)
Escape             → Close any modal/panel
```

Show a keyboard shortcut tooltip on first visit (single, dismissable banner).

### 6.2 Focus Management

- When a new step loads, focus moves to the first input automatically
- After adding a new experience entry, focus moves to the "Job Title" field of the new card
- After a modal closes, focus returns to the trigger button
- All interactive elements have visible `focus-visible` rings

### 6.3 Screen Reader Support

- All form inputs have associated `<label>` elements (not just `aria-label`)
- Dynamic content changes (parse complete, ATS score update) announced via `aria-live="polite"`
- Step indicator announces: "Step 3 of 9, Experience. Steps 1 and 2 completed."
- Loading states: `aria-busy="true"` on the container being updated

### 6.4 Color Contrast

All text/background combinations meet WCAG AA (4.5:1):
- `text-slate-700` on `bg-white`: ✓ 7.4:1
- `text-indigo-600` on `bg-indigo-50`: ✓ 5.2:1
- `text-slate-400` (muted): used only for decorative/supplementary text, never for information

---

## 7. Responsive Breakpoints

```
xs:   < 480px   — phones in portrait
sm:   480–640px — large phones
md:   640–768px — small tablets
lg:   768–1024px — tablets / small laptops
xl:   1024–1280px — standard laptops
2xl:  > 1280px   — large screens
```

### Behavior at each breakpoint:

| Feature | xs/sm | md | lg+ |
|---------|-------|-----|-----|
| Preview panel | Hidden (full-screen modal) | Hidden (slide-up sheet) | Always visible |
| Step indicator | Progress bar only | Compact dots | Full labels |
| Experience cards | Single column | Single column | 2-col grid for dates |
| Smart panel tabs | Swipeable drawer | Bottom sheet | Fixed below preview |
| Download button | Floating FAB | In bottom bar | In header + preview |
| Nav links | Hidden (hamburger) | Icons only | Icons + labels |

---

## 8. Empty States & Onboarding

### 8.1 Welcome State (First Visit)

Instead of a blank form, greet new users with a choice:

```
┌─────────────────────────────────────────────────────────────────┐
│                                                                  │
│              👋  Welcome to ResumeForge                         │
│                                                                  │
│         Build a professional resume in 8 minutes.              │
│                                                                  │
│   ┌──────────────────────┐   ┌──────────────────────────────┐   │
│   │   📄  Start Fresh    │   │   ⬆️  Import Existing Resume │   │
│   │                      │   │                              │   │
│   │  Answer 9 quick      │   │  Upload PDF or DOCX —       │   │
│   │  questions about     │   │  we'll fill everything      │   │
│   │  yourself            │   │  automatically              │   │
│   └──────────────────────┘   └──────────────────────────────┘   │
│                                                                  │
│              Already have a draft?  [Load backup →]             │
└─────────────────────────────────────────────────────────────────┘
```

### 8.2 Empty Section States

Every empty section shows what a complete section looks like:

```
┌ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ┐
  Example: Software Engineer @ Google
│ Jan 2022 – Dec 2023 · Hyderabad         │
  • Built APIs handling 10M req/day
│ • Reduced latency by 40% via caching    │
└ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ┘

          [ + Add your experience ]
```

Ghost examples (muted, non-editable) show users exactly what to enter.

---

## 9. Micro-Interactions & Motion

All animations use `prefers-reduced-motion` media query — disabled when user has set reduce motion in OS settings.

```css
@media (prefers-reduced-motion: reduce) {
  * { animation-duration: 0.01ms !important; }
}
```

### Motion Principles:

| Interaction | Animation | Duration | Easing |
|---|---|---|---|
| Step transition | Slide left/right | 200ms | ease-in-out |
| Card expand/collapse | Height + opacity | 200ms | ease |
| New entry added | Fade + slide down | 250ms | ease-out |
| Entry removed | Fade + slide up | 200ms | ease-in |
| Auto-fill populating | Field flash gold → white | 400ms | ease |
| Score update | Counter animation | 600ms | ease-out |
| Success toast | Slide in + auto-dismiss | 3000ms | ease |
| Modal | Fade + scale from 96% | 200ms | ease |

---

## 10. Implementation Priority

### Tier 1 — Highest Impact (Do First)
- [ ] **Tab panel for smart features** — replace 6 stacked cards with tabbed interface
- [ ] **Accordion experience cards** — collapse all but the active entry
- [ ] **Tag chip input for skills** — with autocomplete suggestions
- [ ] **Horizontal step progress bar** — clear completion indicator
- [ ] **Mobile: sticky bottom nav** with Next/Back + Preview

### Tier 2 — Strong Improvements
- [ ] **Inline contextual hints** — replace static health panel with in-context nudges
- [ ] **Quick Mode (5 steps)** — reduce default step count for new users
- [ ] **Welcome/onboarding screen** — Start Fresh vs Import choice
- [ ] **Ghost example content** in empty sections
- [ ] **Keyboard shortcuts overlay** (first visit only)

### Tier 3 — Polish
- [ ] **Step transition animations** — slide between steps
- [ ] **Auto-fill staging animation** — progressive field population
- [ ] **Score counter animation** — numbers count up on first load
- [ ] **Focus management** — auto-focus first field on step change
- [ ] **Swipeable tabs** on mobile smart panel

---

## 11. Accessibility Checklist (WCAG 2.2 AA)

- [x] All color combinations meet 4.5:1 contrast ratio
- [x] All interactive elements ≥ 44×44px touch target
- [x] All inputs have associated labels
- [x] Keyboard navigation covers all actions
- [x] Focus indicators visible (2px ring)
- [x] No content conveyed by color alone
- [ ] `aria-live` regions for dynamic score/status updates
- [ ] Screen reader test (NVDA + Chrome, VoiceOver + Safari)
- [ ] All images have alt text
- [ ] Form error messages linked via `aria-describedby`
- [ ] `prefers-reduced-motion` respected
- [ ] `prefers-color-scheme` respected (dark mode auto)

---

*Last updated: April 2026 | Owner: Product & Design*
