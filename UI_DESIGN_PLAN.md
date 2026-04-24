# ResumeForge — UI/UX Design Plan (v3)
> **Goal**: The cleanest, fastest resume builder on any screen — phone to 4K.  
> **Principle**: One focused view at a time. Navigation that never gets in the way.  
> **North star**: A first-time user on a phone completes a full resume in under 10 minutes without reading docs.  
> **v3 addition**: Every interaction feels *alive*. The app celebrates progress, recovers gracefully, and earns trust through polish.

---

## What Changed from v2 → v3

| v2 Gap | v3 Fix |
|--------|--------|
| Tiers 1–3 covered behavior, not feel | Added Tier 4 (Visual Polish) + Tier 5 (Delight) |
| ARIA mentioned but not specced | Full ARIA attribute map per component |
| No micro-animations spec | Frame-by-frame animation spec per interaction |
| Sticky mobile bottom nav not implemented | Fully specced with progress dots |
| Forms look generic | Floating labels, filled-state, auto-fill highlight |
| No real-time feedback while editing | Live score bar updates as user types |
| User doesn't know if data is saved | Auto-save indicator in sidebar footer |
| Landing page weak | Full redesign spec in Section 10 |
| No recovery path when errors occur | Error states specced for every failure mode |
| Empty sections feel broken | Ghost examples in every empty section |
| No sense of accomplishment | Step completion micro-reward animation |

---

## 1. Core Design Direction

### Architecture — Three-Zone Layout

```
┌──────────┬─────────────────────────────┬────────────────────────────┐
│          │                             │                            │
│ SIDEBAR  │   FORM AREA                 │  PREVIEW AREA              │
│ (240px)  │   (flex 1, min 360px)       │  (420px)                   │
│          │                             │                            │
│ [Logo]   │  ┌─────────────────────┐   │  ┌──────────────────────┐  │
│          │  │  Step 3: Experience  │   │  │ [Modern ▼] [Order]   │  │
│ ─────    │  │                     │   │  │ [↓ PDF]  [DOCX]      │  │
│ Steps:   │  │  [ form fields ]    │   │  └──────────────────────┘  │
│ ✓ 1      │  │                     │   │                            │
│ ✓ 2      │  │  [ + Add entry ]    │   │  ┌──────────────────────┐  │
│ ◉ 3      │  │                     │   │  │  Live Preview        │  │
│ ○ 4      │  └─────────────────────┘   │  │  (A4 paper card)     │  │
│ ○ 5      │                            │  │                      │  │
│ ○ 6      │  [ ← Back ] [ Next → ]     │  └──────────────────────┘  │
│ ○ 7      │                            │                            │
│ ○ 8      │                            │  ┌──────────────────────┐  │
│ ○ 9      │                            │  │ Score│ATS│JD│Health  │  │
│ ─────    │                            │  │ ─────────────────    │  │
│ [Import] │                            │  │ [tab content]        │  │
│ [↓ PDF]  │                            │  └──────────────────────┘  │
│ [⚙ Dark] │                            │                            │
│          │                            │  ── Auto-saved 2s ago ──   │
└──────────┴────────────────────────────┴────────────────────────────┘
```

**Sidebar**: collapsible 240px ↔ 56px icon-only rail  
**Form**: flex-1, scrollable, sticky Back/Next at bottom on mobile  
**Preview**: 420px fixed, scrollable, sticky header with template + download

---

## 2. Layout — Responsive Breakpoints

| Zone | Mobile (<640px) | Tablet (640–1279px) | Desktop (≥1280px) |
|------|----------------|---------------------|-------------------|
| Sidebar | Full-screen overlay drawer | Overlay drawer from [☰] | Fixed left (240px↔56px) |
| Form | Full screen, sticky bottom nav | Full width, sticky bottom nav | Center column |
| Preview | Full-screen modal (eye button) | Full-screen modal | Right panel (420px) |
| Feature tabs | Floating drawer (chart button) | Floating drawer | Fixed below preview |
| Templates | Bottom sheet | Bottom sheet | Sidebar + preview dropdown |
| Download | Topbar icon | Topbar button | Sidebar + preview bar |
| Step nav | Sidebar drawer | Bottom progress dots | Sidebar list |

