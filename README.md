# ResumeForge

> **Build, optimize, and export professional resumes in minutes.**  
> Live → [resumeforge-kj.netlify.app](https://resumeforge-kj.netlify.app)

---

## What is ResumeForge?

ResumeForge is a full-stack resume builder that combines a clean guided form with professional LaTeX PDF generation, AI bullet enhancement, ATS scoring, and job description matching — all in one place. No login required. Everything saves locally in your browser.

---

## Features

### Resume Building
- 9-section guided form: Personal · Summary · Experience · Education · Skills · Projects · Certifications · Achievements · Custom Sections
- Drag-and-drop bullet point reordering
- Duplicate entries with one click
- Undo / redo (30 history states)
- Dark and light theme

### PDF Export — 12 Professional Templates
All templates are compiled with LaTeX for pixel-perfect typography.

| Template | Style |
|----------|-------|
| **Modern** | Clean two-tone with accent bar |
| **Classic** | Traditional chronological |
| **Minimal** | Ultra-clean, white-space focused |
| **Bold** | Strong headings, high contrast |
| **Academic** | Publication-ready academic CV |
| **Compact** | Fits more content, tighter spacing |
| **Elegant** | Refined serif typography |
| **Executive** | Senior professional, premium feel |
| **Sharp** | Geometric accents |
| **Stellar** | Modern gradient-touched |
| **Swiss** | Grid-based, design-influenced |
| **Tech** | Developer-optimized layout |

### Export Formats
- **PDF** — LaTeX-compiled, print-ready
- **DOCX** — Formatted Word document
- **Plain Text** — ATS-safe plain text
- **LaTeX Source** — Raw `.tex` for manual editing

### Resume Parsing (Upload & Auto-Fill)
Upload an existing PDF or DOCX resume and the parser auto-fills every section:
- Layout-aware extraction using PyMuPDF bounding boxes
- Font-size and bold detection for accurate section heading classification
- Multi-column layout detection (KMeans clustering)
- Date normalization to consistent `Mon YYYY` format
- Skill alias matching (`nodejs` → `Node.js`, `k8s` → `Kubernetes`)
- Fuzzy skill matching via `difflib` (0.88 cutoff)
- Optional Gemini Vision fallback for scanned PDFs and complex layouts
- Per-field confidence scoring returned with every parse result
- Progressive auto-fill animation showing each section as it populates

### AI Bullet Enhancement
- Enterprise-grade rewrites with strong action verbs
- 7 domain profiles: Backend · Frontend · Data · DevOps · Leadership · Testing · General
- 3 angle alternatives per bullet: Impact · Leadership · Technical
- 15-second async Gemini API call with local rule-based fallback

### ATS & Job Description Tools
- **ATS Scorecard** — Compliance check (quantified achievements, action verbs, contact info, formatting)
- **JD Analysis** — Paste any job description and get keyword match %, missing critical keywords, and suggestions
- **Skills Gap Analyzer** — Role-specific keyword database for 11 job roles
- **Resume Health Panel** — Section completeness + structural quality scoring
- **Completeness Score** — Visual progress indicator across all sections

### Sharing & Collaboration
- Generate a shareable read-only link for your resume
- Anonymous mode — hides personal contact info from the public view
- View count tracking per shared link
- Links stored locally; no server or database required

### Section Management
- Drag-and-drop section reordering
- Custom section ordering persists across sessions
- Styling controls: font scale, accent color

---

## Tech Stack

### Frontend
| Technology | Version | Purpose |
|-----------|---------|---------|
| Next.js | 14.2.3 | App framework (static export) |
| React | 18.3.1 | UI |
| TypeScript | 5.4.5 | Type safety |
| Tailwind CSS | 3.4.3 | Styling |
| Zustand | 4.5.2 | State management + localStorage persistence |
| dnd-kit | 6.1.0 | Drag-and-drop |
| Framer Motion | 11.2.9 | Animations |
| Lucide React | — | Icons |

### Backend
| Technology | Version | Purpose |
|-----------|---------|---------|
| FastAPI | 0.111.0 | REST API |
| PyMuPDF (fitz) | 1.24.3 | PDF text + layout extraction |
| python-docx | 1.1.2 | DOCX parsing and generation |
| Jinja2 | 3.1.4 | LaTeX template rendering |
| scikit-learn | 1.4.2 | TF-IDF JD matching + column detection |
| Pydantic | 2.7.1 | Data validation |
| google-genai | ≥1.5.0 | Gemini Vision (optional) |

---

## API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| `POST` | `/api/parse-resume` | Upload PDF/DOCX → structured JSON |
| `POST` | `/api/generate-pdf` | Resume JSON + template → compiled PDF |
| `POST` | `/api/export/docx` | Resume JSON → formatted DOCX |
| `POST` | `/api/enhance-bullet` | Single bullet → AI-enhanced version |
| `POST` | `/api/enhance-bullet/alternatives` | Single bullet → 3 angle variants |
| `POST` | `/api/enhance-bullets` | Batch bullet enhancement |
| `POST` | `/api/match-jd` | Resume + JD → TF-IDF cosine similarity score |
| `POST` | `/api/match-jd/quick` | Resume + JD → fast keyword count score |
| `GET`  | `/health` | Health check |

---

## Project Structure

```
ResumeBuilder/
├── frontend/
│   ├── app/
│   │   ├── builder/          # Main resume builder
│   │   ├── r/[slug]/         # Shareable resume viewer
│   │   └── page.tsx          # Landing page
│   ├── components/
│   │   ├── steps/            # Form step components (9 steps)
│   │   ├── ATSScorecard.tsx
│   │   ├── JDAnalysisPanel.tsx
│   │   ├── ResumeHealthPanel.tsx
│   │   ├── PlainTextExportPanel.tsx
│   │   └── ShareableResumePanel.tsx
│   ├── store/
│   │   └── resumeStore.ts    # Zustand store (all state)
│   ├── lib/
│   │   ├── ats/              # ATS rules + keyword database
│   │   ├── bulletEnhancer.ts
│   │   ├── jdAnalysis.ts
│   │   └── resumeHealth.ts
│   └── types/resume.ts       # TypeScript interfaces
│
└── backend/
    ├── main.py               # FastAPI app + CORS
    ├── routes/               # API route handlers
    ├── services/
    │   ├── parse_service.py  # Resume parser (regex + Gemini)
    │   ├── template_service.py
    │   └── latex_service.py  # LaTeX compilation
    ├── models/resume.py      # Pydantic models
    └── templates/            # 12 LaTeX .tex.jinja2 templates
```

---

## Local Development

### Prerequisites
- Node.js 20+
- Python 3.10+
- LaTeX: [TeX Live](https://tug.org/texlive/) (Linux/macOS) or [MiKTeX](https://miktex.org/) (Windows)
  - Requires `xelatex` and `pdflatex` on PATH

### Frontend

```bash
cd frontend
npm install --legacy-peer-deps
npm run dev
# → http://localhost:3000
```

### Backend

```bash
cd backend
python -m venv venv
source venv/bin/activate      # Windows: venv\Scripts\activate
pip install -r requirements.txt

# Optional: improved name/location NER
python -m spacy download en_core_web_sm

cp .env.example .env
# Edit .env: add GEMINI_API_KEY (optional, free at https://aistudio.google.com)

uvicorn main:app --reload --port 8000
# → http://localhost:8000
```

### Environment Variables

**Backend `.env`**
```env
# Optional — enables Gemini Vision for scanned PDF parsing and AI bullet enhancement
GEMINI_API_KEY=your_key_here
```

**Frontend `.env.local`**
```env
NEXT_PUBLIC_API_URL=http://localhost:8000
```

---

## Deployment

### Frontend — Netlify

The `frontend/netlify.toml` handles everything:
- Build: `npm run build` (static export to `out/`)
- Redirect: `/* → /index.html` (SPA catch-all for shareable links)
- Node 20, `--legacy-peer-deps`

Push to `main` → Netlify auto-deploys.

### Backend — Render / Railway / Fly.io

Requires a server with LaTeX installed. Example for Render:

1. Build command: `pip install -r requirements.txt`
2. Start command: `uvicorn main:app --host 0.0.0.0 --port $PORT`
3. Environment variable: `GEMINI_API_KEY`
4. Add LaTeX to your Docker image or build environment

Then set `NEXT_PUBLIC_API_URL` in Netlify environment variables to your deployed backend URL.

---

## Data Privacy

- **No account required** — zero sign-up, zero friction
- **All resume data stays in your browser** — localStorage only; nothing is sent to any server unless you click Download
- **Shareable links** — stored in the browser of the device that created them; no cloud storage
- **Gemini API** — only called when `GEMINI_API_KEY` is configured on the backend; text is sent to Google's API under their privacy policy

---

## Roadmap

- [ ] Collapsible sidebar navigation (in-progress — see UI_DESIGN_PLAN.md)
- [ ] Mobile-first responsive redesign
- [ ] Inline template picker (no scrolling required)
- [ ] Cover letter generator
- [ ] Interview preparation module
- [ ] Version history with named snapshots

---

## License

MIT — free to use, modify, and deploy.

---

*Built with Next.js · FastAPI · LaTeX · Gemini · Tailwind CSS*
