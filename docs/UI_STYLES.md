# ResumeForge — UI Style Reference

> Machine-readable style map. Every component, every element, every state.
> Format: `element → tailwind classes` | dark variants | responsive breakpoints | custom classes

---

## Global Custom Classes (globals.css)

```
.input-base        → w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 transition-all duration-150 outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 hover:border-slate-300 | dark:bg-slate-700 dark:border-slate-600 dark:text-slate-100 dark:placeholder:text-slate-400 dark:hover:border-slate-500 dark:focus:ring-indigo-400/30 dark:focus:border-indigo-400

.input-error       → border-red-400 focus:ring-red-400/30 focus:border-red-400 | dark:border-red-500 dark:focus:border-red-500

.label-base        → block text-sm font-medium text-slate-700 mb-1.5 | dark:text-slate-300

.field-error       → mt-1 text-xs text-red-500 flex items-center gap-1 | dark:text-red-400

.btn-primary       → inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm shadow-indigo-600/20 transition-all duration-150 hover:bg-indigo-700 hover:shadow-md hover:shadow-indigo-600/25 active:scale-[0.97] disabled:opacity-50 disabled:cursor-not-allowed

.btn-secondary     → inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition-all duration-150 hover:bg-slate-50 hover:border-slate-300 hover:shadow active:scale-[0.97] | dark:bg-slate-700 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-600 dark:hover:border-slate-500

.btn-ghost         → inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-slate-500 transition-all duration-150 hover:bg-slate-100 hover:text-slate-700 active:scale-[0.97] | dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-slate-200

.btn-danger        → inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-red-500 transition-all duration-150 hover:bg-red-50 hover:text-red-600 active:scale-[0.97] | dark:text-red-400 dark:hover:bg-red-900/30 dark:hover:text-red-300

.btn-success       → inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm shadow-emerald-600/20 transition-all duration-150 hover:bg-emerald-700 active:scale-[0.97] disabled:opacity-50 disabled:cursor-not-allowed

.card              → bg-white rounded-2xl border border-slate-200/80 shadow-sm | dark:bg-slate-800 dark:border-slate-700

.card-hover        → (extends .card) transition-all duration-200 hover:shadow-md hover:border-slate-300 | dark:hover:border-slate-600

.card-interactive  → transition: transform 0.15s ease, box-shadow 0.15s ease; hover: translateY(-2px) shadow(0 8px 24px rgba(0,0,0,0.08))

.card-glass        → bg-white/80 backdrop-blur-xl rounded-2xl border border-white/20 shadow-lg | dark:bg-slate-800/80 dark:border-slate-700/50

.section-title     → text-lg font-semibold text-slate-900 | dark:text-slate-100

.badge             → inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium

.tag-pill          → inline-flex items-center gap-1 bg-indigo-50 text-indigo-700 text-xs font-medium px-2.5 py-1 rounded-full border border-indigo-100 | dark:bg-indigo-900/40 dark:text-indigo-300 dark:border-indigo-800

.empty-state       → text-center py-12 border-2 border-dashed border-slate-200 rounded-2xl text-slate-400 text-sm | dark:border-slate-700 dark:text-slate-500

.info-box          → p-4 rounded-xl bg-indigo-50 border border-indigo-100 | dark:bg-indigo-900/30 dark:border-indigo-800
.warn-box          → p-4 rounded-xl bg-amber-50 border border-amber-100 | dark:bg-amber-900/30 dark:border-amber-800
.success-box       → p-4 rounded-xl bg-emerald-50 border border-emerald-100 | dark:bg-emerald-900/30 dark:border-emerald-800
.error-box         → p-4 rounded-xl bg-red-50 border border-red-100 | dark:bg-red-900/30 dark:border-red-800

.divider           → border-t border-slate-200 | dark:border-slate-700

.step-pill         → flex items-center justify-center w-7 h-7 rounded-full text-xs font-bold bg-slate-100 text-slate-500 | dark:bg-slate-700 dark:text-slate-400
.step-pill.active  → bg-indigo-600 text-white shadow-sm shadow-indigo-600/30
.step-pill.done    → bg-emerald-100 text-emerald-600 | dark:bg-emerald-900/40 dark:text-emerald-400

.text-gradient     → bg-gradient-to-r from-indigo-600 to-violet-600 bg-clip-text text-transparent

.skeleton          → background: linear-gradient(90deg, #f0f0f0 25%, #e0e0e0 50%, #f0f0f0 75%); background-size: 200% 100%; animation: skeleton-shimmer 1.5s infinite; border-radius: 4px | dark: #1e293b → #334155 → #1e293b

.animate-fade-in        → opacity 0→1, 0.25s ease
.animate-fade-in-scale  → opacity+scale(0.95→1), 0.3s ease
.animate-slide-down     → translateY(-8px)→0 + opacity 0→1, 0.2s ease
.animate-slide-up       → translateY(0)→(-8px) + opacity 1→0, 0.25s ease
.animate-pulse-soft     → opacity 1→0.6→1, 2s infinite

@media (prefers-reduced-motion: reduce) → all animation/transition: 0.01ms
```

