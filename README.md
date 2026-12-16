# KinGen — Apex V20.4 / V3.0 Companion Profile Architect

[![License: MIT](https://img.shields.io/badge/License-MIT-10b981.svg)](./LICENSE)
[![Schema: Apex Hive 20.4](https://img.shields.io/badge/Apex_Hive_Index-20.4-06b6d4.svg)](./src/services/schemaMigration.ts)
[![Runtime: TypeScript + React 19](https://img.shields.io/badge/TypeScript-5.8_%7C_React_19-3b82f6.svg)](./package.json)

**KinGen (Apex Forge)** is a deterministic, neuro-symbolic companion profile synthesis workspace and multi-turn somatic telemetry laboratory. Rather than delegating emotional decay, trait filtering, or boundary stability to probabilistic prose instructions, KinGen computes thermodynamic stability, double-EMA hysteresis damping, Sino-Semantic attention locks, and trait-gated pseudo-random distributions directly in native TypeScript state before assembling runtime prompts or cryptographic export bundles.

---

## Core Mathematical & Architectural Pillars

### 1. Native Allostatic Stability & Triad Bulkhead Routing
All emotional and behavioral state transitions are resolved deterministically in TypeScript prior to prompt compilation:

$$S_{\text{raw}} = \frac{T \cdot V}{E^2 + A + F}, \qquad S_{\text{smooth}} = \frac{1}{1 + e^{-8.0 \cdot (S_{\text{raw}} - 0.50)}}$$

When cognitive entropy exceeds the fatigue threshold ($E > 0.65$), exponential decay and cadence-aware slew clamping compute $S_{\text{MOD}} = S_{\text{smooth}} \cdot e^{-0.035 t}$, routing execution across three discrete cognitive bulkheads:
- **HEART** ($S_{\text{smooth}} > 0.75$): High-trust generative synthesis (`融/Róng` — Fuse).
- **HEAD** ($0.35 \le S_{\text{smooth}} \le 0.75$): Analytical superposition (`守/Shǒu` — Guard).
- **GUT** ($S_{\text{smooth}} < 0.35$): Defensive somatic literalism (`裂/Liè` — Fracture), protected by a `[0.32, 0.35]` Schmitt-trigger deadband and an asymmetric **3-turn minimum recovery lock** that eliminates single-turn sycophantic snap-back.

### 2. Cadence-Aware Double-EMA Hysteresis Curve Smoothing
Rapid multi-turn chat iterations (`< 1200 ms` inter-turn cadence) are filtered through `HysteresisCurveSmoother` (`src/utils/hysteresisSmoothing.ts`), coupling fast/slow exponential moving averages with asymmetric per-turn slew-rate caps scaled by `somaticDriftTolerance`. Inspect raw vs. damped somatic stress trajectories and turn-by-turn recovery rates (`pts/turn`) anytime via the **Decay Drawer** in the workspace header or inline inside the **Sino-Lock Matrix** and **Interactive Simulation** tabs.

### 3. Trait-Gated NumericRNG Mathematical Pipeline
`NumericRNG` (`src/utils/numericRng.ts`) supports **9 seeded PRNG algorithms** (`mulberry32`, `sfc32`, `sfc64`, `xoshiro128`, `xoroshiro128plusplus`, `xorshift128+`, `pcg32`, `lcg`, and `mersenne-twister`) coupled with **4 deterministic trait-gating modes**:
- `off`: Raw uniform PRNG stream `[min, max]`.
- `sigmoid_bias`: Normalized boundary-exact logistic transform ($0 \mapsto 0, 1 \mapsto 1$) parameterized by steepness $k$ and center $S_0$.
- `threshold_gate`: Gaussian acceptance-rejection envelope around `mathematicalThreshold` with bandwidth $\sigma = \text{somaticDriftTolerance}$ and deterministic closest-candidate fallback.
- `balanced_directive`: Directive-skewed power transform balancing `physicalDirectiveWeight` against `psychologicalDirectiveWeight` inside the rejection gate.

### 4. Cryptographic Profile Attestation & Backwards-Compatible Card Imports
Exported KinGen profiles embed canonical SHA-style structural hashes, evolution chain tips, and pre-commit invariant reports (`src/utils/kingenExporter.ts`), while the reverse compiler (`src/utils/kingenReverseCompiler.ts`) and schema migration layer (`src/services/schemaMigration.ts`) seamlessly import both native KinGen exports and legacy companion card Markdown/JSON partitions into **Apex Hive Index 20.4**.

---

## 12-Module Workspace Reference

| # | Module | Key Capabilities |
| :- | :--- | :--- |
| **01** | **Generator Engine** | Trait synthesis, Logic Burger compiler, Squeezebox compression, rollback time-machine & causal replay diff |
| **02** | **Generated Profile** | Partitioned character slots, character-budget gauges, KinGen Export Dock & attestation bundle verifier |
| **03** | **A-L Flow Matrix** | Live $S_{\text{raw}} / S_{\text{smooth}} / S_{\text{MOD}}$ bulkhead telemetry, somatic priority gates & JSON trace export |
| **04** | **Sino-Lock Matrix** | Sovereign Hanzi attention anchors, radical clusters, Stochastic Lab & inline somatic decay inspector |
| **05** | **Numeric RNG** | 9 seeded PRNG engines, 4 custom trait-gating modes & interactive 7-check mathematical validation suite |
| **06** | **Trait Centrifuge** | Dominant active matrix vs. recessive trait buffer evolution with clamped variance noise ($\rho^2 \in [0.01, 3.50]$) |
| **07** | **Scenario Projector** | Deterministic stress-test scenario builder for boundary probing and proxemic drift verification |
| **08** | **Apex Chatbot** | Native state-tag-injected (`[S_smooth \| STATE \| LOCK]`) conversational companion sandbox |
| **09** | **Interactive Simulation** | Closed-loop V20.4 / V3.0 multi-turn simulator, 90-turn ablation benchmark & live decay inspector |
| **10** | **Saved Profiles** | Local compressed vault with instant profile hydration, search, and JSON/Markdown card export |
| **11** | **Workspace Sync** | 12-module synchronization consistency diagnostics, conflict diff matrix & snapshot backup tools |
| **12** | **User Guide** | Interactive architectural & mathematical reference with direct jump links into every workspace module |

---

## Getting Started

### Prerequisites
- **Node.js** `20.x` or newer
- **npm** `10.x` or newer

### Local Installation & Development

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure environment variables:**
   Copy `.env.example` to `.env` and supply your server-side Gemini API key (optional if running purely in **Local Deterministic Offline Mode**):
   ```bash
   cp .env.example .env
   ```
   ```env
   GEMINI_API_KEY="your_server_side_gemini_api_key"
   ```
   *Security Note:* API credentials are read exclusively on the server (`server.ts`) via `/api/*` routes and are never exposed in client UI fields or browser localStorage.

3. **Launch the full-stack development server (Port 3000):**
   ```bash
   npm run dev
   ```

---

## Verification, Validation & Hygiene CLI

Run the full automated verification suite before opening pull requests or publishing releases:

```bash
# 1. Execute Jest mathematical & hardening suites (Hysteresis, NumericRNG validation, 12-module sync, attestation)
npm test

# 2. Run static TypeScript type-checking across all modules
npm run lint

# 3. Verify zero unintended legacy branding drift (read-only check, exits non-zero on drift)
node scripts/refactor-kingen.mjs --check

# 4. Build production client bundle and server bundle into dist/
npm run build
```

### Reusable KinGen Refactoring Utility
- `npm run refactor:kingen` — Runs a non-destructive dry-run scan across `src/`, `server.ts`, `index.html`, `metadata.json`, and `README.md`.
- `npm run refactor:kingen:apply` — Applies case-preserving `KinGen` / `kingen` substitutions in place while protecting `localStorage` / IndexedDB keys and legacy card import parsers.

---

## Automated GitHub Pages Deployment

This repository ships with a turnkey GitHub Actions workflow at [`.github/workflows/deploy.yml`](./.github/workflows/deploy.yml). On every push to `main` (or manual `workflow_dispatch`):
1. Installs dependencies and runs `node scripts/refactor-kingen.mjs --check`.
2. Executes `npm run lint` (`tsc --noEmit`) and `npm test` (Jest validation suites).
3. Builds the static Vite production bundle with automatic repository base-path detection (`VITE_BASE_PATH`) and SPA `404.html` fallback routing.
4. Deploys the verified artifact directly to **GitHub Pages** (automatically enabling Pages if not yet configured).

*Note:* When hosted as a static GitHub Pages site without a Node backend, KinGen runs seamlessly in **Local Deterministic Mode**, keeping all mathematical engines, NumericRNG pipelines, hysteresis decay simulations, and card compilers 100% functional in the browser.

---

## License

Copyright (c) 2026 KinGen (Apex Forge) Author & Contributors.

Released under the **[MIT License](./LICENSE)** — you retain full copyright ownership and attribution protection while allowing others to use, fork, modify, and build upon the codebase without warranty liability.
