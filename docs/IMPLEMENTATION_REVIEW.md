# ResumeForge — Implementation Review
> Generated: April 2026 | Reviewer: Code Analysis Agent

---

## Executive Summary

ResumeForge is a well-structured Next.js 14 resume builder with a clean Zustand store, good UX patterns, and a thoughtful feature set (ATS scoring, JD matching, live preview, undo/redo, shareable links). The codebase is actively maintained and the component architecture is sensible. Tailwind utility classes are used consistently and the design system is coherent.

However, the review found **17 distinct bugs or logic errors**, **9 performance issues**, **14 accessibility gaps**, and **11 code quality problems**. The most critical issues are: (1) the `handleGenerate` PDF function contains a stale closure bug that causes infinite auto-retry loops, (2) the shareable resume feature is fundamentally broken for cross-device sharing (shared links stored in `localStorage` only work on the originating device), (3) the `SkillsStep.handleSuggest` function applies two sequential store updates that can produce stale-state race conditions, (4) all icon-only buttons lack `aria-label` attributes, and (5) modals lack focus traps and keyboard escape handling in multiple places.

The overall code quality is **B+** — production-ready for a solo/small-team project, but needs several important fixes before wider deployment. Priority should be: fix the PDF retry loop, then the accessibility gaps across buttons and modals, then the skills race condition, then performance optimizations.

---

## Critical Bugs (Fix Immediately)

### BUG-01 — Infinite auto-retry loop in `handleGenerate`
**File:** `frontend/app/builder/page.tsx`, lines 370–426

**Problem:** `handleGenerate` is defined with `useCallback` but its dependency array (line 426) omits `retryCount` while still reading it on line 415 (`setRetryCount((r) => r + 1)`). More critically, `startRetryCountdown` on line 415 passes `handleGenerate` itself as the `onFire` callback. Since `handleGenerate` is memoized at a stale reference, when the timer fires it calls the stale version, which uses the stale `retryTimerRef` state. In practice, every timeout triggers a new countdown which fires again, creating an infinite retry loop. The `eslint-disable-next-line react-hooks/exhaustive-deps` comment on line 425 suppresses the warning that would reveal this.

**Fix:**
```tsx
// Replace the startRetryCountdown call in handleGenerate with a ref-based trigger:
const generateRef = useRef<() => void>();
generateRef.current = handleGenerate;

// In startRetryCountdown's onFire:
startRetryCountdown(3, () => {
  setError(null);
  generateRef.current?.();
});

// Remove the eslint-disable comment and add all deps:
}, [resume, template, setError, setGenerating, pdfFailCount, startRetryCountdown]);
```
Also add a max-retry guard: if `retryCount >= 3`, stop auto-retrying and show the manual retry button instead.

---

### BUG-02 — Skills race condition in `handleSuggest`
**File:** `frontend/components/steps/SkillsStep.tsx`, lines 35–36

**Problem:** `handleSuggest` calls `setSkillCategory(sourceCategory, ...)` then immediately calls `setSkillCategory(targetCategory, ...)`. Each call triggers a Zustand `set()` based on the state it sees at that moment. Because Zustand batches updates but each call reads `s.resume.skills` independently, the second `set` may clobber the first if React flushes them separately, or the intermediate state may momentarily show the skill in neither category.

**Fix:** Replace the two sequential calls with a single atomic store update:
```tsx
// In SkillsStep.tsx, replace lines 35-36 with:
useResumeStore.setState((s) => ({
  resume: {
    ...s.resume,
    skills: {
      ...s.resume.skills,
      ...(sourceCategory ? { [sourceCategory]: newSkills[sourceCategory] } : {}),
      [targetCategory]: newSkills[targetCategory],
    },
  },
}));
```

---

### BUG-03 — Shareable links only work on the same device
**File:** `frontend/components/ShareableResumePanel.tsx`, lines 54–65; `frontend/lib/versionManager.ts`

**Problem:** `createShareLink` stores the full resume JSON in `localStorage` keyed by slug. The generated URL `/r/<slug>` is shared externally, but when opened on another device, `localStorage` is empty — the shared page will crash or show "Resume not found." The info box at the bottom of the panel acknowledges this but users are still given the UI affordance to "share" a link as if it works cross-device.

**Fix (short-term):** Remove the copy-to-clipboard auto-action on share creation and instead show a prominent warning before the user copies. Change the panel title to "Local Preview Links" or "Device Preview." The "New Link" button copy should read "Create preview link (same device only)."

**Fix (long-term):** Encode the resume JSON as a compressed base64 URL fragment (`#data=...`) — this makes links self-contained without a backend.

---

### BUG-04 — `STEP_MAP` creates components at module level (all components mount on first render)
**File:** `frontend/app/builder/page.tsx`, lines 38–48

**Problem:**
```tsx
const STEP_MAP: Record<number, JSX.Element> = {
  1: <PersonalStep />,
  2: <SummaryStep />,
  ...
};
```
This instantiates all 9 step JSX elements at module definition time. All 9 step components are mounted when the builder page first loads, not only the active one. This wastes initial render time and — more critically — causes all `useEffect` hooks in every step to run on page load, including any that fetch data or initialize state.

**Fix:** Convert to a component map:
```tsx
const STEP_MAP: Record<number, React.ComponentType> = {
  1: PersonalStep,
  2: SummaryStep,
  // ...
};
// In render:
const StepComponent = STEP_MAP[currentStep];
return StepComponent ? <StepComponent /> : <div>Step not found</div>;
```

---

### BUG-05 — `uid()` collisions possible under concurrent calls
**File:** `frontend/store/resumeStore.ts`, line 21

**Problem:** `const uid = () => Math.random().toString(36).slice(2, 9)` produces only 7 base-36 characters (~1.6 billion possibilities). Under rapid "Add + Duplicate" operations (e.g., keyboard macros), collisions are theoretically possible. A collision in `experience` or `project` IDs would cause DnD to fail silently.

**Fix:**
```tsx
const uid = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
```
This prepends a timestamp component, making collisions cryptographically negligible.

---

### BUG-06 — `handleImportJSON` does not validate schema before loading
**File:** `frontend/app/builder/page.tsx`, lines 474–497

**Problem:** Any malformed JSON that happens to have a `.resume` key will be passed directly to `loadFromParsed`. If the object has `resume.experience` as a non-array (e.g., a string), the store's `map()` calls will throw and leave the store in a partial state. The catch block only sets `jsonImportStatus("error")` but the store may already be partially mutated.

**Fix:** Add structural validation before calling `loadFromParsed`:
```tsx
const isValidResumeShape = (r: unknown): r is Partial<ResumeData> => {
  if (!r || typeof r !== 'object') return false;
  const obj = r as Record<string, unknown>;
  if (obj.experience !== undefined && !Array.isArray(obj.experience)) return false;
  if (obj.education !== undefined && !Array.isArray(obj.education)) return false;
  if (obj.projects !== undefined && !Array.isArray(obj.projects)) return false;
  return true;
};
```

---

### BUG-07 — Memory leak in `SmartBullet.clearAfter` timer
**File:** `frontend/components/steps/ExperienceStep.tsx`, line 111–113

**Problem:** `clearAfter` creates a new `setTimeout` but calls `clearTimeout(timerRef.current)` before creating it. However, when `enhance` (line 116) is called and the component unmounts before the timer fires, the `useEffect` cleanup on line 108 does call `clearTimeout(timerRef.current)` — but only for the last stored timer. If `clearAfter` is called from within the `try` block of `enhance` (line 138) and then the alternatives fetch (line 154) calls `clearTimeout(timerRef.current)` directly (line 153), the reference is overwritten and the original timer leaks.