---

## Page Layout (`app/builder/page.tsx`)

```
root                → h-screen flex overflow-hidden bg-slate-100 | dark:bg-slate-900
  BuilderSidebar    → (see BuilderSidebar section)
  main-area         → flex-1 flex overflow-hidden min-w-0
    form-panel      → flex-1 flex flex-col overflow-hidden bg-white border-r border-slate-200 min-w-0 | dark:bg-slate-800 dark:border-slate-700
    preview-panel   → hidden lg:flex flex-col w-[50vw] shrink-0 bg-slate-50 overflow-hidden | dark:bg-slate-900
```

### Form Panel — internal strips (top → bottom)

```
mobile-topbar       → lg:hidden flex items-center justify-between h-14 px-3 border-b border-slate-200 bg-white | dark:border-slate-700 dark:bg-slate-800
  menu-btn          → btn-ghost p-2
  logo              → w-5 h-5 rounded bg-indigo-600 flex items-center justify-center + text-sm font-semibold text-slate-900 | dark:text-slate-100
  pdf-btn           → btn-success text-xs py-1.5 px-3 gap-1

desktop-utility-bar → hidden lg:flex items-center justify-between h-11 px-3 border-b border-slate-100 bg-white | dark:border-slate-700 dark:bg-slate-800
  nav-section       → flex items-center gap-0.5
    dead-link-btn   → btn-ghost text-xs py-1.5 px-2 gap-1 opacity-50 cursor-not-allowed
    label-xl-only   → hidden xl:inline
  right-tools       → flex items-center gap-1
    icon-btn        → btn-ghost text-xs py-1.5 px-2
    offline-badge   → text-[10px] font-semibold px-2 py-0.5 rounded-full bg-red-100 text-red-600 border border-red-200 | dark:bg-red-900/30 dark:text-red-400 dark:border-red-700

step-stepper        → hidden lg:flex items-center gap-0 border-b border-slate-100 overflow-x-auto scrollbar-none shrink-0 bg-white | dark:border-slate-700 dark:bg-slate-800
  step-tab [active] → flex items-center gap-1.5 px-3 py-2 text-xs font-medium whitespace-nowrap border-b-2 border-indigo-600 text-indigo-600 bg-indigo-50/50 | dark:text-indigo-400 dark:bg-indigo-900/20
  step-tab [done]   → border-transparent text-emerald-600 hover:bg-slate-50 | dark:text-emerald-400 dark:hover:bg-slate-700/50
  step-tab [pending]→ border-transparent text-slate-400 hover:text-slate-600 hover:bg-slate-50 | dark:text-slate-500 dark:hover:text-slate-300 dark:hover:bg-slate-700/50
  step-dot [active] → w-3 h-3 rounded-full bg-indigo-600 | dark:bg-indigo-400
  step-dot [done]   → w-3 h-3 CheckCircle2 icon text-emerald-600 | dark:text-emerald-400
  step-dot [pending]→ w-3 h-3 rounded-full border border-slate-300 | dark:border-slate-600

banner-area         → px-4 pt-2 space-y-2 shrink-0
  success-banner    → flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5 animate-slide-down | dark:border-emerald-700 dark:bg-emerald-900/30
  error-banner      → flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 | dark:border-red-700 dark:bg-red-900/30
  info-banner       → flex items-center justify-between gap-3 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2.5 | dark:border-indigo-700 dark:bg-indigo-900/30
  warn-banner       → flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 | dark:border-amber-700 dark:bg-amber-900/30
  banner-text       → text-xs [color]-700 | dark:[color]-300
  dismiss-btn       → text-slate-400 hover:text-slate-600 | dark:text-slate-500 dark:hover:text-slate-300

form-scroll-area    → flex-1 overflow-y-auto px-4 pb-6
  motion-wrapper    → py-4 (AnimatePresence key=currentStep, x:±30 opacity slide)

mobile-bottom-nav   → lg:hidden flex items-center justify-between h-14 px-3 border-t border-slate-200 bg-white | dark:border-slate-700 dark:bg-slate-800
  back-btn          → btn-ghost text-xs py-2 px-3 gap-1.5 disabled:opacity-30
  progress-dots     → flex items-center gap-1.5
    dot [active]    → w-3 h-3 rounded-full bg-indigo-600
    dot [done]      → w-2 h-2 rounded-full bg-indigo-400
    dot [pending]   → w-2 h-2 rounded-full bg-slate-300 | dark:bg-slate-600
  next-btn          → btn-primary text-xs py-2 px-3 gap-1.5
  preview-btn       → btn-success text-xs py-2 px-3 gap-1.5 (last step only)
```