### 2.1 Desktop (≥1280px) — Three-Zone

Sidebar fixed left. Form center. Preview right.  
Sidebar collapse shortcut: `[` and `]` keys.  
Collapse animation: `transition-all duration-200 ease-in-out`.

### 2.2 Tablet (640–1279px) — Two-Zone + Overlay

```
┌─────────────────────────────────────┐
│  [☰]  Step 3: Experience    [↓ PDF] │   ← Compact topbar (56px)
├─────────────────────────────────────┤
│                                     │
│    FORM AREA (full width)           │
│    [ form fields ]                  │
│    [ + Add entry ]                  │
│                                     │
├─────────────────────────────────────┤
│  [← Back]  ●●●●○○○○○  [Next →]     │   ← Sticky bottom nav (56px)
└─────────────────────────────────────┘
         ↗ floating [📊] opens feature tabs drawer
         ↗ floating [👁] opens preview modal
```

### 2.3 Mobile (<640px) — Single Zone

Same as tablet but:
- Logo hidden in topbar (more space for step name)
- Preview floating button in bottom nav row, right side
- Bottom nav: `[← Back]  ●●●●○○○○○  [👁 Preview]  [Next →]`

### 2.4 Sidebar — Collapsible Spec

```
Expanded (240px):           Collapsed (56px):
┌──────────────────────┐    ┌──────┐
│ [🔷] ResumeForge [←] │    │ [🔷] │
│ ─────────────────── │    │ [←→] │
│ ✓ Personal          │    │  ✓   │
│ ✓ Summary           │    │  ✓   │
│ ◉ Experience   3    │    │  ◉   │
│ ○ Education         │    │  ○   │
│ ○ Skills       12   │    │  ○   │
│ ○ Projects          │    │  ○   │
│ ○ Certifications    │    │  ○   │
│ ○ Achievements      │    │  ○   │
│ ○ Custom            │    │  ○   │
│ ─────────────────── │    │ ─── │
│ [⬆ Templates ▾]     │    │ [⬆] │
│ ┌────┐ ┌────┐        │    │     │
│ │Mod.│ │Cls.│        │    │     │
│ └────┘ └────┘        │    │     │
│ ─────────────────── │    │ ─── │
│ [⬆ Import]          │    │ [⬆] │
│ [↓ PDF]             │    │ [↓] │
│ [📄 DOCX]           │    │[📄] │
│ [💾 Backup]  [📂]   │    │[💾] │
│ ─────────────────── │    │ ─── │
│ Auto-saved 2s ago   │    │ ✓s  │
└──────────────────────┘    └──────┘
```

Collapsed state: all buttons show `title` tooltips on hover.  
Auto-save indicator: shown at the very bottom of sidebar.

---

## 3. Sidebar — Detailed Spec

### 3.1 Step Navigation

```tsx
// Each step item
<button
  aria-current={isActive ? "step" : undefined}
  className={`flex items-center gap-2.5 w-full px-2.5 py-2 rounded-lg
              text-sm transition-all duration-150
              ${isActive ? "bg-indigo-50 text-indigo-700 font-semibold" : "hover:bg-slate-50"}`}
>
  <StepIcon status={status} />        // ✓ (emerald) | ◉ (indigo dot) | ○ (muted)
  {!collapsed && <span className="flex-1 text-left">{name}</span>}
  {!collapsed && count && <Badge>{count}</Badge>}
</button>
```

Clicking any step jumps directly — no forced linear flow.

### 3.2 Template Picker (Inline in Sidebar)

Click "Templates" → accordion expands a 2-col grid inline:
```
[Templates ▲]
┌────────────┐ ┌────────────┐
│ ◉ Modern   │ │   Classic  │
└────────────┘ └────────────┘
┌────────────┐ ┌────────────┐
│   Minimal  │ │   Bold     │
└────────────┘ └────────────┘
... (scroll within sidebar)
```

