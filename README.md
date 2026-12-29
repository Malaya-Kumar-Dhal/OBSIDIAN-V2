# OBSIDIAN

**Experience the Threat. Master the Defence.**

OBSIDIAN is an interactive cybersecurity simulation platform where learners explore isolated, fictional digital environments, respond to evolving security incidents, interact with autonomous characters, and inspect counterfactual decision timelines.

All domains use `.example`, all synthetic IP addresses use RFC 5737 documentation ranges (`192.0.2.x`, `198.51.100.x`), and all credentials, accounts, transactions, and messages stay strictly inside the simulation.

## Eight Simulation Engines

- **GENESIS** — Compositional procedural digital world generation with adaptive clue visibility, benign distractions, escalating event timing, system dependencies, and resource budgets.
- **MIMIC** — Autonomous character intelligence with persistent memory, trust scores, bounded objectives, and proactive check-in triggers.
- **PHANTOM** — Controlled incident generation across 8 scenario archetypes and safety validation enforcing `.example` domains and required objectives.
- **NEXUS** — Persistent world state and deterministic event orchestration with bounded action parameters, cascading system health, and idempotent mission completion.
- **CHRONOS** — Decision Multiverse PRO featuring deterministic replay, branching decision graphs, historical snapshots, and counterfactual outcome comparison.
- **PSYCHE** — Adaptive learner modeling combining Bayesian Knowledge Tracing (BKT), Elo-style competency ratings, uncertainty estimation, and duplicate XP prevention.
- **SENTINEL** — Incident investigation, artifact inspection, and recovery workflows across virtual desktop applications.
- **ASCEND** — Personalized learning progression and competency tracking across all simulation domains.

## Simulation Worlds & Catalog

OBSIDIAN includes **8 distinct worlds** with **5 curated missions per world (40 total missions)**:

1. Student Life
2. Personal Finance
3. Corporate Employee
4. Small Business Owner
5. IT / SOC Operations (and remaining worlds in the World Selection catalog)

Every virtual desktop renders world-specific wallpapers and accents with draggable, resizable, touch-friendly windows and responsive small-screen app handling.

## Environment Variables

Copy `.env.example` to `.env` for local development (in AI Studio, configure secrets via **Settings > Secrets**):

```env
GEMINI_API_KEY="MY_GEMINI_API_KEY"
ADMIN_PASSCODE=""
GEMINI_MODEL="gemini-helium"
APP_URL="MY_APP_URL"
```

- `GEMINI_API_KEY` — Optional server-side key enabling live Gemini dialogue and artifact analysis. All deterministic simulation features run offline without it.
- `ADMIN_PASSCODE` — Optional server-side passcode protecting `/api/admin/*` routes. If unset in preview/local environments, the Admin Console presents a one-time setup flow to claim a passcode hashed with `scrypt` on the server.
- `GEMINI_MODEL` — Optional default model override from the allowed list: `gemini-helium` or `gemini-3.5-flash-lite`.
- `APP_URL` — Public URL where the application is hosted.

Never expose `GEMINI_API_KEY` in client code or browser forms.

## Scripts

```bash
npm install
npm run dev       # Start Express + Vite dev server on port 3000 via tsx
npm test          # Run Vitest unit, invariant, and HTTP auth/security tests
npm run lint      # Type-check with tsc --noEmit
npm run build     # Build client bundle with Vite
npm start         # Run production server entry (tsx server.ts)
```

## Documentation

- [Architecture](./docs/ARCHITECTURE.md)
- [Deployment & Security](./docs/DEPLOYMENT.md)
- [Evaluation Report](./docs/EVALUATION_REPORT.md)