### Preview Panel — internal strips

```
preview-header      → flex items-center justify-between px-4 py-2.5 border-b border-slate-200 bg-white shrink-0 | dark:border-slate-700 dark:bg-slate-800
  template-dot      → w-3 h-3 rounded-full (inline style: backgroundColor = template.accent)
  template-name     → text-xs font-semibold text-slate-700 | dark:text-slate-300
  live-badge        → text-[10px] text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded-full font-semibold | dark:text-emerald-400 dark:bg-emerald-900/30
  order-btn         → btn-ghost text-xs py-1.5 px-2.5 gap-1.5 border [active: border-indigo-300 bg-indigo-50 text-indigo-700]
  download-btn      → btn-success text-xs py-1.5 px-3 gap-1.5 shrink-0

preview-scroll      → flex-1 overflow-y-auto scrollbar-none
  live-preview      → p-4
  feature-tabs      → px-4 pb-4
```

### Overlays / Modals

```
parsing-overlay     → fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm
  parsing-card      → card p-8 flex flex-col items-center gap-4 animate-fade-in min-w-[260px]
  spinner           → w-10 h-10 text-indigo-600 animate-spin
  stage-item done   → svg checkmark text-emerald-500 w-4 h-4 + text-slate-700 | dark:text-slate-300
  stage-item active → border-2 border-indigo-400 border-t-transparent rounded-full animate-spin w-4 h-4

upload-modal        → fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm
  modal-card        → card p-6 max-w-md w-full animate-fade-in (role=dialog aria-modal)
  dropzone          → border-2 border-dashed rounded-2xl p-8 text-center transition-colors [drag: border-indigo-400 bg-indigo-50]
  file-btn          → btn-primary w-full

mobile-preview      → lg:hidden fixed inset-0 z-50 flex flex-col bg-slate-900/80
  inner-dialog      → flex flex-col flex-1 overflow-hidden (role=dialog aria-modal)
  dialog-header     → flex items-center justify-between px-4 py-3 bg-white border-b | dark:bg-slate-800 dark:border-slate-700
  dialog-scroll     → flex-1 overflow-y-auto bg-slate-100 p-4 | dark:bg-slate-900
  dialog-footer     → bg-white border-t p-4 space-y-2 | dark:bg-slate-800 dark:border-slate-700
```

---

## BuilderSidebar (`components/BuilderSidebar.tsx`)

```
desktop-sidebar     → hidden lg:flex flex-col h-full bg-white border-r border-slate-200 shrink-0 overflow-hidden transition-all duration-200 | dark:bg-slate-800 dark:border-slate-700
  expanded          → w-60
  collapsed         → w-14

sidebar-header      → flex items-center shrink-0 h-14 border-b border-slate-200 | dark:border-slate-700
  expanded          → justify-between px-3
  collapsed         → justify-center px-0
  logo-mark         → w-6 h-6 rounded-md bg-indigo-600 flex items-center justify-center shrink-0 + w-3.5 h-3.5 text-white
  logo-text         → font-bold text-slate-900 text-sm truncate | dark:text-slate-100
  collapse-btn      → btn-ghost p-1.5 shrink-0

template-section    → px-2 py-2 shrink-0
  toggle-btn        → w-full flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 | dark:text-slate-400 dark:hover:bg-slate-800
  grid              → grid grid-cols-2 gap-1.5 mt-2
  template-btn [sel]→ flex items-center gap-1.5 px-2 py-1.5 rounded-lg text-xs font-medium bg-indigo-50 text-indigo-700 border border-indigo-200 | dark:bg-indigo-900/40 dark:text-indigo-300 dark:border-indigo-700
  template-btn      → text-slate-600 hover:bg-slate-50 border border-transparent | dark:text-slate-400 dark:hover:bg-slate-800
  accent-dot        → w-2 h-2 rounded-full (inline style: backgroundColor = template.accent)

quick-actions       → px-2 py-3 space-y-1 shrink-0
  import-btn        → w-full btn-ghost justify-start gap-2.5 text-xs py-2 px-2.5
  pdf-btn           → w-full btn-success justify-start gap-2.5 text-xs py-2 px-2.5
  docx-btn          → w-full btn-secondary justify-start gap-2.5 text-xs py-2 px-2.5
  backup-row        → flex items-center gap-1 pt-1 (collapsed: flex-col items-center)
  backup-btn        → btn-ghost gap-1.5 text-xs py-1.5 px-2 flex-1

save-indicator      → flex items-center gap-1.5 px-2.5 py-1.5 text-[10px] font-medium border-t border-slate-100 | dark:border-slate-700
  saving            → text-amber-500 + pulsing dot w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse
  saved             → text-emerald-600 | dark:text-emerald-400 + CheckCircle2 w-3 h-3

mobile-drawer       → lg:hidden fixed inset-0 z-50 flex
  backdrop          → absolute inset-0 bg-black/40 backdrop-blur-sm
  panel             → relative flex flex-col w-72 max-w-[85vw] h-full bg-white shadow-xl animate-fade-in | dark:bg-slate-800
  panel-header      → flex items-center justify-between h-14 px-4 border-b border-slate-200 | dark:border-slate-700
  section-label     → text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-2 px-2 | dark:text-slate-500
```

