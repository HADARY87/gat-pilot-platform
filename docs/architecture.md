# System Architecture & Engineering Guardrails
**Project:** Saudi GAT Adaptive Platform (`gat-pilot-platform`)  
**Enforcement Level:** MANDATORY — AI coding agents (Antigravity) MUST read and comply with every rule in this file before writing or modifying code.

---

## 1. Technology Stack (Zero-Cost Production-Grade)

| Layer | Selected Technology | Engineering Rationale |
| :--- | :--- | :--- |
| **Frontend Framework** | **React 18 + TypeScript + Vite** | Static SPA output deploys cleanly to Cloudflare Pages with zero SSR edge-adapter friction, instant transitions between timed questions, and full type safety. |
| **Styling & RTL** | **Tailwind CSS v3/v4** (Logical Properties: `ms-`, `me-`, `ps-`, `pe-`, `text-start`) | Native RTL alignment without CSS hacks; mobile-first responsive utilities. |
| **Math Rendering** | **KaTeX** (`katex` + safe wrapper component) | Sub-millisecond math rendering for fractions, roots, exponents, and geometry expressions inside Arabic prose. |
| **PWA Support** | **`vite-plugin-pwa`** (Web App Manifest + Service Worker) | Enables "Add to Home Screen" on iOS Safari & Android Chrome, bypassing 30% app store commissions. |
| **Backend & Database** | **Supabase** (PostgreSQL + Auth + RPC Functions + RLS) | Open-source PostgreSQL core ensuring portability and zero vendor lock-in. |
| **Hosting, Storage & Cron** | **Cloudflare Pages** (App) + **Cloudflare R2** (Geometry Images) + **Cloudflare Workers** (Keep-Alive & Weekly Cron) | Free commercial hosting, 10GB free object storage with zero egress fees, and low latency across Saudi Arabia. |
| **Routing & State** | **React Router v6** + **TanStack Query (React Query)** | Clean client routing, optimistic UI, caching, and reliable loading/error states. |

---

## 2. Five Non-Negotiable Architectural Guardrails (Day-1 Rules)

### Guardrail 1: Universal UUID Primary Keys (Migration-Ready)
- **Rule:** Every database table MUST use `UUID` (`DEFAULT gen_random_uuid()`) as its Primary Key. **NEVER** use `SERIAL` or `BIGSERIAL` auto-increment integers for business tables.
- **Why:** Guarantees conflict-free **Zero-Downtime PostgreSQL Logical Replication (WAL/CDC)** if migrating to an in-Kingdom KSA server (PDPL compliance / enterprise scale).

### Guardrail 2: Decoupled Media Storage (Cloudflare R2 Relative Paths)
- **Rule:** Never store full domain URLs (e.g., `https://xyz.supabase.co/...`) in the database for geometry diagrams or question images. Store ONLY relative paths (e.g., `gat/quant/geo-014.webp`).
- **Implementation:** Construct full URLs exclusively via a central helper using `import.meta.env.VITE_MEDIA_BASE_URL` (pointing to Cloudflare R2 public custom domain or `r2.dev`).

### Guardrail 3: Strict Data Access Layer Isolation (`src/services/`)
- **Rule:** React components (`src/components/`, `src/features/`, `src/pages/`) are **STRICTLY FORBIDDEN** from importing `supabase` directly or executing raw queries.
- **Implementation:** All database reads, writes, RPC calls, and Auth operations MUST live inside `src/services/*.service.ts` behind clean TypeScript interfaces (`src/types/domain.ts`).
- **Why:** Enables swapping backend providers or adding a custom API layer later by editing only `src/services/` without touching a single UI screen.

### Guardrail 4: Zero-Leak Answer Protection (Server-Side RLS + RPC)
- **Rule:** The browser client MUST NEVER receive `correct_option`, `explanation`, or `distractor_explanations` when fetching an unanswered question.
- **Implementation:**
  1. Students query a sanitized PostgreSQL **View** (`public_questions_view`) or **RPC** (`get_session_questions`) that strips answer columns.
  2. When the student selects an option, the client calls a `SECURITY DEFINER` PostgreSQL RPC (`submit_answer(p_session_id, p_question_id, p_selected_option, p_time_spent_sec)`).
  3. The database validates the answer server-side, records the attempt, updates the SRS mistake notebook if wrong, and returns `{ is_correct, correct_option, explanation, selected_distractor_reason, speed_status }` ONLY for that submitted question (or holds feedback until session end in CBT Simulator mode).

### Guardrail 5: Modular Multi-Exam Hierarchy (`exams` Root Table)
- **Rule:** Never hardcode "GAT" assumptions into the core quiz engine logic. Every section, skill, question, session, and plan links upward to an `exam_id` from the `exams` table.
- **Why:** Expanding to **Tahsili (التحصيلي)** or **STEP** later becomes a pure data insertion task rather than a codebase rewrite.

---

## 3. Standard Folder Structure

```text
gat-pilot-platform/
├── docs/
│   ├── PRD.md                 # Locked Product Requirements
│   ├── architecture.md        # This file (Mandatory Guardrails)
│   ├── schema.sql             # Production PostgreSQL Schema + RLS + RPCs
│   └── tasks.md               # Atomic Task-Driven Execution Checklist
├── public/
│   ├── icons/                 # PWA icons (192x192, 512x512)
│   └── manifest.webmanifest
├── src/
│   ├── config/
│   │   └── env.ts             # Validated Vite env variables
│   ├── lib/
│   │   ├── supabaseClient.ts  # Singleton client (imported ONLY by src/services/)
│   │   └── media.ts           # Builds R2 image URLs from relative paths
│   ├── types/
│   │   └── domain.ts          # Core TypeScript interfaces (Exam, Question, Attempt, etc.)
│   ├── services/              # ISOLATED DATA ACCESS LAYER (DAL)
│   │   ├── auth.service.ts
│   │   ├── exam.service.ts
│   │   ├── practice.service.ts
│   │   ├── analytics.service.ts
│   │   ├── subscription.service.ts
│   │   └── report.service.ts
│   ├── components/
│   │   ├── ui/                # Reusable RTL-safe primitives (Button, Card, Modal, Timer)
│   │   └── math/
│   │       └── MathText.tsx   # Mixed Arabic RTL + KaTeX inline/block renderer
│   ├── features/
│   │   ├── auth/              # Login, Register, Onboarding
│   │   ├── dashboard/         # Student Dashboard & Daily Plan
│   │   ├── quiz-engine/       # Diagnostic, Daily Drill, Mistake Review, CBT Simulator
│   │   ├── parent-report/     # Public shareable Parent Report view
│   │   └── admin/             # Lightweight Admin Panel (Questions & Access Codes)
│   ├── App.tsx
│   └── main.tsx
├── .env.example               # Template committed to Git (NO real secrets)
├── .env.local                 # Local secrets (Git-ignored)
└── package.json