On mobile drawer: same grid, full width, larger tap targets (48px min height).

### 3.3 Auto-Save Indicator

```
Saving…        →   ● Saving…        (pulsing indigo dot)
Saved 2s ago   →   ✓ Saved 2s ago   (static emerald check)
Unsaved changes →  ⚠ Unsaved        (amber warning)
```

Shown at the bottom of the sidebar (below actions). On collapsed: show only the icon.

---

## 4. Form Area — Component Specs

### 4.1 Step Title Bar

```
┌──────────────────────────────────────────────────────┐
│  💼  Work Experience                                  │
│      Add your jobs, internships, and roles            │
│                                   [+ Add Entry]       │
└──────────────────────────────────────────────────────┘
```

Primary action button always visible in title bar — never buried below content.

### 4.2 Input Field States

Every input has 5 visual states:

```
Default:    border-slate-200  bg-white
Focus:      border-indigo-500  ring-2 ring-indigo-500/20
Filled:     border-slate-300  bg-slate-50/50
Error:      border-red-400    ring-2 ring-red-400/20  + error message below
Auto-filled: border-amber-300  bg-amber-50/30  + "Auto-filled · verify" hint below
```

All inputs `min-h-[44px]` — WCAG touch target requirement.

### 4.3 Floating Labels (for text inputs)

```
Unfocused + empty:   [          placeholder text          ]
Focused / filled:    [ label ↑ (animated to top-left)    ]
                     [  user's value                      ]
```

Use CSS transform animation: `translateY(-0.75rem) scale(0.85)`.  
Only applies to single-line text inputs and selects — NOT textareas.

### 4.4 Experience / Project Cards — Accordion

**Collapsed** (all entries except active):
```
┌─────────────────────────────────────────────────────────┐
│ ≡  Software Engineer @ Google · Jan 2022 – Dec 2023 [↓] │
└─────────────────────────────────────────────────────────┘
```

**Expanded** (currently editing):
```
┌─────────────────────────────────────────────────────────┐
│ ≡  Software Engineer @ Google · Jan 2022 – Dec 2023 [↑] │
├─────────────────────────────────────────────────────────┤
│  Job Title _______________  Company _________________   │
│  Location ________________  [Start Date] – [End Date]   │
│                                        ☐ Currently here │
│                                                         │
│  Bullets:                                               │
│  • ________________________________ [✦ Enhance] [×]    │
│  • ________________________________ [✦ Enhance] [×]    │
│  [+ Add bullet]                                         │
│                                                         │
│                              [Duplicate] [Delete entry] │
└─────────────────────────────────────────────────────────┘
```

Behavior:
- First entry auto-expanded on load
- Adding a new entry: auto-expands it, collapses the previous
- Collapsing all: show "+ Add first entry" ghost card
- Drag handle `≡` visible on hover/touch for reordering

### 4.5 Skills — Tag Chip Input with Autocomplete

```
Languages:  [Python ×][TypeScript ×][Go ×][ + add language... ▾ ]
                                                ↓ (on 2+ chars)
                                          ┌──────────────────┐
                                          │ ◉ Java           │
                                          │   Ruby           │
                                          │   Rust           │
                                          │   Kotlin         │
                                          └──────────────────┘
```

Behavior:
- Type 2+ chars → fuzzy dropdown from tech database (existing `keywordDB.ts`)
- `Enter` or click → adds chip, clears input
- `Backspace` on empty input → removes last chip
- Chips draggable to reorder within a category
- Each chip: `[label ×]` — `×` removes on click, right-swipe on mobile
- Duplicate chip: gently shakes and ignores

### 4.6 Step Transition Animations

```
Next step:  current slides LEFT out, new slides in from RIGHT
Prev step:  current slides RIGHT out, new slides in from LEFT
Jump:       fade out + fade in (no directional slide — avoids confusion)
```