---

## LivePreview (`components/LivePreview.tsx`)

```
wrapper             → flex flex-col [className prop]

zoom-bar            → flex items-center justify-between px-1 mb-2
  zoom-btn          → p-1.5 rounded-lg hover:bg-slate-100 disabled:opacity-40 transition-colors | dark:hover:bg-slate-700
  zoom-value        → text-xs text-slate-500 w-10 text-center font-mono | dark:text-slate-400
  reset-btn         → p-1.5 rounded-lg hover:bg-slate-100 transition-colors | dark:hover:bg-slate-700
  page-info         → text-xs text-slate-400 | dark:text-slate-500
  overflow-badge    → text-xs text-amber-600 font-medium | dark:text-amber-400

paper-wrap          → w-full relative px-[16px]
paper-frame         → transition-opacity duration-150 [updating: opacity-70 | idle: opacity-100]
                      inline style: height=A4_H*scale, overflow:hidden, boxShadow: 0 4px 24px rgba(0,0,0,0.12) 0 1px 4px rgba(0,0,0,0.08), borderRadius:2px
inner-a4            → inline style: width=794 height=1123 transform=scale(s) transformOrigin=top left position=absolute top=0 left=0
page-break-line     → inline style: position:absolute height:2px background:rgba(239,68,68,0.6) zIndex:10

overflow-warning    → mx-4 mt-2 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 animate-fade-in | dark:border-amber-800 dark:bg-amber-950/30
caption             → text-center text-[10px] text-slate-400 mt-3 | dark:text-slate-500
```

---

## FeatureTabs (`components/FeatureTabs.tsx`)

```
wrapper             → flex flex-col bg-white rounded-xl border border-slate-200 overflow-hidden | dark:bg-slate-800 dark:border-slate-700
tab-bar             → flex border-b border-slate-200 overflow-x-auto scrollbar-none bg-white | dark:border-slate-700 dark:bg-slate-800
  tab [active]      → flex items-center gap-1.5 px-3 py-2.5 text-xs font-medium border-b-2 border-indigo-600 text-indigo-600 | dark:text-indigo-400
  tab [default]     → border-transparent text-slate-500 hover:text-slate-700 | dark:text-slate-400 dark:hover:text-slate-300
  tab-icon          → w-3.5 h-3.5
tab-panel           → overflow-y-auto max-h-[500px] scrollbar-none
```

---

## ScoreBar (`components/ScoreBar.tsx`)

```
wrapper             → flex items-center gap-3 px-4 py-2 border-b border-slate-100 shrink-0 bg-white | dark:border-slate-700 dark:bg-slate-800
label               → text-[11px] text-slate-500 shrink-0 font-medium | dark:text-slate-400
track               → flex-1 h-1.5 bg-slate-200 rounded-full overflow-hidden | dark:bg-slate-700
fill [≥70]          → h-full rounded-full transition-all duration-500 bg-emerald-500
fill [40-69]        → bg-amber-500
fill [<40]          → bg-red-500
score-text [≥70]    → text-[11px] font-semibold shrink-0 tabular-nums text-emerald-600 | dark:text-emerald-400
score-text [40-69]  → text-amber-600 | dark:text-amber-400
score-text [<40]    → text-red-600 | dark:text-red-400
sr-live             → sr-only (aria-live=polite aria-atomic)
```

---

## CompletenessScore (`components/CompletenessScore.tsx`)

