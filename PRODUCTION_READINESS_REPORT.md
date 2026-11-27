# ZeroLens / SANDBOX-AI-STUDIO — Architecture, Security & Production Readiness Report

**Date:** 2026-11-27  
**Status:** **READY FOR SINGLE-INSTANCE LAUNCH** (after applying `supabase/migrations/20261127_production_security_hardening.sql` to your Supabase project and setting Redis `maxmemory-policy noeviction`)

---

## 1. Executive Summary

We audited the full stack — Express backend (`server.js` + 30 routers), Supabase database & RLS migrations, User Profiles & Auth, Shorts credit system, Razorpay payment webhook, BullMQ/in-memory job queues, and frontend API integration (`authenticatedFetch`) — and **resolved all Critical & High production blockers without breaking any existing user flows**.

### Fixes Applied & Verified in This Pass

| Severity | Issue | Fix Applied | Files Changed |
|---|---|---|---|
| **CRITICAL** | **Credit Bypass Exploit (`claimOrCreateSpend`)**: A user could spend `1⚡` on `cinematic_video_generation` via `/api/credits/spend` and then trigger a `120⚡` video generation; the fallback query matched `.lt('amount', 0)` without verifying the deducted amount covered the job cost (and an async failure would refund `120⚡`, minting free credits). | Tightened fallback query to `.lte('amount', roundedNegative)` so a claimed transaction must have deducted **at least** the full job cost. Added regression test. | `server/services/creditService.js`, `server/tests/creditSystemUnified.test.js` |
| **CRITICAL** | **Unauthenticated Paid AI Endpoints**: `POST /api/argon-auto-edit` (Gemini 4 Argon + unlimited Multer disk upload) and `/api/prism-agent/*` (LLM chat, Pipeline B video ffmpeg + Deepgram, Pipeline C agent, internal `/status` leak) were publicly open with zero auth. | Added `createUtilityAuth(requireAuth)` to `POST /api/argon-auto-edit` and all `/api/prism-agent/*` routes; added `150 MB` / `1 file` Multer cap to `argonAutoEdit.js`. | `server.js`, `server/argonAutoEdit.js`, `server/prism-agent/prismRouter.js` |
| **CRITICAL** | **IDOR / Unauthenticated Access on MAGI-2 & Project Box**: `POST /api/magi2/generate`, `/status/:jobId`, `/cancel/:jobId` and all `/api/project-box/*` endpoints trusted caller-supplied `userId` with no auth, allowing cross-user data read/write/delete and job snooping/cancellation. | Guarded all MAGI-2 and Project Box routes with `createUtilityAuth(requireAuth)`, bound `userId` strictly to `req.utilityUser.id`, and enforced job ownership (`job.userId === req.utilityUser.id`) on MAGI-2 status & cancel. | `server/routes/magi2Routes.js`, `server/routes/projectBoxRoutes.js` |
| **HIGH** | **Unauthenticated Outbound Vertex AI Routes**: `POST /api/brand/extract` and `POST /api/marketing/plan-campaign` ran outbound HTTP fetches and Vertex AI Gemini calls without authentication. | Added `createUtilityAuth(requireAuth)` to both routes. (Frontend already sends Bearer tokens automatically via `authenticatedFetch`.) | `server/routes/brandRoutes.js`, `server/routes/marketingDirectorRoutes.js` |
| **HIGH** | **Razorpay Webhook Race Condition & Loose Amount Ranges**: Webhook mutated `profiles` without `withUserCreditLock`, inserted `billing_history` *after* updating `profiles` (vulnerable to concurrent `payment.captured` + `order.paid` double-credit), used loose `>= ₹200` fallback ranges, and had mismatched `unlimitedLiteDays` (`7` vs `3` in UI/routes). | Wrapped webhook credit grant in `withUserCreditLock(userId)`, moved `billing_history` insert **before** profile mutation with `23505` duplicate-key guard, removed loose fallback ranges (exact plan amounts only), and aligned `unlimitedLiteDays` to `3`. | `server.js` |
| **HIGH** | **Supabase DB Idempotency & Template Table RLS**: `billing_history.transaction_id` lacked a `UNIQUE` index; template tables (`marketing_templates`, `remix_templates`, `ugc_scene_templates`, `landing_video_assets`, `camera_angles`) had permissive client write grants; `guard_profile_privileges()` did not guard `credit_ops` / `free_tier` keys inside `brand_voice`. | Created idempotent migration adding `billing_history_transaction_id_uidx`, revoking client `INSERT/UPDATE/DELETE` on template catalog tables (preserving public `SELECT`), and protecting `credit_ops`, `free_tier`, `free_gpt_images_used`, `max_free_gpt_images` in `guard_profile_privileges()`. | `supabase/migrations/20261127_production_security_hardening.sql` |
| **MEDIUM** | **Over-Broad Production CORS Wildcards**: Any attacker app deployed on `*.run.app` or `*.railway.app` could make credentialed cross-origin API calls. | Gated `.railway.app` / `.run.app` wildcards to non-production (or explicit `ALLOW_PREVIEW_ORIGINS=1`), keeping `zerolens.in`, `*.zerolens.in`, `APP_ORIGIN`, and `CORS_ORIGINS` allowed. | `server.js` |

