# ResumeForge — Feature Reference

> All user-facing features in the app, one line each.

---

## Resume Sections

| Feature | Description |
|---------|-------------|
| Personal Info | Name, email, phone, location, LinkedIn, GitHub, and portfolio URL fields. |
| Professional Summary | Free-text summary section with hint text and AI enhance button. |
| Work Experience | Job titles, companies, date ranges, locations, and bullet-point achievements with drag-to-reorder. |
| Education | Degrees, institutions, GPA, date ranges, and honors with drag-to-reorder. |
| Skills | Tag-chip input organised into five categories: Languages, Frameworks, Tools, Databases, Cloud. |
| Projects | Project name, description, tech stack chips, links, and highlight bullets with drag-to-reorder. |
| Certifications | Certification name, issuer, date, and credential URL. |
| Achievements & Awards | Award title, issuer, date, and description. |
| Custom Sections | Unlimited custom sections with user-defined labels and bullet content. |

---

## Editing & Navigation

| Feature | Description |
|---------|-------------|
| Step-by-step builder | 9-step guided wizard: Personal → Summary → Experience → Education → Skills → Projects → Certifications → Achievements → Custom. |
| Desktop step stepper | Horizontal tab strip at the top of the form — click any step to jump with slide animation. |
| Mobile bottom nav | Sticky Back / progress dots / Next bar at the bottom of the screen on mobile. |
| Form navigation | Back and Next buttons inside each step for linear progression. |
| Step direction animation | Form slides left or right depending on whether you go forward or backward. |
| Accordion cards | Experience, Projects, and Education entries collapse to a one-line summary; only the active card is expanded. |
| Ghost empty states | Faded example content shown in every empty section so users know exactly what to enter. |

---

## Live Preview

| Feature | Description |
|---------|-------------|
| Live resume preview | Real-time A4 preview panel that mirrors the PDF exactly as you type (150 ms debounce). |
| Zoom controls | Zoom in / zoom out / reset buttons on the preview panel with snap levels from 30 % to 100 %. |
| Auto-scale | Preview automatically fits its container width so the full resume is always visible. |
| Page overflow indicator | Amber warning shown when content exceeds one A4 page, with the exact overshoot in mm. |
| Template accent dot | Coloured dot in the preview header reflects the active template's accent colour. |
| Live badge | Pulsing green badge in the preview header confirms the preview is up to date. |
| Mobile preview sheet | Full-screen preview modal on mobile/tablet with download buttons. |

---

## Templates & Design

| Feature | Description |
|---------|-------------|
| 12 templates | Modern, Classic, Minimal, Bold, Elegant, Executive, Academic, Compact, Sharp, Stellar, Swiss, Tech. |
| Template picker | Accordion in the sidebar shows all templates as a 2-column grid with accent dots. |
| Template switcher | Dropdown in the preview header for quick switching without opening the sidebar. |
| Section reordering | Drag-and-drop panel to change the order sections appear on the resume. |
| Section styles | Per-section controls for font size, line height, density, and colour accent. |
| Dark mode | Toggle between light and dark themes stored in localStorage. |

---

## Import & Export

| Feature | Description |
|---------|-------------|
| Resume upload & parse | Upload a PDF or DOCX and auto-fill all sections via the backend AI parser. |
| Parse confidence score | Percentage quality score displayed after import so users know how reliable the fill was. |
| Progressive fill animation | Step-by-step animated feedback while each section is being populated from the uploaded file. |
| PDF download | Generate and download a LaTeX-compiled, pixel-perfect PDF using the selected template. |
| DOCX download | Export the resume as a formatted Word document via the backend. |
| JSON backup | Export the entire resume, template choice, section order, and styles as a JSON file. |
| JSON restore | Import a JSON backup to fully restore a previous state. |
| Plain text export | Copy or download an ATS-safe plain-text version in the user's configured section order. |
| Shareable preview links | Create device-local preview links with custom labels and expiration; includes cross-device warning. |
| Anonymous sharing mode | Toggle to hide personal contact info before sharing a preview link. |
| Filename with date | Downloaded files are named `resume_Name_template_2026-04-24.pdf` for easy organisation. |

---

## Completeness & Strength

| Feature | Description |
|---------|-------------|
| Completeness score | Points-based (0–100) checklist showing exactly which sections and fields are missing. |
| Quick jump to step | Click any incomplete item in the score panel to jump directly to the relevant form step. |
| Resume strength bar | Colour-coded progress bar (red → amber → green) that updates in real time as you type. |

---

## ATS Analysis