Use `framer-motion` `AnimatePresence` with `initial`, `animate`, `exit`:
```tsx
variants={{
  initial: { x: direction > 0 ? 40 : -40, opacity: 0 },
  animate: { x: 0, opacity: 1 },
  exit:    { x: direction > 0 ? -40 : 40, opacity: 0 },
}}
transition={{ duration: 0.18, ease: "easeOut" }}
```

`prefers-reduced-motion`: skip all transitions, instant swap.

### 4.7 Sticky Mobile Bottom Navigation

Always visible on mobile/tablet, never inside the scroll area:
```
┌──────────────────────────────────────────────────────────┐
│  [← Back]    ●●●●○○○○○    [👁 Preview]    [Next →]      │
└──────────────────────────────────────────────────────────┘
```

Progress dots: filled indigo = completed, filled indigo (larger) = active, empty = pending.  
Preview button: opens full-screen preview modal.  
Height: 56px. Border-top. `z-20`. No shadow overlap issues with forms.

---

## 5. Live Preview Area (Desktop Right Panel)

### 5.1 Preview Header (Sticky)

```
┌──────────────────────────────────────────────────────────┐
│  ● Modern Template    [Live]   [Order]  [Modern ▼]  [↓PDF]│
└──────────────────────────────────────────────────────────┘
```

- Accent dot = template color
- `[Live]` badge pulses green when store updates
- `[Order]` opens section-reorder popover
- `[Modern ▼]` = TemplateSwitcher dropdown
- `[↓PDF]` = always accessible download

### 5.2 Template Switch Animation

When user switches template:  
Preview card fades out (100ms) → fades back in (150ms).  
Loading skeleton shown during re-render.

### 5.3 Feature Tabs

```
┌─────────────────────────────────────────────────────────┐
│  Score  │  ATS  │  JD Match  │  Health  │  Export       │
├─────────────────────────────────────────────────────────┤
│                                                          │
│  [Active tab content — max-h-[500px], scrollable]       │
│                                                          │
└─────────────────────────────────────────────────────────┘
```

Tab bar: horizontal scroll on overflow, `scrollbar-none`.  
Active tab: `border-b-2 border-indigo-600`.  
Tab content: `overflow-y-auto max-h-[500px] scrollbar-none`.

---

## 6. Real-Time Feedback — Live Score Bar

A thin progress bar lives at the very top of the form area (below the utility bar):

```
┌──────────────────────────────────────────────────────────┐
│  Resume strength: ████████████░░░░░  68%   [↑ Improve]  │
└──────────────────────────────────────────────────────────┘
```

- Updates in real-time as user fills fields (debounced 500ms)
- Color: red (<40%) → amber (40–70%) → emerald (≥70%)
- `[↑ Improve]` jumps to the Health tab
- On mobile: compact version — just the colored bar, no text (tapping it opens feature tabs)
- **Does NOT replace CompletenessScore** — this is a quick glance bar; full breakdown is in the Score tab

---

## 7. Empty Section Ghost States

Every section when empty shows a faded ghost example so users know exactly what to enter:

### Experience (empty):
```
┌ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ┐
  Software Engineer @ Google · Jan 2022 – Dec 2023
│ • Built REST APIs handling 10M requests/day              │
  • Reduced server costs by 40% via caching strategy
└ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ┘
              [ + Add your first experience ]
```

Ghost styling: `opacity-40 pointer-events-none select-none`.  
Ghost disappears the moment user adds a real entry.

### Skills (empty):
```
[ Python × ]  [ TypeScript × ]  [ Go × ]   ← ghost chips, same opacity
[ + Add your first skill ]
```

### Projects / Education / Certifications: same pattern, domain-appropriate example content.

---

## 8. Micro-Animations & Visual Polish

### 8.1 Interaction Animations

| Interaction | Animation |
|-------------|-----------|
| Button click | Scale 0.97 → 1.0, 80ms |
| Button hover | `translateY(-1px)`, shadow lifts |
| Card hover | `translateY(-2px)`, shadow deepens |
| Step completed | Icon morphs ○ → ✓ with spring scale (0.5 → 1.3 → 1.0) |
| Chip added | Scale 0 → 1 with spring |
| Chip removed | Scale 1 → 0, width collapses |
| Banner appears | `slideDown` from `translateY(-8px)` + `opacity: 0` |
| Banner dismissed | `slideUp` + `opacity: 0` |
| Accordion expand | Height animates from 0, `ease-out 200ms` |
| Score bar update | Number and bar width transition `500ms ease` |
| Mobile drawer open | Slide in from left `300ms ease-out` |
| Modal appear | Scale 0.95 → 1.0 + fade, `150ms` |