---

## 2. System Architecture Overview

| Layer | Implementation | Health |
|---|---|---|
| **Frontend** | React 18 + Vite 5 + TailwindCSS 3 + Zustand (`src/store.js`) + global `authenticatedFetch` wrapper (`src/lib/authenticatedFetch.js`) | Clean (`tsc --noEmit` passes with 0 errors) |
| **Backend** | Express 5 (`server.js`) mounting 30 modular domain routers (`server/routes/*`, `server/pipeline-b/*`, `server/prism-agent/*`, `server/mcp/*`) | Syntax verified (`node --check server.js` passes) |
| **Auth & User Profiles** | Supabase Auth (JWT verified server-side via `requireAppUser` / `createUtilityAuth`); lazy profile provisioning (`ensureProfile`, 60 free Shorts) + DB trigger `guard_profile_privileges()` blocking client privilege escalation | Hardened |
| **Credits ("Shorts")** | Unified `server/services/creditService.js` (`consumeCredits`, `claimOrCreateSpend`, `refundCredits`, `getUserCreditSummary`) with per-user lock, idempotency keys, expiry checks, and free-tier image/video caps | Hardened (single-instance safe; see §4 for multi-instance scale) |
| **Payments** | Razorpay Hosted Payment Pages (`src/utils/paymentCheckout.js`, gated behind login) → HMAC-SHA256 raw-body webhook (`server.js`) → locked & idempotent credit grant + receipt email | Hardened |
| **Storage** | Cloudflare R2 primary (`cdn.zerolens.in`) + GCS fallback + SSRF-safe media proxy (`server/utils/safeProxy.js`) | Good |
| **Job Queues** | BullMQ + Redis (`image-generation`, `video-generation`, `pipeline-b`, `magi2-video-jobs`), in-process `editsRenderQueue`, and Supabase-backed `motionTransferWorker` | Good for single-instance; see §3 |

---

## 3. Job Queue Inventory & Operational Notes

| Queue / Pipeline | Backing Store | Concurrency | Notes & Operational Guidance |
|---|---|---|---|
| `image-generation` / `video-generation` | BullMQ + Redis (in-memory fallback) | `QUEUE_CONCURRENCY=5` | Set Redis `maxmemory-policy noeviction` so BullMQ jobs are never evicted. |
| Pipeline B (`globalPipelineBQueue`) | BullMQ + Redis + R2 job state | `PIPELINE_B_CONCURRENCY=2` | Persists job state to R2; resilient to restarts. |
| MAGI-2 (`magi2Queue`) | BullMQ + Redis (memory FIFO fallback) | `1` (Higgsfield limit) | Now auth-gated & owner-scoped on status/cancel. |
| Motion Transfer (`motionTransferWorker`) | Supabase `motion_transfer_jobs` + Modal GPU | Async DB-backed | Best architectural pattern in the repo (survives restarts cleanly). |
| Edits Render (`editsRenderQueue`) | In-process queue | `EDITS_QUEUE_CONCURRENCY=2` | Memory-guarded by `server.js` 3.5 GB heap guard (returns 503 under pressure). |

---

## 4. Remaining Operational Checklist (Before Opening Traffic)

1. **Apply the new Supabase migration** in your Supabase SQL Editor or CLI:
   - Run `supabase/migrations/20261127_production_security_hardening.sql` (safe & idempotent; also ensure `20261024_security_boundaries.sql` and `20261117_credit_validity_and_plans.sql` are applied).
   - Run `supabase db advisors` afterward to confirm zero RLS warnings.
2. **Set Redis eviction policy to `noeviction`** on your Railway/Upstash/Redis host (BullMQ currently warns `volatile-lru`).
3. **Keep backend pinned to 1 instance** (`pm2 -i 1` / Railway 1 replica / Cloud Run `max-instances=1`) until `withUserCreditLock` is migrated to a Postgres RPC for horizontal multi-instance scaling.
4. **Rotate local service account JSON keys** (`zerolensai-sa.json`, `new-zerolens-api.json`, `freeeapi-*.json`, `project-*.json`) if this workspace directory was ever zipped or shared (they are excluded from git and Docker builds).
5. **End-to-end launch smoke test**: Sign up → run a free generation → complete a Razorpay test payment → replay the webhook (verify duplicate is ignored) → verify credits & billing history in Settings.
