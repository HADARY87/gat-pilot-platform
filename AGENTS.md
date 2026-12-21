# AGENTS.md - Al-Safwa Platform (gat-pilot-platform)

## 1. Non-Negotiable Engineering Guardrails
- **Zero Regression:** Never break existing `GAT` or `STEP` routes, `SRS` queues, database tables, or `Supabase RLS` policies while upgrading or adding `Tahsili`.
- **Approval Gate (`Human-in-the-Loop`):** Never run `wrangler deploy`, destructive `SQL`, or production data mutations without explicit user approval after reviewing the `diff`.
- **Anti-Clutter UI Rule:** Upgrade existing components in place (`AnswerFeedbackPanel.tsx`, `MistakeNotebookPage`, `StudyPlanCard.tsx`); embed `ConceptLabPanel` as a collapsible drawer rather than adding redundant tabs or duplicate boxes.
- **Brand & Direction Lock:** Preserve the dark emerald-gold editorial identity (`LandingPage.tsx`), isolate `LTR` math/units/code inside `GAT` & `Tahsili` via `unicodeBidi: 'isolate'`, maintain strict `LTR` integrity for `STEP`, and validate all `KaTeX` (`$...$`) delimiters.
- **Zero-Media Repo Discipline:** Never commit `.mp3`, `.wav`, `.mp4`, or `video-factory` outputs into `src/` or `gat-pilot-platform_code_only.zip`. Store all media strictly on `Cloudflare R2`.
- **Secrets Isolation:** Keep all API keys and `Supabase` service credentials exclusively in environment variables; never hardcode them in client code.

## 2. Unified Multi-Track Standards (`GAT` • `STEP` • `Tahsili`)
- **Clean Launch Swap:** Tag every question across all 3 tracks with `batch_id` (`pilot_seed_v1` vs `launch_v1`), `is_active`, and `retired_at` so 100% of pilot questions can be swapped at launch without breaking student history.
- **Sustainable Video Linking:** Link videos on `Cloudflare R2` strictly to `skill_id` (`GAT` / `STEP`) or `concept_id` (`Tahsili`) — never `question_id`.
- **3-Line Distractor Anatomy:** Standardize lightweight explanations across all tracks using `trigger_hint`, `core_solution`, and `distractor_map`.
- **Tahsili Blueprint (`ETEC`):** `25%` each (`math`, `physics`, `chemistry`, `biology`), `20%` Grade 10 / `30%` Grade 11 / `50%` Grade 12, simulator `5x22` (`110` questions / `125` min, no calculator).

## 3. Specialized Agents & Permission Boundaries

| Agent | Responsibility | Permission Limit |
| :--- | :--- | :--- |
| **Bank Curator** | Deduplication (`content_hash`), `KaTeX` / `RTL` (`GAT` & `Tahsili`) and `LTR` (`STEP`) validation, staging drafts (`pilot_seed_v1` / `launch_v1`) | Writes to staging/draft files only; cannot publish |
| **Concept & Lab Author** | Authors `3-Line Distractor Anatomy`, subject comparisons, and `lab_config_json` for `ConceptLabPanel` across all 3 tracks | Drafts JSON/SQL migrations; requires review |
| **QA & Telemetry** | Flags anomalous error rates, slow skills/concepts, and feeds weekly summary export in `StudyPlanCard.tsx` | Read-only analytics + issue reports |
| **Release Guardrail** | Runs `npx tsc --noEmit`, `npm run build`, verifies `0` leaked media in code-only zip | Blocks release on any check failure; deploy requires approval |
| **Growth & Audience** | Converts frequent `GAT`, `STEP`, and `Tahsili` traps into brand-locked short content linking to `/diagnostic` with `UTM` tags | Drafts copy/scripts only; no autonomous posting or ad spend |

## 4. Verification Before Closing Any Task
1. Run `npx tsc --noEmit` with zero errors.
2. Run `npm run build` and confirm clean `dist/` output.
3. Confirm no audio/video files were added to tracked source directories.