### 8.2 Skeleton Loaders

Show on:
- LivePreview while template re-renders after switch
- Feature tab content on first open
- Parse/fill animation already exists — keep it

```tsx
// Skeleton line component
<div className="h-3 rounded-full bg-slate-200 dark:bg-slate-700 animate-pulse" style={{ width }} />
```

### 8.3 Step Completion Micro-Reward

When a step is marked complete (first time only):
- Sidebar icon animates: ○ → ✓ with a brief emerald glow pulse
- Toast: `"Personal info complete ✓"` — 2 seconds, bottom-left
- No confetti, no sound — subtle but satisfying

### 8.4 Hover States (currently missing)

```css
.btn-primary:hover   → translateY(-1px), shadow-md
.btn-secondary:hover → translateY(-1px), border-indigo-300
.card:hover          → translateY(-2px), shadow-lg (only on clickable cards)
.input:focus         → ring-2 ring-indigo-500/20, border-indigo-500
```

---

## 9. Accessibility — ARIA Attribute Map

Every interactive component must have the correct ARIA attributes:

### Sidebar
```tsx
<nav role="navigation" aria-label="Resume builder steps">
  <button aria-expanded={!collapsed} aria-label="Collapse sidebar">
  <button aria-current="step" (on active step only)>
  <button aria-label="Templates" aria-expanded={showTemplates}>
```

### Mobile Drawer
```tsx
<div role="dialog" aria-modal="true" aria-label="Navigation menu">
  // Focus trap: Tab cycles only within drawer while open
  // Escape → closes drawer
  // First focus: the close [×] button
```

### Feature Tabs
```tsx
<div role="tablist" aria-label="Resume analysis">
  <button role="tab" aria-selected={isActive} aria-controls={`tab-${id}`}>
  <div role="tabpanel" id={`tab-${id}`} aria-labelledby={`tab-btn-${id}`}>
```

### Accordion Cards
```tsx
<button aria-expanded={isOpen} aria-controls={`entry-${id}`}>
<div id={`entry-${id}`} aria-labelledby={`entry-btn-${id}`} hidden={!isOpen}>
```

### Live Score Bar
```tsx
<div role="progressbar" aria-valuenow={score} aria-valuemin={0} aria-valuemax={100}
     aria-label="Resume strength">
// When score changes:
<div aria-live="polite" aria-atomic="true">{score}% resume strength</div>
```

### Banners / Notifications
```tsx
<div role="alert" aria-live="assertive">  // errors
<div role="status" aria-live="polite">    // success/info
```

### Focus Management
- Drawer open: focus moves to first interactive element inside drawer
- Drawer close: focus returns to the `[☰]` trigger button
- Modal open: focus moves to modal title or first action
- Modal close: focus returns to trigger
- Step change: focus moves to the new step's first input

### Motion
```css
@media (prefers-reduced-motion: reduce) {
  * { animation-duration: 0.01ms !important; transition-duration: 0.01ms !important; }
}
```

### Contrast (WCAG 2.2 AA minimum 4.5:1 for normal text, 3:1 for large)
- `text-slate-700` on `bg-white`: 8.3:1 ✓
- `text-indigo-600` on `bg-white`: 5.9:1 ✓
- `text-slate-400` on `bg-white`: 3.2:1 — only use for non-essential hints
- Disabled state: `opacity-50` minimum (never lower)

---

## 10. Welcome / Onboarding Screen

Replaces the current TemplateGate. Two paths, one decision:

```
┌────────────────────────────────────────────────────────────┐
│                                                             │
│   [🔷]  ResumeForge                                         │
│   Professional resumes — faster than Word, smarter than    │
│   plain text.                                               │
│                                                             │
│   ┌────────────────────────┐  ┌────────────────────────┐   │
│   │   ✏  Start Fresh       │  │  ⬆  Import Resume      │   │
│   │                        │  │                        │   │
│   │  Guided form.          │  │  Upload PDF or DOCX.   │   │
│   │  Takes ~8 minutes.     │  │  Auto-fills in 15s.    │   │
│   │                        │  │                        │   │
│   │  [ Start Building ]    │  │  [ Choose file ]       │   │
│   └────────────────────────┘  └────────────────────────┘   │
│                                   or drag here to upload    │
│                                                             │
│   ─────────────────────────────────────────────────────    │
│                                                             │
│   Choose your starting template:                           │
│   ┌──────┐ ┌──────┐ ┌──────┐ ┌──────┐  (horizontal scroll)│
│   │Mod.  │ │Class.│ │Min.  │ │Bold  │  ← colored accent   │
│   └──────┘ └──────┘ └──────┘ └──────┘     dots + name     │
│                                                             │
│   Already have a draft?   [ Load backup → ]                │
│                                                             │
└────────────────────────────────────────────────────────────┘
```

Behavior:
- Template preview row is a horizontal scroll — default selects the current template
- "Start Building" → goes directly to Step 1 with selected template
- "Choose file" → opens upload modal → after parse → Step 1 with auto-filled data
- "Load backup" → opens JSON import → Step 1 restored
- No login, no email — zero friction

---

## 11. Error Recovery UX

Every failure has a clear next action — no dead ends:

| Error | What user sees | Primary action |
|-------|---------------|----------------|
| PDF backend down | Amber banner: "Server waking up (30s)" + countdown | Auto-retry / manual retry |
| PDF timeout | Same as above + show "Use plain text export" after 2 fails | Open Export tab |
| Parse failed | Red banner: reason + suggestion | Try again / Start fresh |
| JSON import invalid | Red banner: "Not a valid backup file" | Dismiss |
| No internet | Offline badge in header + disable download buttons | Show what still works locally |

Offline detection:
```tsx
useEffect(() => {
  const setOnline  = () => setIsOnline(true);
  const setOffline = () => setIsOnline(false);
  window.addEventListener("online",  setOnline);
  window.addEventListener("offline", setOffline);
  return () => { window.removeEventListener("online", setOnline); window.removeEventListener("offline", setOffline); };
}, []);
```

---

## 12. Design System

### Colors
```
Primary:    Indigo 600  #4F46E5  — actions, active states, focus rings
Success:    Emerald 600 #059669  — completed steps, saved, positive
Warning:    Amber 500   #F59E0B  — low confidence, suggestions, auto-fill
Error:      Red 500     #EF4444  — required fields, parse errors
Info:       Sky 500     #0EA5E9  — informational hints, tips

Surface:    White       #FFFFFF  — cards, inputs
Background: Slate 50    #F8FAFC  — page bg (light)
Sidebar:    White (light) / Slate 800 (dark)
Border:     Slate 200   #E2E8F0
Text:       Slate 900   #0F172A
Text-2:     Slate 600   #475569  (labels, secondary)
Muted:      Slate 400   #94A3B8  (hints — never essential content)
```

Dark mode: all surfaces invert on Slate scale. Accent colors lighten by one step.

### Typography
```
H1:    20px / Semibold  — step titles
H2:    18px / Semibold  — card section headers
Body:  14px / Regular   — form labels, body text
Small: 12px / Regular   — hints, metadata, badges
Micro: 10px / Medium    — status pills, counts
Font:  Inter (system-ui fallback)
```

### Spacing
```
Page padding:  px-4 (mobile) → px-6 (tablet) → sidebar-aware (desktop)
Cards:         p-4
Field groups:  gap-4
Fields:        gap-3
Inline:        gap-2
Tight:         gap-1
```