**Fix:** Ensure `clearAfter` always stores its timer ID and the cleanup effect fires correctly. The simplest fix is to not store timer IDs inside closures inline — always update `timerRef.current` immediately:
```tsx
const clearAfter = useCallback((ms = 5000) => {
  if (timerRef.current) clearTimeout(timerRef.current);
  timerRef.current = setTimeout(() => {
    setUi("idle"); setIssues([]); setTip(""); setAlternatives([]);
  }, ms);
}, []);
```
And make `clearAfter` stable with `useCallback` so the dependency in `enhance` is correct.

---

### BUG-08 — `localStorage` data not validated on rehydration
**File:** `frontend/store/resumeStore.ts`, lines 625–649

**Problem:** `onRehydrateStorage` directly mutates `state.resume` fields without type-checking. If a user has an older localStorage entry where `skills.languages` is `null` (instead of `[]`), calls like `Object.values(resume.skills).flat()` in `CompletenessScore` and `BuilderSidebar` will throw `TypeError: Cannot read properties of null`.

**Fix:** In `onRehydrateStorage`, add defensive coercion:
```tsx
if (state.resume.skills) {
  const s = state.resume.skills;
  if (!Array.isArray(s.languages)) s.languages = [];
  if (!Array.isArray(s.frameworks)) s.frameworks = [];
  if (!Array.isArray(s.tools)) s.tools = [];
  if (!Array.isArray(s.databases)) s.databases = [];
  if (!Array.isArray(s.cloud)) s.cloud = [];
}
```

---

### BUG-09 — Auto-retry timer not cleared on component unmount
**File:** `frontend/app/builder/page.tsx`, lines 353–367

**Problem:** `retryTimerRef` holds a `setInterval` handle. There is no `useEffect` cleanup that calls `clearInterval(retryTimerRef.current)` when the component unmounts. If the user navigates away during a retry countdown, the interval fires `setState` on an unmounted component, producing "Can't perform a React state update on an unmounted component" warnings and potential memory leaks.

**Fix:** Add:
```tsx
useEffect(() => {
  return () => {
    if (retryTimerRef.current) clearInterval(retryTimerRef.current);
  };
}, []);
```

---

### BUG-10 — `handleUploadFile` has no file size or type validation
**File:** `frontend/app/builder/page.tsx`, lines 335–350

**Problem:** While the input `accept=".pdf,.docx,.doc"` attribute provides a UI hint, the `handleUploadFile` function sends any `File` object to the backend without checking size or MIME type. A user dropping a 50 MB video file will spend 50 MB of upload bandwidth before getting a server error.

**Fix:**
```tsx
const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB
const ALLOWED_TYPES = ['application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'];

const handleUploadFile = useCallback(async (file: File) => {
  if (file.size > MAX_FILE_SIZE) {
    setUploadStatus("error");
    setUploadError("File is too large. Maximum size is 5 MB.");
    return;
  }
  if (!ALLOWED_TYPES.includes(file.type) && !file.name.match(/\.(pdf|docx|doc)$/i)) {
    setUploadStatus("error");
    setUploadError("Unsupported file type. Please upload a PDF or DOCX.");
    return;
  }
  // ... rest of handler
}, [runProgressiveFill]);
```

---

## Performance Issues

### PERF-01 — Entire store subscribed in most components
**Files:** All step components, `CompletenessScore.tsx`, `BuilderSidebar.tsx`

**Problem:** Every component calls `useResumeStore()` with no selector, subscribing to the entire store. Any field change (e.g., typing a single character in the summary) causes ALL subscribed components to re-render. For example, `BuilderSidebar` re-renders on every keystroke in any field because it subscribes to the full store.

**Fix:** Use granular selectors:
```tsx
// Instead of:
const { resume, currentStep, template, setStep } = useResumeStore();

// Use:
const currentStep = useResumeStore((s) => s.currentStep);
const template = useResumeStore((s) => s.template);
const experience = useResumeStore((s) => s.resume.experience);
const setStep = useResumeStore((s) => s.setStep);
```
This is the single highest-leverage performance fix available.

---

### PERF-02 — `calcScore` in `CompletenessScore` recalculates on every render
**File:** `frontend/components/CompletenessScore.tsx`, lines 12–83

**Problem:** `calcScore(resume)` is called directly in the component body without `useMemo`. Since `CompletenessScore` is rendered inside the form panel and `resume` is the whole store object, this runs on every keystroke.

**Fix:**
```tsx
const { score, checks } = useMemo(() => calcScore(resume), [resume]);
```

---

### PERF-03 — `ATSScorecard` runs all ATS computations on every render
**File:** `frontend/components/ATSScorecard.tsx`, lines 447–465

**Problem:** `runAllRules`, `computeOverallScore`, `resumeToText`, `computeReadability`, and `analyzeWritingQuality` are all called on every render cycle inside the component (even if wrapped in `useMemo`). The issue is that `resume` is the whole object — any field change invalidates all memos simultaneously, causing 5 expensive computations to rerun in series.

**Fix:** Memoize `resumeText` separately from the structured resume fields, and use a debounced version of the resume for analytics:
```tsx
const [debouncedResume] = useDebounce(resume, 500);
const categories = useMemo(() => runAllRules(debouncedResume), [debouncedResume]);
```
Add `usehooks-ts` or inline a simple `useDebounce` hook.

---

### PERF-04 — `BulletScoreList` in ATSScorecard renders on every resume change
**File:** `frontend/components/ATSScorecard.tsx`, lines 183–221

**Problem:** `BulletScoreList` calls `scoreBullet(b)` per bullet inside `resume.experience.map()` without memoization. With 5 experience entries × 4 bullets each = 20 `scoreBullet` calls on every render of the bullets tab.

**Fix:** Wrap in `useMemo`:
```tsx
const bulletScores = useMemo(() => 
  bullets.filter(b => b.trim()).map(b => ({ bullet: b, ...scoreBullet(b) })),
  [bullets]
);
```

---

### PERF-05 — `LivePreview` ResizeObserver fires on every resume edit
**File:** `frontend/components/LivePreview.tsx`, lines 47–61

**Problem:** The overflow detection `useEffect` depends on `[resume]`, so the `ResizeObserver` is disconnected and re-connected on every resume change (every keystroke). `ResizeObserver` construction is not free.

**Fix:** Remove `resume` from the dependency array. The overflow state should only be rechecked when the DOM actually resizes (which the observer handles), not on every resume data change. The observer will re-fire naturally when content renders differently.

```tsx
useEffect(() => {
  const el = contentRef.current;
  if (!el) return;
  const check = () => { /* ... */ };
  check();
  const ro = new ResizeObserver(check);
  ro.observe(el);
  return () => ro.disconnect();
}, []); // Remove [resume] — ResizeObserver handles content changes
```

---

### PERF-06 — `SortableJobCard` receives all store action functions as props
**File:** `frontend/components/steps/ExperienceStep.tsx`, lines 338–456

**Problem:** `SortableJobCard` receives 8 function props that are recreated on every parent render. Since none of them are wrapped in `useCallback`, they will cause all job cards to re-render on any resume change.

**Fix:** Wrap the store action references in `useCallback` in `ExperienceStep`, or better yet, have `SortableJobCard` call `useResumeStore` directly with granular selectors for the relevant entry.

---

### PERF-07 — `handleSuggest` in `SkillsStep` iterates all skills on every call
**File:** `frontend/components/steps/SkillsStep.tsx`, lines 15–37

**Problem:** The loop `for (const cat of allCats) { if (skills[cat].includes(skill)) ... }` is O(C × N) where C is categories and N is skills per category. While small in practice, it runs on every user interaction and is avoidable.

**Fix:** Build a reverse lookup map with `useMemo`:
```tsx
const skillToCategory = useMemo(() => {
  const map = new Map<string, keyof Skills>();
  for (const [cat, list] of Object.entries(skills)) {
    for (const s of list) map.set(s, cat as keyof Skills);
  }
  return map;
}, [skills]);
```

---

### PERF-08 — `JDAnalysisPanel.resumeToText` called inside useMemo but `resume` type is `Record<string, any>`
**File:** `frontend/components/JDAnalysisPanel.tsx`, line 62

