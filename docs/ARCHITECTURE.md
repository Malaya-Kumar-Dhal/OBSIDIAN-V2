# OBSIDIAN Architecture

## Overview

OBSIDIAN runs as a TypeScript React SPA backed by an Express server (`server.ts`) that serves the frontend (via Vite middleware in development) and handles protected admin controls and optional server-side Gemini inference.

All core simulation state transitions, scoring, replay hashing, and learning updates execute deterministically on the client/engine layer without requiring external API access.

## Core Simulation Engines (`src/engine/`)

| Engine | Primary Files | Responsibilities |
| --- | --- | --- |
| **GENESIS** | `genesis.ts`, `missionCatalog.ts` | Assembles isolated virtual worlds from compositional blueprints across 8 archetypes (`account_security`, `impersonation`, `privacy`, `incident_investigation`, `recovery`, `org_security`, `financial_fraud`, `infrastructure_ops`). Applies learner-driven `clueVisibility`, benign distraction emails, event pacing, concurrent alerts, system dependencies, and resource budgets. |
| **MIMIC** | `types.ts`, `nexus.ts` | Models fictional characters with behavioral states, persistent contextual memory, trust deltas (clamped to `[-12, 12]`), bounded objectives, and proactive triggers (`evaluateAutonomousCharacters`). |
| **PHANTOM** | `phantom.ts`, `scenarios.ts`, `missionCatalog.ts` | Provides 40 curated missions (5 per world) and generates compositional custom scenarios. `validateScenarioSafety` enforces `.example` domains and required objective structure. |
| **NEXUS** | `nexus.ts` | Central deterministic reducer/orchestrator for virtual app actions. Clamps `ADVANCE_TIME` to `[1, 30]` minutes, safely ignores unknown actions, updates `clockLabel`, computes cascading `systemDependencies` health (`healthy` / `degraded` / `offline`), tracks budget/time pressure, and guarantees idempotent `COMPLETE_MISSION` handling. |
| **CHRONOS** | `nexus.ts`, `src/pages/DecisionMultiverse.tsx` | Records immutable historical snapshots and deterministic state hashes. Enables branching counterfactual exploration and side-by-side comparison of security posture, privacy, synthetic loss, and recovery time. |
| **PSYCHE** | `psyche.ts` | Updates skill mastery using Bayesian Knowledge Tracing (`bktUpdate`), Elo-style ratings (`eloUpdate`), and uncertainty estimation (`getAverageUncertainty`). Computes active runtime adaptation parameters (`computeAdaptiveGameplayParams`) and prevents duplicate XP grants via `rewardedScenarioIds` and session guards. |
| **SENTINEL** | `src/components/apps/*`, `src/pages/SimulationWorkspace.tsx` | Connects simulated desktop apps (Mail, Browser, Chat, Files, Security, Network/Ops) to shared world state. Browser portals render synthetic credential placeholders as `readOnly`. |
| **ASCEND** | `src/pages/BehavioralIntelligence.tsx`, `src/store/useObsidianStore.ts` | Surfaces competency mastery, Elo ratings, uncertainty intervals, and mission progression across all 8 worlds. |

## Server, Admin Auth & AI Pipeline (`server.ts`)

- **Exportable App Factory:** `createObsidianApp({ mountVite })` allows integration tests in `src/engine/__tests__/engine.test.ts` to spin up ephemeral HTTP servers without binding the production port.
- **Admin Authentication:**
  - `/api/admin/*` routes require a valid ephemeral in-memory `Authorization: Bearer` token.
  - Passcodes are verified with `crypto.scrypt` and `crypto.timingSafeEqual`.
  - Setting `ADMIN_PASSCODE` permanently configures the passcode; if unset, `/api/admin/auth/claim` allows a one-time setup from the Admin Console.
  - Rate limiting protects auth endpoints, and response headers include `X-Content-Type-Options` and `Referrer-Policy`.
  - On the client, the Bearer token is stored strictly in React component state (never in `localStorage` or `sessionStorage`).
- **Gemini Model Governance & Resilience:**
  - Allowed models are strictly restricted to `['gemini-helium', 'gemini-3.5-flash-lite']`; deprecated or unknown models return HTTP `400`.
  - `gemini-3.5-flash-lite` enforces minimal thinking (`thinking_level: 'minimal'`).
  - Admin status explicitly distinguishes `keyConfigured` (`GEMINI_API_KEY` present) from `inferenceVerified` (confirmed live test call).
  - Responses always tag their source mode: `live`, `cached`, or `offline`.
  - Timeouts, HTTP `429` rate limits, empty outputs, and malformed JSON degrade gracefully to deterministic offline logic.
  - Generated character dialogue never mutates consequential world state directly.

## UI & Responsiveness

- Root wrapper enforces `overflow-x-hidden` to avoid horizontal scrolling.
- `VirtualDesktop.tsx` supports pointer-capture dragging (`touch-none`), corner window resizing (`resizeWindow`), world-specific accent theming, unread message badges, and full-bleed mobile windows with a compact taskbar launcher.