```
wrapper             → px-4 pt-3 pb-2 shrink-0 border-b border-slate-100 | dark:border-slate-700
header              → flex items-center justify-between mb-1.5
label               → text-[10px] font-semibold text-slate-500 uppercase tracking-wider | dark:text-slate-400
score               → text-xs font-bold tabular-nums [color-coded same as ScoreBar]
track               → h-1.5 bg-slate-100 rounded-full overflow-hidden mb-2 | dark:bg-slate-700
failing-chips       → flex flex-wrap gap-1
chip                → text-[10px] px-2 py-0.5 rounded-full bg-slate-100 text-slate-500 hover:bg-indigo-50 hover:text-indigo-600 transition-colors | dark:bg-slate-700 dark:text-slate-400 dark:hover:bg-indigo-900/40 dark:hover:text-indigo-400
```

---

## ATSScorecard (`components/ATSScorecard.tsx`)

```
toggle-btn          → w-full flex items-center justify-between px-4 py-3.5 rounded-2xl border-2 transition-all duration-200 [score-color variants]
  [≥80]             → border-emerald-200 bg-emerald-50 | dark:border-emerald-800 dark:bg-emerald-950/20
  [60-79]           → border-amber-200 bg-amber-50 | dark:border-amber-800 dark:bg-amber-950/20
  [<60]             → border-red-200 bg-red-50 | dark:border-red-800 dark:bg-red-950/20

summary-card        → card p-4
score-ring          → SVG 80×80 donut; stroke-width=8; color: ≥80→#059669, ≥60→#d97706, <60→#dc2626

tab-strip           → flex rounded-xl border border-slate-200 bg-slate-50 p-1 gap-1 | dark:border-slate-700 dark:bg-slate-800
  tab [active]      → flex-1 py-1.5 text-xs font-semibold rounded-lg bg-white text-slate-700 shadow-sm | dark:bg-slate-700 dark:text-slate-200
  tab [default]     → flex-1 py-1.5 text-xs text-slate-500 hover:text-slate-700 | dark:text-slate-400

category-card       → card overflow-hidden
  header-btn        → w-full px-4 py-3 flex items-center gap-3 hover:bg-slate-50 transition-colors text-left | dark:hover:bg-slate-700
  score-track       → h-1.5 bg-slate-100 rounded-full overflow-hidden | dark:bg-slate-700
  score-fill        → color-coded, transition-all duration-500

quick-win [critical]→ bg-red-50 border-red-200 text-red-700 | dark:bg-red-950/20 dark:border-red-800 dark:text-red-400
quick-win [important]→ bg-amber-50 border-amber-200 text-amber-700 | dark versions
quick-win [minor]   → bg-slate-50 border-slate-200 text-slate-600 | dark versions

bullet-row          → flex items-center gap-2 group
  score-badge       → text-[10px] font-bold w-5 h-5 rounded-full flex items-center justify-center
    [≥8]            → bg-emerald-100 text-emerald-700 | dark:bg-emerald-900/30 dark:text-emerald-400
    [5-7]           → bg-amber-100 text-amber-700
    [<5]            → bg-red-100 text-red-700
  tooltip           → invisible group-hover:visible absolute z-10 bg-slate-800 text-white text-xs rounded-lg px-2 py-1 whitespace-nowrap
```

---

## JDAnalysisPanel (`components/JDAnalysisPanel.tsx`)

```
wrapper             → bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden | dark:bg-slate-800 dark:border-slate-700
toggle-btn          → w-full flex items-center justify-between px-5 py-4 hover:bg-slate-50 transition-colors | dark:hover:bg-slate-700/50
expanded-body       → px-5 pb-5 space-y-4 border-t border-slate-100 pt-4 | dark:border-slate-700
textarea            → w-full px-3 py-2.5 border border-slate-200 rounded-xl bg-slate-50 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none | dark:border-slate-600 dark:bg-slate-900 dark:text-slate-300
match-score         → text-3xl font-black [color-coded]
keyword [present]   → tag-pill style bg-emerald-50 text-emerald-700 border-emerald-100
keyword [critical]  → bg-red-50 text-red-700 border-red-100
keyword [important] → bg-amber-50 text-amber-700 border-amber-100
keyword [missing]   → bg-slate-100 text-slate-500
filter-tab [active] → text-xs font-medium px-2.5 py-1 rounded-lg bg-indigo-600 text-white
filter-tab          → text-xs font-medium px-2.5 py-1 rounded-lg text-slate-500 hover:bg-slate-100
```

---

## ResumeHealthPanel (`components/ResumeHealthPanel.tsx`)