**Problem:** `useMemo(() => resumeToText(resume), [resume])` will recompute when `resume` reference changes. However, `resume` is typed as `Record<string, any>` (from `Props`), meaning deep equality is not possible and the memo will miss structural equality optimizations.

**Fix:** Either type the prop properly as `ResumeData` or serialize to text in the store layer as a derived selector so it is only recomputed when text-affecting fields change.

---

### PERF-09 — `SkillTagInput` has two `useEffect` hooks that both add document-level listeners
**File:** `frontend/components/ui/SkillTagInput.tsx`, lines 193–209

**Problem:** The `handleClickOutside` `useEffect` adds a `mousedown` listener on `document` every time a `SkillTagInput` mounts. With 5 `SkillTagInput` instances on the Skills page, there are 5 document-level `mousedown` listeners. This is minor but unnecessary.

**Fix:** Use a single shared context or move to `onBlur` with `relatedTarget` checking (already done for the input's `handleBlur`). The click-outside listener is redundant given the `handleBlur` implementation.

---

## Accessibility Gaps

### A11Y-01 — Icon-only buttons missing `aria-label`
**Files:** Multiple

The following buttons render only an icon with no accessible label:

- `frontend/app/builder/page.tsx` line 152: `<button onClick={onClose}><X /></button>` (UploadModal close)
- `frontend/app/builder/page.tsx` line 778: close button on upload success banner
- `frontend/app/builder/page.tsx` line 793: close button on upload error banner
- `frontend/app/builder/page.tsx` line 809: close button on JSON import success banner
- `frontend/app/builder/page.tsx` line 820: close button on JSON import error banner
- `frontend/components/LivePreview.tsx` lines 86–113: ZoomIn, ZoomOut, RotateCcw buttons have `title` but no `aria-label`
- `frontend/components/steps/ExperienceStep.tsx` lines 212–219: ChevronUp/ChevronDown bullet-move buttons have `title` but no `aria-label`
- `frontend/components/ATSScorecard.tsx` line 380: JD match close button has no `aria-label`
- `frontend/components/ShareableResumePanel.tsx` line 246: delete button has `title` but no `aria-label`

**Fix:** Add `aria-label` to every icon-only `<button>`. The `title` attribute is not sufficient for screen readers (Safari/VoiceOver does not reliably read it).

---

### A11Y-02 — Modals lack focus trap and Escape key handling
**Files:** `frontend/app/builder/page.tsx` (UploadModal, lines 99–186; mobile preview sheet, lines 590–624)

**Problem:** When the upload modal opens, focus is not moved into the modal. A keyboard user can tab behind the modal into the form. There is no `Escape` key handler in `UploadModal` to close it. The mobile preview sheet has no focus management at all.

**Fix:**
```tsx
// In UploadModal, add:
useEffect(() => {
  const firstFocusable = document.querySelector('[data-modal] button, [data-modal] input') as HTMLElement;
  firstFocusable?.focus();
  const handleEsc = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
  window.addEventListener('keydown', handleEsc);
  return () => window.removeEventListener('keydown', handleEsc);
}, [onClose]);
```
Add `data-modal` or `role="dialog"` + `aria-modal="true"` to the modal container div.

---

### A11Y-03 — `FeatureTabs` tab bar missing ARIA role attributes
**File:** `frontend/components/FeatureTabs.tsx`, lines 55–71

**Problem:** The tab bar is implemented as a row of `<button>` elements with no `role="tablist"`, `role="tab"`, or `aria-selected` attributes. The tab panels below have no `role="tabpanel"` or `aria-labelledby`.

**Fix:**
```tsx
<div role="tablist" aria-label="Resume tools" className="flex border-b ...">
  {TABS.map(({ id, label, Icon }) => (
    <button
      key={id}
      role="tab"
      aria-selected={activeTab === id}
      aria-controls={`tabpanel-${id}`}
      id={`tab-${id}`}
      onClick={() => setActiveTab(id)}
      ...
    >
```
And wrap each panel:
```tsx
<div role="tabpanel" id={`tabpanel-${activeTab}`} aria-labelledby={`tab-${activeTab}`}>
```

---

### A11Y-04 — `ATSScorecard` tab bar missing ARIA roles (same issue)
**File:** `frontend/components/ATSScorecard.tsx`, lines 585–605

Same problem as A11Y-03. The four tabs (overview/bullets/jd/writing) are plain `<button>` elements without tab role semantics.

**Fix:** Same pattern as A11Y-03.

---

### A11Y-05 — `BuilderSidebar` step navigation missing `nav` landmark
**File:** `frontend/components/BuilderSidebar.tsx`, lines 192–227

**Problem:** The step navigation list uses a `<ul>` but is not wrapped in a `<nav>` element. Screen readers will not identify this as a navigation landmark. Additionally, `aria-current="step"` is used on buttons — this is valid but the `<ul>` should be inside `<nav aria-label="Resume sections">`.

**Fix:**
```tsx
<nav aria-label="Resume sections">
  <ul className="space-y-0.5">
    {/* ... */}
  </ul>
</nav>
```

---

### A11Y-06 — `SkillTagInput` autocomplete listbox missing `aria-expanded` and combobox role
**File:** `frontend/components/ui/SkillTagInput.tsx`, lines 236–284

**Problem:** The input has no `role="combobox"`, `aria-haspopup="listbox"`, or `aria-expanded` attribute. The `<ul>` has `role="listbox"` and `<li>` items have `role="option"` and `aria-selected`, but without the combobox pattern on the input, screen readers will not announce the dropdown.

**Fix:**
```tsx
<input
  ref={inputRef}
  role="combobox"
  aria-haspopup="listbox"
  aria-expanded={open}
  aria-autocomplete="list"
  aria-controls="skill-suggestions-list"
  ...
/>
<ul id="skill-suggestions-list" role="listbox" ...>
```

---

### A11Y-07 — `ScoreRing` SVG text is not accessible
**File:** `frontend/components/ATSScorecard.tsx`, lines 23–49

**Problem:** The SVG ring has `<text>` elements with the score and "/100" but no `aria-label` on the `<svg>` or `<title>` element. Screen readers will either skip this or read "38 /100" without context.

**Fix:**
```tsx
<svg width={size} height={size} viewBox="0 0 100 100" aria-label={`ATS score: ${score} out of 100 — ${label}`} role="img">
  <title>{`ATS score: ${score}/100 — ${label}`}</title>
  {/* ... */}
```

---

### A11Y-08 — Error/success banners not announced to screen readers
**File:** `frontend/app/builder/page.tsx`, lines 757–910

**Problem:** Upload success, upload error, JSON import success/error, and PDF error banners appear dynamically but have no `aria-live` region. Screen readers will not announce these status changes.

**Fix:** Wrap the banners container in:
```tsx
<div className="px-4 pt-2 space-y-2 shrink-0" aria-live="polite" aria-atomic="false">
```
Use `aria-live="assertive"` for error banners (they require immediate attention).

---

### A11Y-09 — `PersonalStep` form inputs missing explicit `htmlFor`/`id` association
**File:** `frontend/components/steps/PersonalStep.tsx`, lines 48–67

**Problem:** The `field()` function renders a `<label>` and an `<input>` inside the same `<div>`, but the label is not explicitly linked to the input via `htmlFor` + `id`. While browser heuristics may infer the association from DOM nesting, WCAG 1.3.1 requires an explicit programmatic link.

**Fix:**
```tsx
const field = (label: string, key: keyof typeof p, ...) => {
  const inputId = `personal-${key}`;
  return (
    <div>
      <label htmlFor={inputId} className="label-base">{label}</label>
      <input id={inputId} ... />
    </div>
  );
};
```
Apply the same pattern in `EducationStep`, `CertificationsStep`, and `AchievementsStep`.

---

### A11Y-10 — `SummaryStep` textarea has no `id` linked to its label
**File:** `frontend/components/steps/SummaryStep.tsx`, line 30

**Problem:** `<label className="label-base">Summary</label>` and `<textarea ...>` are adjacent but not linked with `htmlFor`/`id`.

**Fix:** Add `id="summary-textarea"` to the textarea and `htmlFor="summary-textarea"` to the label.

---

### A11Y-11 — Confirmation dialogs for "Clear all" are not focus-trapped
**Files:** `ExperienceStep.tsx` (lines 494–505), `SkillsStep.tsx`, `EducationStep.tsx`, `ProjectsStep.tsx`, `CertificationsStep.tsx`, `AchievementsStep.tsx`

**Problem:** The inline "Clear all?" confirmation (Yes/Cancel row) appears inline without focus management. A keyboard user may not notice the confirmation appeared.

**Fix:** Programmatically focus the "Yes" or "Cancel" button when `confirmClear` becomes `true`:
```tsx
const confirmRef = useRef<HTMLButtonElement>(null);
useEffect(() => {
  if (confirmClear) confirmRef.current?.focus();
}, [confirmClear]);
```

---

### A11Y-12 — Mobile preview button has `aria-label` but the mobile sheet has no dialog semantics
**File:** `frontend/app/builder/page.tsx`, lines 590–624

**Problem:** The mobile preview sheet (full-screen overlay) has no `role="dialog"`, `aria-modal="true"`, or `aria-labelledby`. Focus is not moved into it on open, and `Escape` does not close it.

**Fix:** Add `role="dialog" aria-modal="true" aria-label="Resume Preview"` to the sheet container, and move focus to the close button on open.

---

### A11Y-13 — Color is the only differentiator for ATS score levels
**File:** `frontend/components/ATSScorecard.tsx`, multiple locations; `ResumeHealthPanel.tsx`

**Problem:** Score levels (Good/Fair/Poor) are communicated only through color (green/amber/red). Users with color vision deficiency (affects ~8% of males) cannot distinguish severity levels.

**Fix:** Add text labels or icons alongside color coding consistently. The `ScoreRing` component already shows a text label ("Good", "Fair") — ensure all inline score badges include text, not just color.

---

### A11Y-14 — Drag handle buttons in `ExperienceStep` and `ProjectsStep` have no keyboard instruction
**Files:** `ExperienceStep.tsx` line 360–363; `ProjectsStep.tsx` lines 147–149

**Problem:** The drag handles use `{...attributes} {...listeners}` from `@dnd-kit/sortable`. The `@dnd-kit` library adds ARIA attributes for drag handles, but the hint text "Drag to reorder" is only in the `title` attribute (tooltip), not as visible text. Users who rely on keyboard-only interaction need to know they can use Space/Enter to activate drag mode.

**Fix:** Add a visually-hidden instruction adjacent to the drag handle:
```tsx
<button {...attributes} {...listeners} className="... touch-none" aria-describedby="drag-instruction">
  <GripVertical className="w-4 h-4"/>
</button>
<span id="drag-instruction" className="sr-only">Press Space to activate drag mode, arrow keys to move, Space again to drop</span>
```

---

## Logic Errors & Edge Cases

### LOGIC-01 — `FormNavigation` renders empty div on last step instead of disabling Next
**File:** `frontend/components/FormNavigation.tsx`, lines 26–32

**Problem:**
```tsx
{isLast ? (
  <div className="min-w-[100px]" aria-hidden="true" />
) : (
  <button onClick={nextStep} className="btn-primary min-w-[100px]">Next</button>
)}
```
On the last step, the Next button disappears entirely and is replaced with an empty `aria-hidden` spacer. This is visually fine but there is no "Finish" or "Download" call-to-action at the end of the wizard flow. Users who complete Step 9 see no clear next action.

**Fix:** Replace the empty div with a "Download PDF" action on the last step:
```tsx
{isLast ? (
  <button onClick={onDownloadPDF} className="btn-success min-w-[100px]">
    <Download className="w-4 h-4" /> Download PDF
  </button>
) : (
  <button onClick={nextStep} className="btn-primary min-w-[100px]">Next</button>
)}
```
This requires passing `onDownloadPDF` as a prop to `FormNavigation`.

---

### LOGIC-02 — `PersonalStep.normalizeUrl` strips valid subdomains
**File:** `frontend/components/steps/PersonalStep.tsx`, lines 31–38

**Problem:**
```tsx
v = v.replace(/^https?:\/\//i, "").replace(/^www\./i, "");
if (v && !v.startsWith(prefix) && !v.includes("/")) {
  v = prefix + v;
}
```
If a user enters `lnkd.in/shortlink` for LinkedIn, the function will prepend `linkedin.com/in/` making it `linkedin.com/in/lnkd.in/shortlink`. Also, `github.com/org/repo` paths are converted to `github.com/org/repo` (correct), but `github.io/page` would incorrectly become `github.com/github.io/page`.

**Fix:** Only auto-prefix if the input is a bare username (no dots, no slashes):
```tsx
if (v && !v.includes(".") && !v.includes("/")) {
  v = prefix + v;
}
```

---

### LOGIC-03 — `runProgressiveFill` animation stages filter excludes partial data
**File:** `frontend/app/builder/page.tsx`, lines 303–308

**Problem:** The filter condition:
```tsx
if (typeof v === "object" && v !== null) return Object.values(v as Record<string, unknown>).some(Boolean);
```
For the `personal` field, if a user has only a name (other fields empty), `Object.values(personal).some(Boolean)` returns `true` (because `name` is truthy), which is correct. But for `skills`, an empty skills object `{ languages: [], frameworks: [], ... }` will have `Object.values(skills).some(Boolean)` return `false` because arrays are truthy but `[].some(Boolean)` is false — yet `[].some(Boolean)` is always false, while `Boolean([])` is `true`. The current code tests the array elements, not the array itself. An empty skills object will correctly be filtered out, but a skills object with one empty string `[""]` will also be filtered out (since `""` is falsy), which is correct behavior. This is subtly correct but confusing.

---

### LOGIC-04 — `handleGenerate` uses `pdfFailCount` from closure but the stale ref issue
**File:** `frontend/app/builder/page.tsx`, line 411

**Problem:** `const newFailCount = pdfFailCount + 1;` then `setPdfFailCount(newFailCount)`. But `pdfFailCount` is read from the closure at the time `handleGenerate` was last memoized. Due to `useCallback` with `pdfFailCount` in the dependency array, this will always use the latest value — so this specific use is fine. However, because `pdfFailCount` is a dependency, the callback is re-created every time a PDF generation fails, which means the `window.addEventListener` keyboard handler in the separate `useEffect` that depends on `[undo, redo]` is unaffected. This is not a bug but is worth noting.

---

### LOGIC-05 — `DateInput` normalizer does not handle "Present" or current job
**File:** `frontend/components/steps/ExperienceStep.tsx`, lines 29–48

**Problem:** `normalizeDate` handles numeric month formats but not the string "Present". If a user types "present" or "Present" in the End Date field, the normalizer will not recognize it and will leave it as-is. The `current` checkbox exists to hide the End Date entirely, but users who haven't checked the box and type "Present" get no normalization hint.

**Fix:** Add a case:
```tsx
if (/^present$/i.test(s)) return { value: "Present", changed: s !== "Present" };
```

---

### LOGIC-06 — `CompletenessScore` max score is not 100
**File:** `frontend/components/CompletenessScore.tsx`, lines 16–79

**Problem:** The checks array has points: `15 + 5 + 10 + 15 + 10 + 10 + 10 + 15 + 5 + 5 = 100`. This sums to 100 ✓. However, the progress bar uses `style={{ width: \`${score}%\` }}` — if score is computed as total, `score/100 * 100 = score%` which is correct. This is fine, but the component is labelled "Completeness" and the UI shows "82/100 · Good" — the label widget does `{score}/100` making users think it's always out of 100 which is correct.

However, there is a subtle issue: the check for "At least 1 project" (`done: resume.projects.length >= 1`) and "Project has highlights" (`done: resume.projects.some(p => p.bullets.filter(Boolean).length >= 1)`) are both present. If projects is empty, both checks fail. The user loses 20 points (15 + 5) for no projects, but only 15 for having projects without highlights. This means a user with 1 empty project (no name, no bullets) gets +15 for "At least 1 project" but still fails "Project has highlights" — they could game the score by clicking "Add Project" without filling anything in.

**Fix:** Guard the "Project has highlights" check:
```tsx
{
  label: "Project has highlights",
  done: resume.projects.length > 0 && resume.projects.some((p) => p.bullets.filter(Boolean).length >= 1),
  points: 5,
  step: 6,
},
```

---

### LOGIC-07 — `versionManager` has no storage quota error handling
**File:** `frontend/lib/versionManager.ts`, lines 34–56

**Problem:** `localStorage.setItem(VERSION_PREFIX + id, JSON.stringify(version))` will throw `QuotaExceededError` if the browser's storage quota is full (common when storing full resume JSON with base64 photos). This error is not caught.

**Fix:**
```tsx
try {
  localStorage.setItem(VERSION_PREFIX + id, JSON.stringify(version));
} catch (e) {
  if (e instanceof DOMException && e.name === 'QuotaExceededError') {
    // Auto-prune oldest non-starred versions
    const index = getIndex();
    const oldest = getAllVersions().filter(v => !v.isStarred).at(-1);
    if (oldest) deleteVersion(oldest.id);
    localStorage.setItem(VERSION_PREFIX + id, JSON.stringify(version)); // retry once
  }
}
```

---

### LOGIC-08 — `SkillTagInput.addTag` does not check case-insensitive duplicates
**File:** `frontend/components/ui/SkillTagInput.tsx`, lines 91–106

**Problem:**
```tsx
const unique = tags.filter((t) => !values.includes(t));
```
This is case-sensitive. A user can add "React" and then "react" — both will appear as separate tags. The resume will then have duplicate skills that differ only in case.

**Fix:**
```tsx
const valuesLower = values.map(v => v.toLowerCase());
const unique = tags.filter((t) => !valuesLower.includes(t.toLowerCase()));
```

---

### LOGIC-09 — `page.tsx` homepage `templates` array only shows 3 templates but TEMPLATES has 12
**File:** `frontend/app/page.tsx`, lines 50–54

**Problem:**
```tsx
const templates = [
  { name: "Minimal", accent: "#111111", desc: "Black & white, maximum ATS" },
  { name: "Modern",  accent: "#4f46e5", desc: "Indigo accents, bold layout" },
  { name: "Classic", accent: "#1e293b", desc: "Corporate, small-caps headings" },
];
```
The landing page only mentions 3 templates. The section heading says "3 Professional Templates" but the builder actually has 12. This is misleading marketing copy.

**Fix:** Update the landing page to reference the correct count and import from `TEMPLATES` to avoid duplication:
```tsx
import { TEMPLATES } from "@/types/resume";
// Then use TEMPLATES.slice(0, 6) for the showcase, and update the heading:
<p>12 Professional Templates</p>
```

---

### LOGIC-10 — `ATSScorecard.handleAddSkill` guesses category with incomplete regex
**File:** `frontend/components/ATSScorecard.tsx`, lines 469–483

**Problem:** The regex heuristic for categorizing a skill (e.g., "React" → frameworks) uses a pattern that won't match all valid skills in `KEYWORD_DB`. For example, `"REST API"` won't match any category and falls through to `"languages"`, incorrectly categorizing it. `"Agile"` also falls to `"languages"`.

**Fix:** Instead of regex heuristics, look up the skill in the existing `SKILLS_LIST` from `skillsList.ts` (used by `SkillTagInput`) to get the correct category. If not found, default to `"tools"` (a more appropriate fallback than `"languages"`):
```tsx
import { SKILLS_LIST } from "@/data/skillsList";
const handleAddSkill = useCallback((skill: string) => {
  const entry = SKILLS_LIST.find(s => s.name.toLowerCase() === skill.toLowerCase());
  const cat = entry?.category ?? "tools";
  const current = resume.skills[cat];
  if (!current.map(s => s.toLowerCase()).includes(skill.toLowerCase())) {
    setSkillCategory(cat, [...current, skill]);
  }
}, [resume.skills, setSkillCategory]);
```

---

## Code Quality Issues

### CQ-01 — `JDAnalysisPanel` and `ResumeHealthPanel` use `Record<string, any>` prop type
**Files:** `JDAnalysisPanel.tsx` line 7–9; `ResumeHealthPanel.tsx` line 6–9

**Problem:** Both components accept `resume: Record<string, any>` instead of `ResumeData`. This loses all type safety inside those components. The `eslint-disable` comments acknowledge this is known.

**Fix:** Import and use `ResumeData`:
```tsx
import type { ResumeData } from "@/types/resume";
interface Props {
  resume: ResumeData;
  onJumpToStep?: (step: number) => void;
}
```
`resumeHealth.ts` `checkResumeHealth` also uses `Record<string, any>`. Update it too.

---

### CQ-02 — `FeatureTabs` casts resume to `any`
**File:** `frontend/components/FeatureTabs.tsx`, line 50

**Problem:**
```tsx
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const resumeAny = resume as any;
```
This is a symptom of CQ-01 — the downstream components accept `any` so the caller must cast. Fix CQ-01 and this line disappears.

---

### CQ-03 — Duplicated "Clear section" confirmation pattern across 6 step files
**Files:** `ExperienceStep.tsx`, `SkillsStep.tsx`, `EducationStep.tsx`, `ProjectsStep.tsx`, `CertificationsStep.tsx`, `AchievementsStep.tsx`

**Problem:** Every step file has an identical pattern:
```tsx
const [confirmClear, setConfirmClear] = useState(false);
// ... identical JSX for "Clear all?" / "Yes" / "Cancel" row
```
This is copy-pasted 6 times with minor label variations.

**Fix:** Extract a `ConfirmClearButton` component:
```tsx
interface ConfirmClearButtonProps {
  onConfirm: () => void;
  label?: string; // e.g. "Clear all skills?"
}
function ConfirmClearButton({ onConfirm, label = "Clear all?" }: ConfirmClearButtonProps) {
  const [confirm, setConfirm] = useState(false);
  if (confirm) {
    return (
      <div className="flex items-center gap-2 text-xs">
        <span className="text-red-500 dark:text-red-400">{label}</span>
        <button onClick={() => { onConfirm(); setConfirm(false); }} className="font-semibold text-red-600 hover:underline">Yes</button>
        <button onClick={() => setConfirm(false)} className="text-slate-400 hover:underline">Cancel</button>
      </div>
    );
  }
  return (
    <button onClick={() => setConfirm(true)} className="btn-ghost text-xs py-1 px-2">
      <RotateCcw className="w-3 h-3" /> Clear section
    </button>
  );
}
```

---

### CQ-04 — `SmartBullet` component is too large (200+ lines) with mixed concerns
**File:** `frontend/components/steps/ExperienceStep.tsx`, lines 86–335

**Problem:** `SmartBullet` handles input rendering, AI enhancement calls, grammar checking, alternatives display, undo state, and timer management in a single 200+ line component. This is hard to test and reason about.

**Fix:** Extract:
- `useBulletEnhancer(bullet, jobTitle, onChange)` custom hook for the AI/local enhance logic
- `useGrammarChecker(bullet, onChange)` custom hook for grammar check logic
- `BulletAlternativePicker` sub-component for the 3-alternative picker UI

---

### CQ-05 — `BuilderSidebar` defines component functions inside another component
**File:** `frontend/components/BuilderSidebar.tsx`, lines 187–337

**Problem:** `StepNavList`, `TemplateSection`, and `QuickActions` are defined as functions *inside* `BuilderSidebar`'s render. This means they are redeclared on every render of `BuilderSidebar`. React treats them as new component types on each render, causing full unmount/remount cycles.

**Fix:** Move these to module-level component definitions and pass the required props explicitly.

---

### CQ-06 — Magic numbers used for score thresholds throughout
**Files:** `CompletenessScore.tsx`, `ResumeHealthPanel.tsx`, `ATSScorecard.tsx`, `resumeHealth.ts`

**Problem:** Score thresholds like `70`, `80`, `40`, `60` appear as inline magic numbers without named constants. Different files use slightly different thresholds for the same concept (e.g., "good" score in `ResumeHealthPanel` is `>= 75` while in `ATSScorecard` it is `>= 80`).

**Fix:** Define in a shared constants file:
```tsx
// lib/scoreThresholds.ts
export const SCORE = {
  EXCELLENT: 80,
  GOOD: 70,
  FAIR: 50,
  POOR: 0,
} as const;
```

---

### CQ-07 — `BulletRow` in `ProjectsStep` duplicates `SmartBullet` from `ExperienceStep`
**Files:** `ProjectsStep.tsx` lines 58–122; `ExperienceStep.tsx` lines 86–335

**Problem:** `BulletRow` in `ProjectsStep` is a simplified version of `SmartBullet` in `ExperienceStep` — both handle bullet editing, up/down reorder, remove, and enhance actions. The project bullet version lacks AI enhancement and grammar checking but otherwise duplicates the structure.

**Fix:** Extract a shared `BulletEditor` component that accepts an `enhanced` prop to optionally show AI/grammar features.

---

### CQ-08 — `TechTags` in `ProjectsStep` duplicates `SkillTagInput`
**Files:** `ProjectsStep.tsx` lines 20–56; `components/ui/SkillTagInput.tsx`

**Problem:** `TechTags` is a simplified tag input that duplicates logic from `SkillTagInput` (comma/Enter adding, backspace removal, blur handling). `TechTags` has no autocomplete but the code structure is identical.

**Fix:** Reuse `SkillTagInput` with `category` as an optional prop or create a simpler `TagInput` base component that both can extend.

---

### CQ-09 — `handleGenerate` and `handleDownloadDOCX` share the download link pattern
**File:** `frontend/app/builder/page.tsx`, lines 396–404, 441–449

**Problem:** The blob-to-download pattern is duplicated:
```tsx
const blob = await res.blob();
const url = URL.createObjectURL(blob);
const a = document.createElement("a");
a.href = url;
a.download = ...;
document.body.appendChild(a);
a.click();
a.remove();
URL.revokeObjectURL(url);
```
This pattern appears twice, nearly identically.

**Fix:** Extract a `downloadBlob(blob: Blob, filename: string)` utility:
```tsx
function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
```

---

### CQ-10 — Inconsistent use of `dark:` classes — some components missing dark mode
**Files:** `AchievementsStep.tsx` line 26 (`text-slate-400` without `dark:text-slate-500`); `PersonalStep.tsx` line 74 (`text-slate-400` without dark variant)

**Problem:** Most components correctly use `dark:` variants for all text colors, but a few spots are missing dark mode variants, causing invisible text in dark mode.

Specific instances:
- `AchievementsStep.tsx` line 26: `className="text-slate-400 hover:underline"` — missing `dark:text-slate-500`
- `PersonalStep.tsx` line 74: `{opts?.hint && !err && <p className="mt-1 text-xs text-slate-400">{opts.hint}</p>}` — missing `dark:text-slate-500`
- `SkillsStep.tsx` line 65: `<p className="text-sm text-slate-500 mb-2">` — missing `dark:text-slate-400`

---

### CQ-11 — Dead import: `SectionStylePanel` listed in git status as modified but not read
**Note:** This file was in the git status as modified (`M frontend/components/SectionStylePanel.tsx`) but was not included in the review file list. Cannot confirm content but should be reviewed.

---

## Security Notes

### SEC-01 — No sanitization of rendered resume data
**Files:** Multiple (resume preview components)

**Problem:** The review files show no use of `dangerouslySetInnerHTML`, which is good. Resume data from `localStorage` is passed directly into JSX text nodes (e.g., `{resume.personal.name}`) which React auto-escapes. No XSS risk from the reviewed code.

**Assessment:** No XSS issues found in the reviewed files.

---

### SEC-02 — `handleImportJSON` — malicious JSON could inject arbitrary resume data
**File:** `frontend/app/builder/page.tsx`, lines 474–497

**Problem:** While React prevents XSS in rendering, a malicious JSON backup file could contain arbitrary strings in name/email/summary fields. If the resume is ever rendered in a context outside React's escaped output (e.g., in the PDF LaTeX template on the backend, or in the plain text export), these strings could inject content.

**Assessment:** The PDF is generated server-side from LaTeX — the backend should escape all user input before inserting into `.tex` templates. The plain text export in `buildPlainText` uses string concatenation, so a name like `KARTHIK\n\nATTACKER TEXT` would appear in the exported `.txt` file. This is a low-severity concern for the frontend.

---

### SEC-03 — Resume data serialized to URL fragment could expose PII
**Note from shareable links:** The current implementation stores resume JSON in `localStorage`. If the long-term fix (SEC-01 in shareable links context) of encoding to URL hash is implemented, care must be taken to warn users that the URL fragment will contain their full resume content (name, email, phone) which will appear in browser history and any URL-logging middleware.

---

### SEC-04 — API URL falls back to `http://localhost:8000` in production if env var not set
**File:** `frontend/app/builder/page.tsx`, line 32; `ExperienceStep.tsx` line 22

**Problem:**
```tsx
const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
```
In a production deployment where `NEXT_PUBLIC_API_URL` is accidentally unset, all API calls will target `localhost:8000` which will silently fail in the browser (since no server is running). This is better handled by failing loudly.

**Fix:**
```tsx
if (!process.env.NEXT_PUBLIC_API_URL && process.env.NODE_ENV === 'production') {
  console.error('[ResumeForge] NEXT_PUBLIC_API_URL is not set in production!');
}
```

---

## Missing Features vs Design Plan

Based on analysis of the existing UI and store structure, the following features appear incomplete or missing:

### MISSING-01 — Version history UI has no builder integration
**File:** `frontend/lib/versionManager.ts` — fully implemented; no UI component found

The `versionManager.ts` library (`saveVersion`, `getAllVersions`, `deleteVersion`, `cloneVersion`, `toggleStar`) is fully coded but there is no UI component that uses it. The `BuilderSidebar` has no "Version History" button. The `FeatureTabs` has no "Versions" tab. The version management API is dead code.

**Required:** Create a `VersionHistoryPanel` component and surface it in `BuilderSidebar` or `FeatureTabs`.

---

### MISSING-02 — Cover Letter and Interview Prep links are dead routes
**File:** `frontend/app/builder/page.tsx`, lines 681–688

```tsx
<Link href="/cover-letter">...</Link>
<Link href="/interview-prep">...</Link>
```
These nav links appear in the desktop utility bar but no pages exist for these routes. Users will get 404 pages.

**Required:** Either remove these links or add placeholder pages with "Coming Soon" content.

---

### MISSING-03 — Dashboard link is a dead route
**File:** `frontend/app/builder/page.tsx`, line 677

```tsx
<Link href="/dashboard">...</Link>
```
No `/dashboard` page exists. Same issue as MISSING-02.

---

### MISSING-04 — `CertificationsStep` shows cert link field in store but not in UI
**File:** `frontend/store/resumeStore.ts` line 399: `{ id: uid(), name: "", issuer: "", date: "", link: "" }`
**File:** `frontend/components/steps/CertificationsStep.tsx`

The `CertificationEntry` type has a `link` field (credential URL) and the store correctly initializes it, but the `CertificationsStep` form renders no input for the link. Users cannot enter certification credential URLs.

**Fix:** Add a link input field to `CertificationsStep` (similar to the project link field).

---

### MISSING-05 — Photo upload in `PersonalStep` has no size validation or compression
**File:** `frontend/components/steps/PersonalStep.tsx`, line 87 (`<PhotoUpload>`)

The `PhotoUpload` component is referenced but not in the review file list. However, photos are stored as base64 strings in the resume data (persisted to `localStorage`). A full-resolution photo could be 3–10 MB as base64, which would fill localStorage quota rapidly. There is no size limit or automatic compression visible in the store/types.

**Required:** Resize photos to max 200×200px and compress to JPEG <50KB before storing.

---

### MISSING-06 — `SkillsGapAnalyzer` referenced in `FeatureTabs` but not reviewed
**File:** `frontend/components/FeatureTabs.tsx`, line 9: `import SkillsGapAnalyzer from "@/components/SkillsGapAnalyzer"`

This component is imported and used on the ATS tab but was not in the review list. Its implementation quality is unknown.

---

### MISSING-07 — Anonymous mode in `ShareableResumePanel` does not persist to store
**File:** `frontend/components/ShareableResumePanel.tsx`, line 34: `const [isAnonymous, setIsAnonymous] = useState(false)`

The anonymous mode toggle in the share panel is local state that determines whether the shared link hides personal info. However, `resume.isAnonymous` in the store (toggled by `setAnonymous` in `AnonymousModeBadge`) is a separate concept. These two anonymous modes are disconnected — changing one doesn't affect the other.

---

## Improvement Opportunities (Non-blocking)

### IMP-01 — Add `React.memo` to step components
All 9 step components (`PersonalStep`, `SummaryStep`, etc.) could be wrapped in `React.memo`. Since they only need to re-render when their specific data changes (and with granular selectors, they would only receive relevant data), memoization would prevent re-renders when unrelated fields change.

---

### IMP-02 — `SummaryStep` missing AI-enhance feature
**File:** `frontend/components/steps/SummaryStep.tsx`

The `ExperienceStep` has AI bullet enhancement. The `SummaryStep` has only a character counter. Adding an AI-generate/enhance button for the summary (using the same `/api/enhance-bullet` or a dedicated `/api/enhance-summary` endpoint) would be a high-value feature.

---

### IMP-03 — `EducationStep` missing drag-to-reorder (inconsistent with Experience/Projects)
**File:** `frontend/components/steps/EducationStep.tsx`

`ExperienceStep` and `ProjectsStep` both have `@dnd-kit` drag-to-reorder. `EducationStep` does not — users with multiple degrees cannot reorder them without removing and re-adding.

---

### IMP-04 — `DateInput` component only used in `ExperienceStep` but should be in `EducationStep` too
**File:** `frontend/components/steps/ExperienceStep.tsx` lines 50–63

The smart date normalizer (`DateInput`) that formats "7/2025" → "Jul 2025" only exists in `ExperienceStep`. `EducationStep` uses plain `<input>` for start/end dates. This creates inconsistent behavior.

---

### IMP-05 — `PlainTextExportPanel.buildPlainText` doesn't include achievements in correct position
**File:** `frontend/components/PlainTextExportPanel.tsx`, lines 118–128

Achievements are included at the end, after certifications. But the `DEFAULT_SECTION_ORDER` has achievements before custom sections. The plain text export should respect the user's configured `sectionOrder` from the store.

---

### IMP-06 — `LivePreview` does not debounce rerender on rapid typing
**File:** `frontend/components/LivePreview.tsx`

The live preview updates on every keystroke since it receives `resume` as a prop. For a heavy template with many entries, this could cause visible lag. Adding a 150ms debounce on the preview update would improve perceived performance on slow devices.

---

### IMP-07 — No loading skeleton for `LivePreview` initial render
**File:** `frontend/components/LivePreview.tsx`

On initial load, the preview area is blank until `ResumePreview` renders. A `shimmer` skeleton (already defined in `globals.css`) while the template loads would improve perceived performance.

---

### IMP-08 — `handleGenerate` downloads with template name in filename but not date
**File:** `frontend/app/builder/page.tsx`, line 400

Current filename: `resume_Karthik_Jogi_modern.pdf`

Suggested: `resume_Karthik_Jogi_modern_2026-04-24.pdf` — including date helps users managing multiple versions.

---

### IMP-09 — `resetAll` in the session restore banner doesn't reset template selection
**File:** `frontend/app/builder/page.tsx`, lines 744–748

```tsx
onClick={() => { resetAll(); dismissSessionRestore(); }}
```
`resetAll()` in the store resets `templateSelected` to `false` (line 606) and `template` to `"modern"`. However, after `resetAll()`, the page will re-render and since `templateSelected` is `false`, it will show the `TemplateGate` — this is correct behavior. But `dismissSessionRestore()` is called after `resetAll()` which also sets `sessionRestored: false` in `resetAll()`. So `dismissSessionRestore()` is redundant.

---

### IMP-10 — `app/page.tsx` landing page has no dark mode support
**File:** `frontend/app/page.tsx`

The landing page uses `bg-white`, `text-slate-900`, `bg-slate-50` etc. with no `dark:` variants. Since `ThemeToggle` only affects the builder, this is likely intentional, but the landing page will appear with a white background even if the user's OS is in dark mode.

---

## Per-File Analysis

| File | Summary | Issues Found | Quality (1–10) |
|---|---|---|---|
| `store/resumeStore.ts` | Central Zustand store. Well-structured, good backfill logic. | BUG-05 (uid), BUG-08 (localStorage validation), BUG-02 (skills race condition documented) | 8/10 |
| `app/builder/page.tsx` | Main builder page. 1024 lines. Too large overall but logically organized. | BUG-01 (infinite retry), BUG-04 (STEP_MAP), BUG-06 (JSON schema), BUG-09 (timer leak), BUG-10 (no file validation), LOGIC-04, MISSING-02/03, CQ-09 | 6/10 |
| `components/BuilderSidebar.tsx` | Desktop + mobile sidebar nav. Clean. | CQ-05 (nested components), A11Y-05 (nav landmark), PERF-01 (full store subscribe) | 7/10 |
| `components/FeatureTabs.tsx` | Tab container for right panel features. | CQ-02 (any cast), A11Y-03 (tab roles), A11Y-04 (missing role semantics) | 6/10 |
| `components/steps/ExperienceStep.tsx` | Complex step with DnD, smart bullets, AI enhance. | BUG-07 (timer leak), A11Y-14 (drag handle), CQ-04 (large component), PERF-06 | 7/10 |
| `components/steps/SkillsStep.tsx` | Clean, simple. | BUG-02 (race condition), PERF-07 | 8/10 |
| `components/steps/PersonalStep.tsx` | Simple form. Clean. | LOGIC-02 (normalizeUrl), A11Y-09 (label association), CQ-10 (dark mode) | 7/10 |
| `components/steps/ProjectsStep.tsx` | Good DnD structure. | CQ-07 (duplicate BulletRow), CQ-08 (duplicate TechTags), A11Y-14 | 7/10 |
| `components/steps/EducationStep.tsx` | Simple, clean. | IMP-03 (no DnD), IMP-04 (no DateInput), A11Y-09 | 7/10 |
| `components/steps/SummaryStep.tsx` | Minimal, clean. | A11Y-10 (label/id), IMP-02 (no AI enhance) | 8/10 |
| `components/steps/CertificationsStep.tsx` | Clean. | MISSING-04 (link field not rendered), A11Y-09 | 7/10 |
| `components/steps/AchievementsStep.tsx` | Clean. Slight dark mode miss. | CQ-10 (dark mode gap line 26), A11Y-11 | 8/10 |
| `components/ATSScorecard.tsx` | Very feature-rich. Large (770+ lines). | LOGIC-10 (skill categorization), A11Y-04 (tab roles), A11Y-07 (SVG), PERF-03, PERF-04 | 7/10 |
| `components/JDAnalysisPanel.tsx` | Clean JD analysis UI. | CQ-01 (Record<string,any>), A11Y (expand/collapse button has no accessible state) | 7/10 |
| `components/ResumeHealthPanel.tsx` | Clean health check UI. | CQ-01 (Record<string,any>), A11Y-11 (filter tabs missing roles) | 7/10 |
| `components/CompletenessScore.tsx` | Good quick metric. | PERF-02 (no useMemo), LOGIC-06 (empty project gaming), A11Y-01 (jump buttons) | 7/10 |
| `components/LivePreview.tsx` | Smart A4 preview with zoom. Clean. | PERF-05 (ResizeObserver dependency), IMP-06 (no debounce), IMP-07 (no skeleton) | 8/10 |
| `components/FormNavigation.tsx` | Minimal, clean. | LOGIC-01 (no finish action on last step) | 8/10 |
| `components/ShareableResumePanel.tsx` | Feature-complete UI but fundamentally broken for cross-device. | BUG-03 (localStorage only), MISSING-07 (anonymous mode disconnect) | 5/10 |
| `components/PlainTextExportPanel.tsx` | Clean export utility. | IMP-05 (section order not respected) | 8/10 |
| `lib/jdAnalysis.ts` | Solid regex-based JD parser. | LOGIC-03 (minor filter edge case) | 8/10 |
| `lib/resumeHealth.ts` | Good health check logic. | CQ-01 (any type), CQ-06 (magic numbers) | 7/10 |
| `lib/ats/keywordDB.ts` | Static keyword database. Clean. | No significant issues. | 9/10 |
| `lib/versionManager.ts` | Well-coded but unused UI. | MISSING-01 (no UI), LOGIC-07 (no quota handling) | 7/10 |
| `types/resume.ts` | Clean type definitions. | No issues. | 9/10 |
| `app/globals.css` | Well-organized design system. | Has both `.shimmer` and `.skeleton` classes that do the same thing (redundant) | 8/10 |
| `app/page.tsx` | Simple landing page. | LOGIC-09 (shows 3 templates, 12 exist), IMP-10 (no dark mode) | 7/10 |
| `app/r/[slug]/page.tsx` | Correct lazy/dynamic loading approach. | BUG-03 (the underlying mechanism is broken) | 7/10 |
| `components/ui/SkillTagInput.tsx` | Well-built autocomplete. | A11Y-06 (combobox role), LOGIC-08 (case-insensitive dedup), PERF-09 | 7/10 |

---

## Priority Fix Order

Listed from highest to lowest priority:

1. **[CRITICAL] BUG-01** — Fix infinite retry loop in `handleGenerate` (`app/builder/page.tsx`)
2. **[CRITICAL] BUG-04** — Fix `STEP_MAP` instantiating all step components at module level (`app/builder/page.tsx`)
3. **[CRITICAL] BUG-03** — Fix/correctly document broken cross-device shareable links (`ShareableResumePanel.tsx`)
4. **[HIGH] BUG-09** — Fix timer memory leak on component unmount (`app/builder/page.tsx`)
5. **[HIGH] BUG-02** — Fix skills race condition with atomic store update (`SkillsStep.tsx`)
6. **[HIGH] BUG-08** — Add defensive coercion in `onRehydrateStorage` for malformed localStorage (`resumeStore.ts`)
7. **[HIGH] A11Y-02** — Add focus trap + Escape key to all modals (`app/builder/page.tsx`)
8. **[HIGH] A11Y-01** — Add `aria-label` to all icon-only buttons (multiple files)
9. **[HIGH] A11Y-08** — Add `aria-live` regions to all status banners (`app/builder/page.tsx`)
10. **[HIGH] A11Y-03 / A11Y-04** — Add tab/tablist/tabpanel ARIA roles to `FeatureTabs` and `ATSScorecard`
11. **[HIGH] BUG-10** — Add file size and type validation before upload (`app/builder/page.tsx`)
12. **[HIGH] BUG-06** — Add JSON schema validation in `handleImportJSON` (`app/builder/page.tsx`)
13. **[HIGH] MISSING-04** — Add link field to `CertificationsStep` UI
14. **[MEDIUM] LOGIC-01** — Replace empty div with Download CTA on last step (`FormNavigation.tsx`)
15. **[MEDIUM] PERF-01** — Use granular Zustand selectors in all subscribing components (multiple files)
16. **[MEDIUM] PERF-02** — Memoize `calcScore` in `CompletenessScore`
17. **[MEDIUM] PERF-03** — Debounce ATS computations in `ATSScorecard`
18. **[MEDIUM] CQ-01** — Replace `Record<string, any>` with `ResumeData` type in `JDAnalysisPanel` and `ResumeHealthPanel`
19. **[MEDIUM] A11Y-06** — Add combobox ARIA pattern to `SkillTagInput`
20. **[MEDIUM] A11Y-09** — Link all form labels to inputs via `htmlFor`/`id` in step components
21. **[MEDIUM] CQ-05** — Move nested component definitions out of `BuilderSidebar`
22. **[MEDIUM] LOGIC-10** — Fix skill category guessing in `ATSScorecard.handleAddSkill`
23. **[MEDIUM] LOGIC-08** — Fix case-insensitive duplicate detection in `SkillTagInput`
24. **[MEDIUM] MISSING-02/03** — Remove or implement Dashboard/Cover Letter/Interview nav links
25. **[MEDIUM] LOGIC-07** — Add `QuotaExceededError` handling in `versionManager`
26. **[MEDIUM] MISSING-01** — Build `VersionHistoryPanel` UI to surface `versionManager` functionality
27. **[LOW] BUG-05** — Improve `uid()` to use timestamp prefix
28. **[LOW] BUG-07** — Make `clearAfter` stable with `useCallback` in `SmartBullet`
29. **[LOW] LOGIC-02** — Fix `normalizeUrl` to only auto-prefix bare usernames
30. **[LOW] LOGIC-05** — Add "Present" string case to `DateInput` normalizer
31. **[LOW] LOGIC-06** — Guard "Project has highlights" check against empty projects array
32. **[LOW] LOGIC-09** — Update landing page to show correct template count (12, not 3)
33. **[LOW] CQ-03** — Extract `ConfirmClearButton` to remove 6× duplicated clear pattern
34. **[LOW] CQ-04** — Split `SmartBullet` into custom hooks + sub-components
35. **[LOW] CQ-07** — Extract shared `BulletEditor` to replace duplicated `BulletRow`/`SmartBullet`
36. **[LOW] CQ-08** — Replace `TechTags` in `ProjectsStep` with reused `SkillTagInput`
37. **[LOW] CQ-09** — Extract `downloadBlob` utility function
38. **[LOW] CQ-10** — Add missing `dark:` variants in `AchievementsStep`, `PersonalStep`, `SkillsStep`
39. **[LOW] IMP-03** — Add drag-to-reorder to `EducationStep`
40. **[LOW] IMP-04** — Use `DateInput` component in `EducationStep`
41. **[LOW] IMP-05** — Respect `sectionOrder` in `PlainTextExportPanel`
42. **[LOW] IMP-06** — Debounce `LivePreview` updates
43. **[LOW] IMP-07** — Add shimmer skeleton to `LivePreview` initial state
44. **[LOW] PERF-05** — Remove `resume` from `LivePreview` overflow detection effect
45. **[LOW] SEC-04** — Add loud warning for missing `NEXT_PUBLIC_API_URL` in production
46. **[LOW] A11Y-05** — Add `<nav>` landmark to `BuilderSidebar` step list
47. **[LOW] A11Y-07** — Add `aria-label`/`<title>` to `ScoreRing` SVG
48. **[LOW] A11Y-10** — Link `SummaryStep` textarea to its label
49. **[LOW] A11Y-11** — Focus management for inline "Clear all?" confirmations
50. **[LOW] A11Y-12** — Add dialog semantics to mobile preview sheet
51. **[LOW] A11Y-13** — Ensure color-blind safe labeling on all score indicators
52. **[LOW] A11Y-14** — Add keyboard instruction text for drag handles
