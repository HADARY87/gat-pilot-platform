# AGENTS.md - Platform Governance (gat-pilot-platform)

## Core Architecture Guardrails
- **Question-Bank Independence:** Analytics, study plans, `ConceptLabPanel`, `BiDiSafeText`, and Cloudflare R2 video bindings must key off `skill_id` or `concept_id` (plus `batch_id` lifecycle), never hard-depend on mutable `question_id`.
- **Clean Batch Rotation:** Use `batch_id`, `is_active`, `retired_at`, and `swap_question_batch` only after full validation.
- **RTL / LTR & Math Hygiene:** Import `BiDiSafeText` directly from `src/components/math/BiDiSafeText.tsx` to prevent circular chunk warnings.
- **Zero-Regression Changes:** Keep edits surgical, preserve `UTF-8` without `BOM`, and run `npx tsc --noEmit` and `npm run build` before closing any task.

## Five Specialized Agents
1. **Schema & Ingestion Agent:** Validates `master_bank_template.json`, `238` skills coverage, `concept_id`, `cognitive_mode`, `content_hash`, and SQL migrations.
2. **Pedagogy & Autopsy Agent:** Enforces `trigger_hint`, `core_solution`, `distractor_map`, `MistakeNotebookPage` autopsy actions, and `StudyPlanCard` weekly export accuracy.
3. **Interactive Labs Agent:** Maintains `ConceptLabPanel` Tahsili modes (`graph-sandbox`, `law-proportionality`, `reaction-explorer`, `compare-hotspot`), GAT indicators, STEP evidence highlighting, and `skill_fallback`.
4. **Media & R2 Pipeline Agent:** Verifies `D:\videos_ready/<skill_id>.mp4` naming, R2 public URLs, and non-destructive SQL attachment scripts.
5. **Release & Guardrail Agent:** Runs `tsc --noEmit`, `vite build` (zero circular re-export warnings), RLS/RPC checks, and deployment sign-off.

## Release Guardrail Checklist
- [ ] `npx tsc --noEmit` exits `0`.
- [ ] `npm run build` exits `0` with zero `circular re-export` warnings.
- [ ] No leftover `*.bak` or untracked temporary artifacts in `src/`.
- [ ] Batch swap (`swap_question_batch`) verified only on staged `batch_id` with `empty_skills = 0`.

## Admin Reporting Routing
- Write full audit outputs locally to `reports/agent_audit.md` (terminal and CI logs stay out of the admin UI).
- Escalate only operational blockers (`severity = 'blocker'`, `empty_skills > 0`, batch rotation conflicts, or missing R2/lab bindings) into `public.agent_audit_reports` for `AdminPanelPage`.