```
wrapper             → rounded-2xl border shadow-sm overflow-hidden [grade-bg]
  grade A/B         → bg-emerald-50 border-emerald-200 | dark:bg-emerald-950/20 dark:border-emerald-800
  grade C           → bg-amber-50 border-amber-200 | dark versions
  grade D/F         → bg-red-50 border-red-200 | dark versions

toggle-btn          → w-full flex items-center justify-between px-5 py-4 hover:bg-black/5 | dark:hover:bg-white/5
grade-badge         → text-2xl font-black [GRADE_COLORS]
score-arc           → SVG donut 64×64 same color logic as ATSScorecard

filter-bar          → flex gap-1 p-1 bg-black/5 rounded-lg | dark:bg-white/5
  tab [active]      → flex items-center gap-1 flex-1 justify-center py-1.5 text-xs font-medium rounded-md bg-white shadow-sm | dark:bg-slate-700
  tab               → text-slate-500 hover:text-slate-700

item [error]        → flex items-start gap-3 p-3 rounded-xl bg-white/60 border border-red-200/60 | dark:bg-black/20 dark:border-red-800/40
item [warning]      → border-amber-200/60 | dark:border-amber-800/40
item [ok]           → border-slate-200/60 | dark:border-slate-600/40
item [clickable]    → cursor-pointer hover:bg-white/80 | dark:hover:bg-black/30
item-title          → text-sm font-medium text-slate-700 | dark:text-slate-200
item-desc           → text-xs text-slate-500 | dark:text-slate-400
```

---

## PlainTextExportPanel (`components/PlainTextExportPanel.tsx`)

```
wrapper             → bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden | dark:bg-slate-800 dark:border-slate-700
toggle-btn          → w-full flex items-center justify-between px-5 py-4 hover:bg-slate-50 | dark:hover:bg-slate-700/50
action-bar          → flex gap-2
  copy-btn [idle]   → btn-ghost text-xs
  copy-btn [copied] → bg-emerald-100 text-emerald-700 text-xs rounded-xl px-3 py-2 | dark:bg-emerald-900/30 dark:text-emerald-400
preview-pre         → text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-xl p-4 max-h-64 overflow-y-auto font-mono leading-relaxed whitespace-pre-wrap | dark:text-slate-400 dark:bg-slate-900 dark:border-slate-700
info-box            → bg-blue-50 border border-blue-100 rounded-lg px-3 py-2 | dark:bg-blue-950/30 dark:border-blue-900
```

---

## ShareableResumePanel (`components/ShareableResumePanel.tsx`)

```
wrapper             → space-y-4
device-warning      → flex items-start gap-2 px-3 py-2 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-700 | dark:bg-amber-900/20 dark:border-amber-700 dark:text-amber-300
create-btn          → flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white px-3 py-1.5 rounded-lg text-xs font-medium transition-colors
form-card           → bg-slate-50 rounded-xl border border-slate-200 p-4 space-y-3 | dark:bg-slate-800 dark:border-slate-700
share-card          → bg-white border border-slate-200 rounded-xl p-4 | dark:bg-slate-800 dark:border-slate-700
link-display        → font-mono text-xs bg-slate-100 rounded-lg px-3 py-2 truncate | dark:bg-slate-900
analytics           → flex items-center gap-4 text-xs text-slate-500
info-box            → bg-blue-50 border border-blue-100 rounded-lg px-3 py-2.5 | dark:bg-blue-950/30 dark:border-blue-900
```

---

## FormNavigation (`components/FormNavigation.tsx`)

```
wrapper             → flex items-center justify-between pt-6 mt-6 border-t border-slate-100 | dark:border-slate-700
back-btn            → btn-secondary disabled:opacity-40 disabled:cursor-not-allowed min-w-[90px]
step-counter        → text-xs text-slate-400 tabular-nums | dark:text-slate-500
complete-indicator  → flex items-center gap-2 text-emerald-600 text-sm font-medium min-w-[100px] justify-end | dark:text-emerald-400
next-btn            → btn-primary min-w-[100px]
```

---

## TemplateGate (`components/TemplateGate.tsx`)

