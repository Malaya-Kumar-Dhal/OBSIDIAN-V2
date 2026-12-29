# OBSIDIAN Evaluation Report

## Methodology & Scope

All benchmarks below were measured directly from `src/engine/evaluation.ts` (`runSyntheticEvaluation(undefined, 2)`) and the Vitest suite (`npx vitest run`) against the 40-mission catalog.

- **Equal Action Budget:** Every strategy receives an identical **10-step action budget** (`actionBudget: 10`).
- **Zero Hidden Ground-Truth Leakage:** Policies inspect only observable signals (message headers, TLS indicators, public links, sensor bounds, anomaly scores, trust state, and flagged status).
- **Important Limitation:** These metrics are **synthetic headless engine experiments** validating determinism, safety invariants, and policy separation. They are **not** human learner efficacy studies.

## Measured Strategy Benchmark (80 Runs per Strategy)

Measured runtime: **837.3 ms**

| Strategy | Runs | Action Budget | Avg Score | Security Posture | Avg Synthetic Loss | Avg Privacy | Compromised | Safe/Contained | Recovery Progress | Completion | Avg Latency |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Random Strategy | 80 | 10 | 86.4 | 93.6 | $2,072 | 70.9 | 1% | 91% | 78.4% | 100% | 3.71 ms |
| Basic Security-Aware | 80 | 10 | 83.3 | 91.6 | $2,132 | 69.7 | 5% | 88% | 79.0% | 100% | 3.65 ms |
| Expert Defensive | 80 | 10 | 99.1 | 99.8 | $0 | 77.5 | 0% | 100% | 87.6% | 100% | 3.03 ms |

### Observation on Strategy Ordering

Under the equal 10-step observable budget across all 40 missions, **Expert Defensive** achieved the highest score (`99.1`), zero synthetic loss (`$0`), and `0%` compromised rate. **Basic Security-Aware** (`83.3`, `$2,132` loss, `5%` compromised) slightly trailed **Random Strategy** (`86.4`, `$2,072` loss, `1%` compromised) on this mission pool, indicating the basic heuristic can occasionally follow an observable lure before pivoting to containment. This is reported verbatim rather than tuned away.

## Engine Invariant Verification (7 / 7 Passed)

| Invariant | Engine | Result | Measured Detail |
| --- | --- | --- | --- |
| Scenario Safety & Schema Validity | PHANTOM | PASS | Verified 40 scenarios enforce `.example` domains and required objectives. |
| Deterministic Replay Reproducibility | CHRONOS | PASS | Twin replays matched state hash `5036356ed0630fee`. |
| Branching Consequence Divergence | CHRONOS | PASS | Safe posture `95` vs Risky posture `20`. |
| Cross-App Cascading Consequence | NEXUS | PASS | Risky browser + attachment actions triggered `$220` loss and file lock. |
| Fair Observable Strategy Monotonicity | PSYCHE | PASS | Equal 10-step budget with zero ground-truth leakage: Expert `99.1` > Random `86.4`. |
| Duplicate XP Reward Prevention | PSYCHE | PASS | First completion granted `+156` XP; replay granted `+0` duplicate XP. |
| World & Mission Catalog Coverage | GENESIS | PASS | 8/8 worlds populated with 40 total curated missions (5+ per world). |

## Automated Test Suite

Command: `npx vitest run`

- **Test Files:** 1 passed (1)
- **Tests:** 8 passed (8)
- **Duration:** 2.40 s
- Coverage includes all 8 worlds × ≥5 missions (40+), compositional archetypes, autonomous character triggers, clamped `ADVANCE_TIME`, unknown action safety, cascading dependencies, deterministic replay, BKT/Elo adaptive world generation, duplicate XP prevention, fair equal-budget benchmark, and ephemeral HTTP server checks for `/api/admin/*` Bearer auth, deprecated model rejection (`400`), and invalid AI payload handling (`400`).

## Type Check & Production Build

- `npm run lint` (`tsc --noEmit`): Passed with zero errors.
- `vite build` (`compile_applet`): Build succeeded.
