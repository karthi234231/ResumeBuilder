# ResumeBuilder — Enterprise Feature Roadmap

This file is an index. All detailed feature plans are split by phase:

| Phase | File | Focus | When |
|---|---|---|---|
| **Phase 1** | [PHASE1_FRONTEND_FEATURES.md](PHASE1_FRONTEND_FEATURES.md) | Frontend — Side-by-side live editor, GUVI-grade ATS engine, fast form UX, template-first flow | Start now |
| **Phase 2** | [PHASE2_BACKEND_FEATURES.md](PHASE2_BACKEND_FEATURES.md) | Backend — Auth, cloud save, AI parser, JD matching, DOCX export, rate limiting, CI/CD | After Phase 1 |

## Quick Summary

### Phase 1 — Frontend (Zero backend changes needed)
- Template-first flow: user picks template before filling the form
- Side-by-side live preview (like Overleaf) — HTML/CSS render, no API call, instant updates
- GUVI-grade ATS scoring: circular score donut, Quick Wins panel, role-specific keyword DB (2000+ skills), per-bullet impact scores (0–10), industry benchmarks
- Fast form UX: skill tag autocomplete, month/year pickers, paste-to-parse, "Generate Summary" button, GitHub auto-fill in Projects
- Improved step components: real-time validation, buzzword detector, readability score, inline bullet enhancer

### Phase 2 — Backend (Builds on Phase 1)
- User auth via Supabase (email + Google OAuth, free)
- Cloud resume storage with PostgreSQL + Row Level Security
- Resume versioning (last 20 snapshots per resume)
- AI-powered resume parser with HuggingFace NER + multi-column PDF support
- JD matching API with TF-IDF cosine similarity (scikit-learn, free)
- DOCX export via python-docx
- Bullet point enhancement via Google Gemini free API
- Rate limiting via Upstash Redis (free)
- PDF caching via Supabase Storage (free)
- Email delivery via Resend (free, 100/day)
- GitHub Actions CI/CD (free for public repos)

## Cost
**Total monthly cost: $0** — all free tiers.
