# Solo-Founder Multi-Agent Startup OS — Reference Blueprint

**Scope:** Portable operating model for any 1-person software project (`saas-web`, `b2b-outbound`, `data-scraper`, `generic`).  
**Constraints:** R$ 0 default budget · Zero PII / zero secrets · Fail-closed Go/No-Go gates · Compute-over-Context · Ponytail + Caveman token economy.

---

## 1. Real-World Patterns Synthesized

| Source Pattern | Core Mechanism Adopted | What We Reject |
| :--- | :--- | :--- |
| **`alex-jb/solo-founder-os`** | Markdown-first HITL approval queue (`pending` → `approved`), cron + reflection loops, human edits feed voice preferences (ICPL diffs). | Multi-service UI stacks or auto-publish bots before human sign-off. |
| **`agent-cockpit/agent-cockpit`** | Single control-room view replacing fragmented agent threads with a risk-rated approval queue and audit timeline. | Heavy browser control planes when a versioned Markdown cockpit suffices. |
| **`multiagent-template` / `company-os`** | Deterministic pipeline (`COLLECT → SCORE → DRAFT → GATE → ACT`), tiered autonomy by action blast-radius, zero shared keys. | 15–45 overlapping sub-agents creating coordination overhead and token burn. |
| **EOS/Traction + Shape Up (Solo)** | 1-hour weekly rhythm: Scorecard (4–6 leading KPIs), **one** weekly priority, 6-week fixed-time/variable-scope bets, 30-day kill switch. | 90-minute corporate L10 meetings, vanity-metric dashboards, unbounded backlogs. |
| **Action-Level Approval Gates** | Classify risk by **tool action** (read/draft = auto; send/publish/render/charge/mutate = hard pause-state). Timeout/silence = deny (`fail-closed`). | Prompt-only safety ("please ask first") or rubber-stamping dozens of minor items. |
| **Ponytail + Caveman Economy** | **Caveman** compresses prose/output (dense tables, zero filler, exact paths/numbers). **Ponytail** compresses code (YAGNI, stdlib-first, keep validation/tests). | Over-engineered frameworks, verbose agent narratives, skipped error handling. |

---

## 2. Exact Founder Attention Cockpit Contract

Every run generates one executive Markdown file (`docs/automations/startup-os/YYYY-MM-DD-cockpit.md`, target **≤ 180 lines**) using these exact 7 H2 sections so humans and templates share one interface:

```markdown
# Startup OS Cockpit — <project> (YYYY-MM-DD)
> Mode: `weekly | on-demand | dry-run` · Run ID: `<id>` · Cost: `R$ 0.00` · Degraded sources: `<none | list>`

## 1. Executive Snapshot (Top 5 Numbers)
| KPI | Value | Delta | Status | Source |
| :--- | :--- | :--- | :--- | :--- |
<!-- 4–6 leading indicators only (revenue/paid events, active/qualified leads, conversion, eval/uptime health, blocker count). Status: OK | WARN | CRIT | N/A -->

## 2. Go / No-Go Approval Queue
| ID | Risk | Proposed Action | Evidence / Ref | Est. Cost | Recommended | Gate | Expires |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
<!-- Max 7 items per run (prevents approval fatigue). Risk: LOW | MED | HIGH. Gate default: PENDING (fail-closed = NO-GO). -->

## 3. Sales & Buying Signals (Ranked)
| Score | Tier | Source | Trigger / Pain | Angle | Draft Ref | Age |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
<!-- Only HOT (75–100) and WARM (45–74). COLD (<45) dropped. Zero PII (no names, handles, emails, IPs). -->

## 4. Drafts Ready for Review
| Asset ID | Kind | Path | Channel | Approval ID | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
<!-- Editable drafts only (HTML, carousel MD/JSON, short script, image prompt brief, humanized outreach). Status: DRAFT. No heavy MP4 render and no outbound send before Gate=GO. -->

## 5. Product, Architecture & Health
| Check | Status | Metric | Action / Blocker |
| :--- | :--- | :--- | :--- |
<!-- Tests, typecheck, evals, live route/HTTP probes, cron heartbeat, schema/migration drift. Max 5 blockers. -->

## 6. Unit Economics & Spend Guard
| Metric | Current | Cap / Target | Status |
| :--- | :--- | :--- | :--- |
<!-- Infra/API cost (default R$ 0.00), paid events / revenue, margin/conversion note, paid-API lock state. -->

## 7. Next Action & Kill Switch
- **Single Weekly Priority:** <one outcome, no "and">
- **Current Bet / Rock:** <6-week or 90-day target + remaining days>
- **Kill Switch Candidates:** <items rolled over ≥ 3 cycles or 30 days with flat KPIs>
- **Legacy Consolidation / Notes:** <deactivation checklist refs, blocked sources, next human command>
```