| Feature | Description |
|---------|-------------|
| ATS compatibility score | 0–100 score measuring ATS-safe formatting with category-level breakdown. |
| Role selector | Choose a target job role to tailor the ATS keyword analysis. |
| Missing keyword detection | Lists critical, important, and optional keywords not present in the resume. |
| One-click skill add | Add a missing keyword directly to the correct skill category from the ATS panel. |
| Bullet impact scoring | Each bullet point scored 0–10 with hover tips explaining how to improve low scores. |
| Role benchmark comparison | Compares the ATS score against the typical range for the selected role. |
| Skills gap analyzer | Shows readiness percentage against 10+ role profiles and lists top missing skills. |

---

## Job Description Matching

| Feature | Description |
|---------|-------------|
| JD match analyzer | Paste any job description to get an instant keyword match score. |
| Keyword status grid | Every JD keyword shown with found / missing / critical status. |
| Keyword filter | Filter the keyword list by All / Present / Missing for focused review. |
| Match percentage score | Overall percentage of JD keywords covered by the resume. |

---

## Writing Quality & Health

| Feature | Description |
|---------|-------------|
| Resume health report | Comprehensive health check with Error / Warning / OK status per item and an A–F grade. |
| Passive voice detection | Finds bullet points using passive voice and suggests active alternatives. |
| Buzzword detection | Flags overused or vague terms like "synergy" or "dynamic". |
| Weak phrase detection | Identifies weak opening phrases and suggests stronger replacements. |
| Readability score | Measures sentence and word complexity for professional readability. |
| Health filter | Filter health items by All / Errors / Warnings / Passed. |

---

## Data & History

| Feature | Description |
|---------|-------------|
| Auto-save | Resume is continuously saved to localStorage; auto-save indicator in the sidebar footer. |
| Undo / Redo | Up to 30-step undo/redo history via Ctrl+Z / Ctrl+Y (also toolbar buttons). |
| Session restore | Previous resume data is automatically reloaded on page refresh with a "Start fresh" option. |
| Version history | Saves named snapshots of the resume with star/delete management and quota protection. |
| Import validation | JSON backups are validated before load to prevent corrupted data from breaking the app. |
| Full reset | Clears all resume data and restarts the builder from the welcome screen. |

---

## Keyboard Shortcuts

| Shortcut | Action |
|----------|--------|
| `Ctrl/Cmd + Z` | Undo |
| `Ctrl/Cmd + Y` | Redo |
| `Escape` | Close any open drawer, modal, or dropdown |

---

## UI & Accessibility

| Feature | Description |
|---------|-------------|
| Collapsible sidebar | Desktop sidebar collapses from 240 px to 56 px icon-only rail. |
| Mobile drawer | Full-screen tools drawer on mobile, opened via the ☰ button. |
| Offline detection | Badge shown in the utility bar when the browser loses internet; download buttons disabled. |
| ARIA roles | Full ARIA labelling — tablist/tab/tabpanel, progressbar, alert/status, dialog, combobox. |
| Focus management | Focus moves to the first interactive element when modals and drawers open; Escape closes them. |
| Reduced motion | All animations respect `prefers-reduced-motion` and collapse to instant swaps. |
| Hover lift animations | Buttons and interactive cards lift slightly on hover for clear affordance. |
| Skeleton loaders | Shimmer placeholder shown while content is loading. |
| PDF retry with countdown | Auto-retries PDF generation after a cold-start timeout with a live countdown and manual retry option. |

---

## Welcome Screen

| Feature | Description |
|---------|-------------|
| Two-path onboarding | Start Fresh (guided form) or Import Resume (upload) presented as equal-weight choices. |
| Template preview row | Horizontal scrollable row of all 12 templates; selecting one sets it before entering the builder. |
| Load backup link | One-click link to restore a JSON backup directly from the welcome screen. |

---

## Backend (API)

| Feature | Description |
|---------|-------------|
| Resume parsing | Extracts structured data from uploaded PDF/DOCX using AI and returns JSON with confidence scores. |
| PDF generation | Compiles a LaTeX resume template server-side and streams back a PDF binary. |
| DOCX export | Generates a formatted Word document from resume JSON. |
| AI bullet enhancement | Rewrites weak bullet points to be more impactful and quantified. |
| Multiple template rendering | Jinja2 templating for 12 LaTeX resume designs on the backend. |

---

## Coming Soon

| Feature | Status |
|---------|--------|
| Dashboard | UI placeholder — not yet implemented. |
| Cover Letter builder | UI placeholder — not yet implemented. |
| Interview Prep | UI placeholder — not yet implemented. |

---

*Last updated: April 2026*
