# ResumeAI Development Plan

1. **Phase 1 — Workspace Initialization**: Empty directory setup, Python 3.14 `.venv`, React/Vite/TS/Tailwind frontend scaffold, dependency installation.
2. **Phase 2 — Frontend UI & Landing Page**: Design tokens, shadcn/ui-style primitives, SaaS landing page, responsive sidebar layout.
3. **Phase 3 — FastAPI Backend**: Core config, CORS, health check, modular REST API routers.
4. **Phase 4 — Auth & Neon PostgreSQL Integration**: bcrypt hashing, JWT access/refresh tokens, rate limiting, SQLAlchemy 2.x models with JSONB, Alembic migration `0001_initial_schema`.
5. **Phase 5 — Resume Upload & Extraction**: PyMuPDF & python-docx extraction, section parser, private file storage, user correction UI.
6. **Phase 6 — Job Description Processing**: Paste or upload JD, extract required/preferred/technical/soft skills, experience, education, responsibilities, keywords.
7. **Phase 7 — AI Resume Analysis & Skills Gap**: Matching/related/missing skill categorization, transparent weighted ATS-style score, curated learning resources.
8. **Phase 8 — AI Resume Generation**: Modular Gemini REST integration + deterministic local fallback + anti-fabrication verification guard.
9. **Phase 9 — Live Two-Column Editor & Templates**: Editable sections, add/delete/reorder, live preview across 4 templates (Modern, Minimal ATS, Corporate, Technical).
10. **Phase 10 — PDF & DOCX Exports**: ReportLab PDF and python-docx DOCX exports matching selected template and section order.
11. **Phase 11 — History, Dashboard & Application Tracker**: Versioned history, live DB KPIs, recent activities, full job application tracker CRUD.
12. **Phase 12 — Verification & Documentation**: Automated pytest suite, Alembic migration check, `npm run build`, runtime smoke test, docs.