### Compact Unified Dossier Contract (`startup-os-dossier.json`, ≤ 14 KB)

All downstream rendering reads structured JSON — never loose prose parsed by regex:

- Required top-level keys: `schema_version`, `run_id`, `generated_at`, `mode` (`"weekly" | "on-demand" | "dry-run"`), `project` (`{ slug, preset, cost_cap_brl }`), `kpis[]`, `approval_queue[]`, `signals[]`, `drafts[]`, `health[]`, `economics`, `kill_switch[]`, `degraded_sources[]`.
- Per-collector input budget: **≤ 8 KB** JSON (e.g., `social-dossier.json`). Unified dossier hard cap: **≤ 14 KB**. Truncate excess items deterministically by descending score; never dump raw HTML, CSV, or logs into LLM context.

---

## 3. Go / No-Go Approval Gates (Fail-Closed Autonomy Tiers)

| Tier | Allowed Actions | Execution Mode | Timeout / Silence |
| :--- | :--- | :--- | :--- |
| **T0 — Autonomous** | Public reads (no anti-bot bypass), local tests/evals, HTTP health probes, scoring, compact JSON dossiers, Markdown cockpit. | Auto (weekly & on-demand) | N/A |
| **T1 — Stage Only** | Generate editable drafts: HTML/HyperFrames templates, carousel text, short scripts, image prompt briefs, humanized outreach copy. | Auto into `drafts/` (`status: DRAFT`) | Stays unshipped |
| **T2 — Gate Required** | Heavy renders (MP4/TTS/FFmpeg/GPU), outbound emails/DMs, public posts, pricing/plan changes, DB migrations, paid API calls. | Pause at `PENDING` in Section 2 | **Fail-closed (`NO-GO`)** |
| **T3 — Forbidden** | Bypassing CAPTCHA/anti-bot (`solve_cloudflare=True`), auto-editing scheduler `config.json`, logging secrets/PII, force-pushing `main`. | Hard block in code | Always denied |

**Human Decision Loop:** Flip `Gate` from `PENDING` to `GO`, `NO-GO`, or `DEFER` (one line in chat or cockpit edit). Any edit made to a draft before approval should be preserved as a voice/quality example for future prompts.

---

## 4. Sales-First Signal Prioritization (0–100 Scoring)

### Step A — Binary Fit Gate (Hard Filter)
Before scoring, drop any signal that fails **any** rule (score = `0`, never enters cockpit):
1. Matches project ICP, category, or target language/market.
2. Comes from a public, non-gated source (no login bypass, no CAPTCHA bypass).
3. Contains zero PII after redaction (no personal names, `@handles`, emails, phone numbers, or user IDs).

### Step B — Weighted Intent Matrix (0–100 Base Points)

| Bucket | Max Pts | Concrete Triggers |
| :--- | :--- | :--- |
| **1. Direct Buying / Switching Intent** | **40** | Explicit request for category/alternative (`"looking for..."`, `"alternative to..."`), pricing/checkout signal, repeated evaluation or refund/cancel intent. |
| **2. Competitor & Category Pain** | **25** | Verified 1–2★ store review, recurring complaint cluster (≥ 2 mentions), pricing hike/diff detected, broken UX/paywall frustration. |
| **3. Timing / Trigger Event** | **20** | Competitor outage/pivot, calendar deadline (exam season, fiscal close, launch window), regulatory change, funding/hiring shift (B2B). |
| **4. Organic / Content Momentum** | **15** | High-engagement thread/HN/forum velocity, replicable viral format/hook, multi-source cross-confirmation. |

### Step C — Recency Decay & Action Thresholds

Multiply raw score by recency (recency beats volume for a solo operator):
- `≤ 48h`: **`1.00×`** · `3–7d`: **`0.85×`** · `8–30d`: **`0.60×`** · `> 30d`: **`0.30×`**

| Final Score | Tier | Solo-Founder Action | Cockpit Placement |
| :--- | :--- | :--- | :--- |
| **75–100** | `HOT` | Act within 24h; pair with custom outreach or priority content draft. | Section 3 top + Section 2 Gate |
| **45–74** | `WARM` | Batch weekly into carousel, short script, or nurture draft. | Section 3 (capped to top 10 total) |
| **0–44** | `COLD` | Archive/drop from cockpit; count only in aggregate theme metrics. | Excluded |

*Tie-breaker:* Higher Bucket 1 (direct intent) → multi-source confirmation → newest timestamp.

---

## 5. Weekly vs On-Demand Execution Loops