### Radius & Shadow
```
Buttons:      rounded-xl  (12px)
Cards:        rounded-2xl (16px)
Inputs:       rounded-xl  (12px)
Chips:        rounded-full
Sidebar:      no outer radius; rounded-xl for nav items

Shadow-sm:    card at rest (0 1px 2px rgba(0,0,0,0.06))
Shadow-md:    hover state, dropdowns
Shadow-lg:    modals, mobile drawers
Shadow-indigo: download button (shadow-indigo-600/30)
```

### Interactive Targets (Accessibility)
- All buttons/links: `min-h-[44px] min-w-[44px]` on mobile
- All inputs: `min-h-[44px]`
- Chip remove `×`: `w-4 h-4` click target, but touchable area padded to 44px
- Sidebar collapsed icons: `w-14 h-10` tap area

---

## 13. Keyboard Navigation

```
Ctrl/Cmd + Z       → Undo
Ctrl/Cmd + Y       → Redo
Ctrl/Cmd + Enter   → Next step
Ctrl/Cmd + ←       → Previous step
Ctrl/Cmd + P       → Download PDF
Ctrl/Cmd + D       → Toggle dark mode
Ctrl/Cmd + K       → Command palette (jump anywhere)
Escape             → Close any open drawer / modal / dropdown
[                  → Collapse sidebar
]                  → Expand sidebar
Tab                → Cycle form fields (native browser)
Shift + Tab        → Reverse cycle
```

Command palette (Ctrl+K):
```
┌────────────────────────────────────────┐
│  🔍 Jump to…                           │
├────────────────────────────────────────┤
│  → Step 1: Personal                    │
│  → Step 3: Experience                  │
│  → Download PDF                        │
│  → Switch template: Modern             │
│  → Open JD Match tab                  │
└────────────────────────────────────────┘
```

---

## 14. Implementation Priority (Revised)

### Tier 1 — Foundation ✅ Done
- [x] Collapsible sidebar with step navigation (240px ↔ 56px)
- [x] Template picker in sidebar (inline 2-col grid)
- [x] Mobile: full-screen drawer from [☰]
- [x] Feature tabs panel (Score | ATS | JD Match | Health | Export)
- [x] 3-zone layout in page.tsx

### Tier 1 Remaining
- [ ] Sticky mobile bottom nav (Back | dots | Preview | Next)
- [ ] Auto-save indicator in sidebar footer

### Tier 2 — Core UX
- [ ] Accordion experience/project cards (expand one at a time)
- [ ] Tag chip skills input with autocomplete (keywordDB.ts)
- [ ] Step transition animations (slide left/right with direction)
- [ ] Live score bar below utility bar (debounced, color-coded)
- [ ] Welcome/onboarding screen (Start Fresh vs Import + template row)
- [ ] Floating labels on text inputs

### Tier 3 — Polish
- [ ] Ghost example content in all empty sections
- [ ] Step completion micro-reward (icon spring + toast)
- [ ] Skeleton loaders (preview template switch, tab first open)
- [ ] Hover lift animations on cards and buttons
- [ ] Offline detection badge + graceful degradation
- [ ] Error recovery UX (all failure modes)

### Tier 4 — Accessibility Hardening
- [ ] Full ARIA attribute map (role, aria-expanded, aria-current, aria-live)
- [ ] Focus trap in mobile drawer and all modals
- [ ] Focus return on close (drawer → [☰] trigger)
- [ ] `prefers-reduced-motion` wired to Framer Motion globally
- [ ] `prefers-color-scheme` auto dark mode (already via Tailwind)
- [ ] All interactive targets ≥ 44×44px (audit every component)
- [ ] Keyboard shortcut: `[` `]` for sidebar, `Esc` for all overlays

### Tier 5 — Delight
- [ ] Chip add/remove spring animation
- [ ] Step complete emerald glow pulse on sidebar icon
- [ ] Template switch preview fade (100ms out → 150ms in)
- [ ] Command palette (Ctrl+K)
- [ ] Keyboard shortcut overlay (shown once on first visit)
- [ ] `[Live]` badge pulse when preview updates

---

*Last updated: April 2026 | v3 — Polish-first, ARIA-complete, mobile-native redesign*
