# AGENTS.md — Al-Safwa Platform Governance (GAT, Tahsili, STEP)

- **Brand & Scope:** Preserve existing UI structure; no redundant tabs or duplicate components. Protect `0184f84a-b58b-401e-909c-dfa92219b899` and `01a17901-c4d9-40d0-a170-78935cddbff8`.
- **RTL / LTR Isolation:** Wrap mixed formulas, English terms, and `STEP` prompts with `dir="auto"` or `dir="ltr"` and `unicodeBidi: 'isolate'`.
- **Media Guardrail:** Never commit heavy binaries (`.mp4`, `.mov`, `.wav`, `.mp3`, `.zip`) to Git. Store videos on Cloudflare R2 keyed by `concept_id` / `skill_id` (`60-150s`).
- **Build Gates:** Run `npx tsc --noEmit`, `npm run build`, and `node scripts/tahsili-factory/validate-questions.mjs` before closing any task. Deploy via `wrangler deploy` only when explicitly requested.

## ConceptLabPanel, PanelErrorBoundary, and retired_at Hygiene
- Keep ConceptLabPanel ("المختبر التفاعلي") wrapped in PanelErrorBoundary, mounted below AnswerFeedbackPanel in QuizSessionPage.tsx, and wired to 
ormalizeDistractorMap and esolveTrackDirection from src/lib/questionRenderGuard.ts.
- Keep normal session queries in src/lib/examQueries.ts filtered with etired_at IS NULL; allow retired rows only in explicit admin/archive views.