Replace fragmented per-department crons (e.g., 5 separate sidecars) with **one unified orchestrator**:

| Loop | Trigger | Scope | Side Effects | Target Runtime / Cost |
| :--- | :--- | :--- | :--- | :--- |
| **Weekly OS Cycle** | Single cron: `CRON_TZ=<tz> 0 8 * * 1` (Mon 08:00) | Research + Social + Content + Sales + Health + Finance → 1 dossier + 1 cockpit + editable drafts. | T0 + T1 only | ≤ 5 min · `R$ 0` |
| **On-Demand Live** | CLI `npm run startup:run` (or manual trigger) | Same closed-loop run before a sales push, launch, or pivot check. | T0 + T1 only | ≤ 5 min · `R$ 0` |
| **Dry-Run / Test** | `npm run startup:dry` / `npm run startup:test` | Offline fixtures, schema validation, budget caps, zero network/writes outside test dir. | None | ≤ 10 sec · `R$ 0` |
| **Approved Action** | Explicit human `GO` on Gate ID | Execute *only* the named T2 action (render, send, deploy, paid call). | Single gated action | Bounded by Gate cap |

**1-Hour Weekly Founder Cadence:**
- **Monday (30 min):** Read cockpit Sections 1–2, approve/reject up to 7 gates, pick **one** weekly priority.
- **Tue–Thu:** Execute priority first; ship approved drafts.
- **Friday (30 min):** Review 1 real user signal, run kill switch check, verify whether KPIs moved.

---

## 6. Anti-Bloat & Safety Guardrails (Universal Checklist)

1. **Consolidation over Sprawl:** One orchestrator script + one sidecar automation per project. Document exact deactivation steps for legacy crons — never auto-delete or mutate global `config.json`.
2. **Hard Cost Lock (`R$ 0` Default):** Zero paid APIs, paid scrapers/proxies, or paid media generation unless explicitly approved in Section 2 with a numeric spend cap (`maxTotalChargeUsd` / `cost_cap_brl`).
3. **Zero PII & Zero Secrets:** Strip/hash author names, usernames, emails, and IDs at collection time. Never print, log, or write `.env`, tokens, API keys, or cookies.
4. **Honest Source Degradation:** No CAPTCHA/anti-bot bypass (`solve_cloudflare=True` prohibited). Blocked endpoints report `status: "blocked"` inside `degraded_sources[]`; never crash the whole cockpit over one blocked source.
5. **Least-Privilege Grants:** Sidecars declare exact non-wildcard tool/command grants and stay `enabled: false` until the founder enables them.
6. **No Heavy Render / No Auto-Send:** Drafts stay editable text/HTML/JSON. FFmpeg/MP4 renders, TTS, emails, DMs, and social publishes require explicit human `GO`.
7. **Ponytail + Caveman Discipline:**
   - *Code:* Stdlib-first, zero unneeded dependencies, no speculative plugin layers, keep schema validation, error handling, and tests.
   - *Prose:* Table-first, bullets ≤ 1 line, zero generic AI platitudes ("leverage synergy", "boost engagement"), exact numbers/paths/quotes only.
   - *Context:* Collector JSON ≤ 8 KB; unified dossier ≤ 14 KB; cockpit ≤ 180 lines.
8. **3-Strike & 30-Day Kill Switch:** Any priority rolled over 3 consecutive weeks must be cut in half or killed. Any channel/feature with 30 days of execution and flat leading KPIs hits a mandatory `NO-GO` pivot gate.

---

## 7. Preset Mapping (Multi-Project Portability)

| Preset | Primary KPIs (Section 1) | Top Signal Sources (Section 3) | Default Drafts (Section 4) |
| :--- | :--- | :--- | :--- |
| **`saas-web`** | Paid events/MRR, checkout health, active users, eval pass %, routes up | App Store reviews, X/social pain, HN/Reddit/forums, pricing diffs | HyperFrames HTML, 7-slide carousel, short script, image brief, outreach |
| **`b2b-outbound`** | Qualified ICP leads, reply rate, booked calls, bounce %, pipeline BRL | Hiring/funding triggers, tech-stack diffs, review/pain posts | Account briefs, cold email drafts, LinkedIn angle, follow-up sequence |
| **`data-scraper`** | Sources healthy, items/run, schema pass %, blocked %, run duration | Target changelog/HTML diffs, anti-bot status, consumer requests | Selector patch brief, source risk report, alert summary |
| **`generic`** | Shipping cadence, tests/typecheck, blockers, cost BRL, user signals | Public RSS/JSON/forum keywords, competitor pricing/reviews | Executive brief, changelog draft, outreach/content snippet |