```
page                → min-h-screen bg-gradient-to-br from-slate-50 to-indigo-50/40 flex flex-col items-center justify-center px-4 py-10 | dark:from-slate-900 dark:to-indigo-950/20
logo-mark           → w-9 h-9 rounded-xl bg-indigo-600 flex items-center justify-center shadow-md shadow-indigo-600/30
title               → text-2xl font-bold text-slate-900 | dark:text-slate-100
subtitle            → text-slate-500 text-sm mb-8 text-center max-w-sm | dark:text-slate-400

path-grid           → grid grid-cols-1 sm:grid-cols-2 gap-4 w-full max-w-xl mb-8
path-card           → card p-6 flex flex-col gap-4 hover:shadow-lg transition-shadow duration-200 cursor-pointer
  fresh-icon-bg     → w-14 h-14 rounded-2xl bg-indigo-100 flex items-center justify-center | dark:bg-indigo-900/40
  import-icon-bg    → bg-emerald-100 | dark:bg-emerald-900/40
  card-title        → text-lg font-semibold text-slate-900 | dark:text-slate-100
  card-desc         → text-sm text-slate-500 | dark:text-slate-400
  card-meta         → text-xs text-slate-400 | dark:text-slate-500
  fresh-cta         → btn-primary w-full
  import-cta        → btn-success w-full

template-scroll     → flex gap-3 overflow-x-auto pb-2 scrollbar-none px-1
template-thumb      → flex-shrink-0 flex flex-col rounded-xl border-2 overflow-hidden transition-all duration-150 w-28
  [selected]        → border-indigo-600 shadow-md shadow-indigo-600/20
  [default]         → border-slate-200 hover:border-slate-300 | dark:border-slate-700
  thumb-img         → h-20 bg-white overflow-hidden
  thumb-label       → px-2 py-1.5 text-[11px] font-medium text-center text-slate-700 | dark:text-slate-300
  checkmark-overlay → w-5 h-5 rounded-full bg-indigo-600 flex items-center justify-center

backup-link         → text-indigo-500 hover:text-indigo-600 underline underline-offset-2 | dark:text-indigo-400
```

---

## Step Components

### PersonalStep (`components/steps/PersonalStep.tsx`)

```
wrapper             → animate-fade-in
title               → section-title mb-1
description         → text-sm text-slate-500 mb-4 | dark:text-slate-400
photo-section       → mb-5 flex items-center gap-4
  photo-circle      → w-16 h-16 rounded-full bg-slate-200 overflow-hidden | dark:bg-slate-700
  upload-btn        → btn-ghost text-xs gap-1.5
field-grid          → grid grid-cols-1 sm:grid-cols-2 gap-4
label               → label-base
input               → input-base [error: + input-error]
error-msg           → field-error
hint                → mt-1 text-xs text-slate-400 | dark:text-slate-500
footer-info         → mt-5 info-box
```

### ExperienceStep / ProjectsStep (`components/steps/ExperienceStep.tsx`)

```
wrapper             → animate-fade-in space-y-3
ghost-card          → opacity-50 pointer-events-none select-none card p-4 space-y-2

sortable-card       → card p-4 space-y-0
  drag-handle       → cursor-grab active:cursor-grabbing text-slate-300 hover:text-slate-500 p-0.5 touch-none | dark:text-slate-600
  collapsed-header  → flex items-center gap-2 cursor-pointer py-1
    title-text      → text-sm font-semibold text-slate-800 | dark:text-slate-100
    subtitle        → text-xs text-slate-400
    chevron         → w-4 h-4 text-slate-400 ml-auto
  expanded-body     → pt-4 border-t border-slate-100 space-y-4 mt-4 | dark:border-slate-700

field-grid          → grid grid-cols-1 sm:grid-cols-2 gap-4
date-input          → input-base text-sm
present-checkbox    → flex items-center gap-2 text-sm text-slate-600 | dark:text-slate-400
bullet-row          → flex items-center gap-2 group
  bullet-input      → input-base flex-1 text-sm
  enhance-btn       → btn-ghost text-xs py-1 px-2
  remove-btn        → btn-danger p-1
add-bullet-btn      → btn-ghost text-xs gap-1.5 w-full justify-start
card-actions        → flex items-center justify-end gap-2 pt-2 border-t border-slate-100 | dark:border-slate-700
  duplicate-btn     → btn-ghost text-xs gap-1.5
  delete-btn        → btn-danger text-xs gap-1.5
add-entry-btn       → btn-secondary w-full gap-2 mt-2
```

### EducationStep (`components/steps/EducationStep.tsx`)
Same accordion + sortable pattern as ExperienceStep. Field grid adds: School, Degree, Field of Study, GPA, Start Year (DateInput), End Year (DateInput).

### SkillsStep (`components/steps/SkillsStep.tsx`)

```
wrapper             → animate-fade-in
header              → flex items-start justify-between mb-1
  counter           → text-xs text-slate-400 mt-0.5
kbd                 → px-1.5 py-0.5 rounded-md bg-slate-100 text-xs font-mono border border-slate-200 | dark:bg-slate-700 dark:border-slate-600 dark:text-slate-300
categories          → space-y-4
  category-label    → text-xs font-semibold text-slate-600 uppercase tracking-wide mb-1.5 | dark:text-slate-400
```

### SummaryStep (`components/steps/SummaryStep.tsx`)

```
wrapper             → animate-fade-in
textarea            → input-base resize-none leading-relaxed min-h-[140px]
char-bar            → flex items-center gap-3 mt-2
  track             → flex-1 h-1.5 bg-slate-100 rounded-full overflow-hidden | dark:bg-slate-700
  fill [good]       → bg-emerald-500
  fill [ok]         → bg-amber-500
  fill [short]      → bg-red-500
  counter           → text-xs font-medium tabular-nums [color-coded]
hint-text           → mt-1 text-xs text-slate-400 italic | dark:text-slate-500
```

### CertificationsStep / AchievementsStep

```
wrapper             → animate-fade-in
ghost-card          → opacity-50 pointer-events-none select-none card p-4 space-y-1 mb-4
entry-card          → card p-5 space-y-4
  entry-counter     → text-xs font-semibold text-indigo-600 uppercase tracking-wider | dark:text-indigo-400
  field-grid        → grid grid-cols-1 sm:grid-cols-2 gap-4
  remove-btn        → btn-danger ml-auto
add-btn             → btn-secondary w-full gap-2 mt-3
```

---

## SkillTagInput (`components/ui/SkillTagInput.tsx`)

```
container           → min-h-[42px] w-full rounded-xl border border-slate-200 bg-white px-3 py-2 flex flex-wrap gap-1.5 items-center focus-within:ring-2 focus-within:ring-indigo-500/30 focus-within:border-indigo-500 transition-all | dark:border-slate-600 dark:bg-slate-700 dark:focus-within:border-indigo-400
tag                 → inline-flex items-center gap-1 bg-slate-100 text-slate-600 text-xs font-medium px-2.5 py-1 rounded-full | dark:bg-slate-600 dark:text-slate-200
tag-remove          → text-slate-400 hover:text-slate-600 transition-colors | dark:text-slate-400 dark:hover:text-slate-200
input               → flex-1 min-w-[100px] text-sm outline-none bg-transparent placeholder:text-slate-400 text-slate-900 py-0.5 | dark:text-slate-100 dark:placeholder:text-slate-500

dropdown            → absolute z-10 mt-1 bg-white border border-slate-200 rounded-xl shadow-lg py-1 | dark:bg-slate-700 dark:border-slate-600
suggestion-item     → flex items-center gap-2.5 px-3 py-2 cursor-pointer text-sm hover:bg-slate-50 | dark:hover:bg-slate-600
  dot [languages]   → w-2 h-2 rounded-full bg-violet-500
  dot [frameworks]  → bg-blue-500
  dot [databases]   → bg-emerald-500
  dot [cloud]       → bg-sky-500
  dot [tools]       → bg-amber-500
category-banner     → bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 text-xs text-amber-600 | dark:bg-amber-900/30 dark:border-amber-700 dark:text-amber-400
```

---

## Color System

```
Primary     indigo-600  #4F46E5  — CTA buttons, active states, focus rings
Success     emerald-600 #059669  — completed, saved, positive feedback
Warning     amber-500   #F59E0B  — suggestions, auto-fill, overflow
Error       red-500     #EF4444  — required fields, parse errors
Info        sky-500     #0EA5E9  — hints, tips

bg-light    slate-50    #F8FAFC
bg-dark     slate-900   #0F172A
surface     white / slate-800
border      slate-200 / slate-700
text-1      slate-900 / slate-100
text-2      slate-600 / slate-400  (labels)
text-muted  slate-400 / slate-500  (hints)
```

## Spacing Scale in Use

```
gap-1    4px   — tight inline
gap-1.5  6px   — chip row, icon+text
gap-2    8px   — most icon+text combos
gap-2.5  10px  — sidebar nav items
gap-3    12px  — field groups
gap-4    16px  — card internals
gap-5    20px  — section spacing
px-2.5   10px  — sidebar buttons
px-3     12px  — tabs, small cards
px-4     16px  — panels, form area
px-5     20px  — large panel headers
py-2     8px   — compact rows
py-2.5   10px  — inputs, tab bar
py-3.5   14px  — toggle buttons
p-4      16px  — card padding
p-5/6    20-24px — modal, wide cards
```

## Typography Scale in Use

```
text-[10px]  10px  — badges, counts, sr labels
text-xs      12px  — hints, metadata, chips, tab bar
text-sm      14px  — body, form labels, card text
text-base    16px  — (rarely used)
text-lg      18px  — section-title
text-2xl     24px  — TemplateGate heading, health grade
font-medium  500   — labels, secondary actions
font-semibold 600  — headings, active nav, buttons
font-bold    700   — logo, strong headings
font-black   900   — health grade letter
```

---

*Generated: April 2026 | For AI consumption — describes every component's CSS in the ResumeForge frontend*
