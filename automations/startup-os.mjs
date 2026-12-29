#!/usr/bin/env node
/**
 * Unified Closed-Loop Startup OS Orchestrator for stude-now.
 * Consolidates: Research + Social/X + Content + Sales + Support/Arch + Finance
 * Outputs:
 *   1. automations/output/startup-os-dossier.json (<= 14 KB)
 *   2. docs/automations/startup-os/YYYY-MM-DD-cockpit.md (<= 180 lines, 7 sections)
 *   3. docs/automations/startup-os/drafts/* (5 editable DRAFT files; no heavy render, no auto-send)
 *
 * Guardrails:
 *   - Zero external dependencies (Node stdlib only).
 *   - R$ 0.00 default cost cap; zero paid API calls.
 *   - Zero PII and zero secrets in logs, dossier, cockpit, or drafts.
 *   - Fail-closed Go/No-Go gates (default Gate = PENDING = NO-GO).
 */

import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { extractTopPainsFromBrief, readPlansFromConfig } from "./weekly-ops.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..");

export const DOSSIER_BYTE_LIMIT = 14336;
export const COCKPIT_LINE_LIMIT = 180;
export const MAX_APPROVAL_GATES = 7;
export const MAX_SIGNALS = 10;

const PROD_URL = "https://stude-now.estudo-sistema.workers.dev";
const CRON_URL = "https://stude-now-cron.estudo-sistema.workers.dev";
const PROD_ROUTES = ["/", "/estudar", "/conta", "/privacidade", "/termos", "/api/checkout/providers"];
const DEFAULT_OUT_DIR = path.join(REPO_ROOT, "automations", "output");
const DEFAULT_DOCS_DIR = path.join(REPO_ROOT, "docs", "automations", "startup-os");
const SOCIAL_STALE_MS = 6 * 60 * 60 * 1000;

export const LEGACY_SIDECARS = [
  "stude-research-weekly",
  "stude-content-weekly",
  "stude-sales-weekly",
  "stude-support-weekly",
  "stude-finance-weekly",
];

function todayIsoDate() {
  return new Date().toISOString().slice(0, 10);
}

function addDaysIso(isoDate, days) {
  const dt = new Date(`${isoDate}T12:00:00Z`);
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
}

export function parseArgs(argv) {
  let mode = "on-demand";
  let dryRun = false;
  let outDir = "";
  let docsDir = "";
  let date = "";
  let refreshSocial = false;
  let skipProbes = false;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--dry-run") {
      dryRun = true;
      mode = "dry-run";
    } else if (arg.startsWith("--mode=")) {
      mode = arg.slice("--mode=".length).trim().toLowerCase();
    } else if (arg === "--mode" && argv[i + 1]) {
      mode = argv[i + 1].trim().toLowerCase();
      i += 1;
    } else if (arg.startsWith("--out-dir=")) {
      outDir = arg.slice("--out-dir=".length).trim();
    } else if (arg === "--out-dir" && argv[i + 1]) {
      outDir = argv[i + 1].trim();
      i += 1;
    } else if (arg.startsWith("--docs-dir=")) {
      docsDir = arg.slice("--docs-dir=".length).trim();
    } else if (arg === "--docs-dir" && argv[i + 1]) {
      docsDir = argv[i + 1].trim();
      i += 1;
    } else if (arg.startsWith("--date=")) {
      date = arg.slice("--date=".length).trim();
    } else if (arg === "--refresh-social") {
      refreshSocial = true;
    } else if (arg === "--skip-probes") {
      skipProbes = true;
    }
  }

  if (mode === "dry-run") dryRun = true;
  if (!["weekly", "on-demand", "dry-run"].includes(mode)) {
    throw new Error(`Invalid --mode "${mode}". Use weekly | on-demand | dry-run.`);
  }
  const effectiveDate = /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : todayIsoDate();
  return { mode, dryRun, outDir, docsDir, date: effectiveDate, refreshSocial, skipProbes };
}

export function sanitizeNoPii(input, maxLen = 180) {
  let text = String(input ?? "").replace(/\s+/g, " ").trim();
  // Redact secret-like tokens first so digits inside keys don't get matched as phones.
  text = text.replace(/\b(?:sk|rk|pk)_(?:live|test)_[A-Za-z0-9]{8,}\b/g, "[redacted]");
  // Redact emails, @handles, standalone phone-like digit sequences, and URL query strings.
  text = text.replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, "[email]");
  text = text.replace(/(?<!\w)@[a-zA-Z0-9_.-]{2,32}/g, "[handle]");
  text = text.replace(/(?<![A-Za-z0-9_])(?:\+?\d{1,3}[\s.-]?)?\(?\d{2,3}\)?[\s.-]?\d{4,5}[\s.-]?\d{4}(?![A-Za-z0-9_])/g, "[phone]");
  text = text.replace(/(https?:\/\/[^\s?#]+)\?[^\s#)]+/g, "$1");
  if (maxLen > 0 && text.length > maxLen) {
    text = `${text.slice(0, Math.max(0, maxLen - 1)).trimEnd()}…`;
  }
  return text;
}

export function recencyMultiplier(ageDays) {
  const age = Number.isFinite(Number(ageDays)) ? Number(ageDays) : 30;
  if (age <= 2) return 1.0;
  if (age <= 7) return 0.85;
  if (age <= 30) return 0.6;
  return 0.3;
}

export function classifyTier(score) {
  if (score >= 75) return "HOT";
  if (score >= 45) return "WARM";
  return "COLD";
}

function readJsonSafe(filePath) {
  if (!fs.existsSync(filePath)) return null;
  try {
    return JSON.parse(fs.readFileSync(filePath, "utf8"));
  } catch {
    return null;
  }
}

function loadResearch(repoRoot) {
  const dossierPath = path.join(repoRoot, "research", "output", "latest-dossier.json");
  const parsed = readJsonSafe(dossierPath);
  if (parsed) return { source: dossierPath, data: parsed, degraded: null };

  const dirs = [
    path.join(repoRoot, "docs", "research", "briefs"),
    path.join(repoRoot, "research", "output", "briefs"),
  ];
  const candidates = [];
  for (const dir of dirs) {
    if (!fs.existsSync(dir)) continue;
    for (const name of fs.readdirSync(dir)) {
      if (name.endsWith("-monday-brief.md")) candidates.push(path.join(dir, name));
    }
  }
  if (candidates.length === 0) {
    return {
      source: null,
      data: { ran_at: null, pricing: [], reviews: [], top_themes: [] },
      degraded: { id: "research-dossier", platform: "research", status: "unavailable", note: "latest-dossier.json ausente" },
    };
  }
  candidates.sort((a, b) => path.basename(b).localeCompare(path.basename(a)));
  const best = candidates[0];
  const md = fs.readFileSync(best, "utf8");
  return {
    source: best,
    data: {
      ran_at: path.basename(best).slice(0, 10),
      pricing: [],
      reviews: [],
      top_themes: extractTopPainsFromBrief(md, 6).map((p) => ({
        label: p.theme,
        mention_count: p.mentions,
        negative_mentions: p.negative,
        stude_angle: p.angle,
        competitors_affected: p.competitors.split(",").map((s) => s.trim()).filter(Boolean),
        sample_quotes: [],
      })),
    },
    degraded: { id: "research-dossier", platform: "research", status: "stale", note: `fallback ${path.basename(best)}` },
  };
}

export function isSocialCacheNonLive(parsed) {
  return Boolean(parsed && typeof parsed === "object" && String(parsed.mode || "").toLowerCase() === "dry-run");
}

function maybeRefreshSocial(repoRoot, { dryRun, refreshSocial }) {
  if (dryRun) return null;
  const socialPath = path.join(repoRoot, "research", "output", "social-dossier.json");
  let needsRefresh = refreshSocial || !fs.existsSync(socialPath);
  if (!needsRefresh) {
    const stat = fs.statSync(socialPath);
    if (Date.now() - stat.mtimeMs > SOCIAL_STALE_MS) needsRefresh = true;
  }
  if (!needsRefresh) {
    const cached = readJsonSafe(socialPath);
    if (!cached || isSocialCacheNonLive(cached)) needsRefresh = true;
  }
  if (!needsRefresh) return null;

  const runner = path.join(repoRoot, "research", "run.mjs");
  if (!fs.existsSync(runner)) {
    return { id: "social-refresh", platform: "social", status: "unavailable", note: "research/run.mjs ausente" };
  }
  try {
    execFileSync(process.execPath, [runner, "--agents", "social"], {
      cwd: repoRoot,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
      timeout: 90000,
    });
    return null;
  } catch (err) {
    return {
      id: "social-refresh",
      platform: "social",
      status: "error",
      note: sanitizeNoPii(`refresh falhou (${err?.status ?? "err"}); usando cache local`, 90),
    };
  }
}

export function loadSocial(repoRoot, { dryRun = false } = {}) {
  const emptyData = {
    ran_at: null,
    counts: { fetched: 0, relevant: 0, new: 0, hot: 0, warm: 0, cold_dropped: 0, sources_ok: 0, sources_degraded: 0 },
    signals: [],
    x_profiles: [],
    buying_signals: [],
    competitor_pains: [],
    viral_angles: [],
    sales_opportunities: [],
    degraded_sources: [],
  };
  const socialPath = path.join(repoRoot, "research", "output", "social-dossier.json");
  const parsed = readJsonSafe(socialPath);
  if (!parsed) {
    return {
      source: null,
      data: emptyData,
      degraded: { id: "social-dossier", platform: "social", status: "unavailable", note: "social-dossier.json ausente" },
    };
  }
  if (!dryRun && isSocialCacheNonLive(parsed)) {
    return {
      source: null,
      data: emptyData,
      degraded: { id: "social-dossier", platform: "social", status: "stale", note: "cache dry-run ignorado em modo live" },
    };
  }
  return { source: socialPath, data: parsed, degraded: null };
}

function countSubdirs(dirPath) {
  if (!fs.existsSync(dirPath)) return 0;
  return fs.readdirSync(dirPath, { withFileTypes: true }).filter((d) => d.isDirectory()).length;
}

function loadContentSummary(repoRoot) {
  const catalogPath = path.join(repoRoot, "marketing", "automations", "hooks-catalog.json");
  const catalog = readJsonSafe(catalogPath) || { personaAccounts: [], carousels: [] };
  return {
    persona_accounts: (catalog.personaAccounts || []).length,
    catalog_carousels: (catalog.carousels || []).length,
    generated_carousels: countSubdirs(path.join(repoRoot, "marketing", "output", "carousels")),
    generated_faceless: countSubdirs(path.join(repoRoot, "marketing", "output", "faceless-scripts")),
  };
}

export function scoreAndFilterSignals(socialData, researchData, limit = MAX_SIGNALS) {
  const seen = new Set();
  const candidates = [];

  for (const sig of socialData?.signals || []) {
    const id = String(sig?.id || "");
    if (!id || seen.has(id)) continue;
    seen.add(id);

    const hasExplicitScore = Number.isFinite(Number(sig?.score));
    const ageDays = Number.isFinite(Number(sig?.age_d)) ? Number(sig.age_d) : 7;
    const score = hasExplicitScore
      ? Math.max(0, Math.min(100, Math.round(Number(sig.score))))
      : Math.round((40 + 20 + 10) * recencyMultiplier(ageDays));

    const tier = classifyTier(score);
    if (tier === "COLD") continue;

    const trigger = sanitizeNoPii(sig.title || sig.snippet || sig.summary || "", 92);
    if (!trigger) continue;

    const primaryTheme = (sig.themes || [])[0] || "";
    candidates.push({
      id,
      score,
      tier,
      source: String(sig.platform || "public"),
      type: String(sig.type || "buying_signal"),
      market: String(sig.market || "global"),
      age_d: ageDays,
      trigger,
      snippet: sanitizeNoPii(sig.snippet || "", 120),
      competitors: (sig.competitors || []).slice(0, 3).map((c) => sanitizeNoPii(c, 28)),
      angle: sanitizeNoPii(sig.angle || "", 110),
      draft_ref: primaryTheme === "pricing_paywall" ? "drafts/carousel-fitfolio-pt-en.md" : "drafts/sales-outreach-drafts.md",
      intent_bucket: sig.type === "buying_signal" ? 1 : 0,
    });
  }

  // Add top research pain cluster as aggregate WARM signal only if not already covered.
  const topThemes = (researchData?.top_themes || []).slice(0, 2);
  for (const theme of topThemes) {
    const neg = Number(theme?.negative_mentions) || 0;
    const mentions = Number(theme?.mention_count) || 0;
    if (mentions < 10) continue;
    const id = `research-${String(theme.theme_id || theme.label || "theme").toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 24)}`;
    if (seen.has(id)) continue;
    seen.add(id);
    const raw = Math.min(100, 30 + Math.min(25, Math.round(neg * 0.4)) + 15 + 10);
    const score = Math.round(raw * recencyMultiplier(3));
    const tier = classifyTier(score);
    if (tier === "COLD") continue;
    candidates.push({
      id,
      score,
      tier,
      source: "appstore-agg",
      type: "competitor_pain",
      market: "br+global",
      age_d: 3,
      trigger: sanitizeNoPii(`${theme.label} (${neg} neg/${mentions})`, 92),
      snippet: sanitizeNoPii((theme.sample_quotes || [])[0] || "", 120),
      competitors: (theme.competitors_affected || []).slice(0, 3).map((c) => sanitizeNoPii(c, 24)),
      angle: sanitizeNoPii(theme.stude_angle || "", 110),
      draft_ref: "drafts/hyperframes-reel-draft.html",
      intent_bucket: 0,
    });
  }

  candidates.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (b.intent_bucket !== a.intent_bucket) return b.intent_bucket - a.intent_bucket;
    return a.age_d - b.age_d;
  });

  return candidates.slice(0, limit).map(({ intent_bucket, ...rest }) => rest);
}

async function probeRoute(baseUrl, route) {
  const t0 = Date.now();
  try {
    const res = await fetch(`${baseUrl}${route}`, {
      method: "GET",
      signal: AbortSignal.timeout(10000),
    });
    const ttfbMs = Date.now() - t0;
    const headers = {
      csp: Boolean(res.headers.get("content-security-policy")),
      hsts: Boolean(res.headers.get("strict-transport-security")),
      xcto: Boolean(res.headers.get("x-content-type-options")),
      xfo: Boolean(res.headers.get("x-frame-options")),
    };
    let providers = null;
    if (route === "/api/checkout/providers" && res.ok) {
      providers = await res.json().catch(() => null);
    }
    return { route, status: res.status, ttfbMs, headers, providers };
  } catch (err) {
    return { route, status: 0, ttfbMs: Date.now() - t0, headers: {}, error: sanitizeNoPii(err?.message || err, 60) };
  }
}

async function collectHealth(repoRoot, { dryRun, skipProbes }) {
  const pkgPath = path.join(repoRoot, "package.json");
  const pkg = readJsonSafe(pkgPath) || { dependencies: {}, devDependencies: {} };
  const allDeps = { ...(pkg.dependencies || {}), ...(pkg.devDependencies || {}) };
  const latestPins = Object.entries(allDeps).filter(([, v]) => String(v).trim() === "latest").map(([k]) => k);
  const promptsPath = path.join(repoRoot, "src", "config", "prompts.ts");
  const promptsBytes = fs.existsSync(promptsPath) ? fs.statSync(promptsPath).size : 0;

  let routes = [];
  let cronStatus = "skipped";
  let providers = null;
  let routesOk = 0;

  if (!dryRun && !skipProbes) {
    routes = await Promise.all(PROD_ROUTES.map((r) => probeRoute(PROD_URL, r)));
    routesOk = routes.filter((r) => r.status >= 200 && r.status < 400).length;
    providers = routes.find((r) => r.providers)?.providers || null;
    const cronProbe = await probeRoute(CRON_URL, "/");
    cronStatus = cronProbe.status ? `HTTP_${cronProbe.status}` : "ERR";
  }

  // AI evals (fast ~1.5s; run in live mode and dry-run skips for ultra-fast offline tests).
  let evals = { status: "skipped", passed: 0, ms: 0 };
  if (!dryRun) {
    const vitestBin = path.join(repoRoot, "node_modules", "vitest", "vitest.mjs");
    if (fs.existsSync(vitestBin)) {
      const t0 = Date.now();
      try {
        const raw = execFileSync(process.execPath, [vitestBin, "run", "tests/evals"], {
          cwd: repoRoot,
          encoding: "utf8",
          stdio: ["ignore", "pipe", "pipe"],
          timeout: 60000,
        });
        const clean = raw.replace(/\x1b\[[0-9;]*m/g, "");
        const m = clean.match(/Tests\s+(\d+)\s+passed/i);
        evals = { status: "OK", passed: m ? Number(m[1]) : 0, ms: Date.now() - t0 };
      } catch (err) {
        evals = { status: `CRIT_${err?.status ?? 1}`, passed: 0, ms: Date.now() - t0 };
      }
    }
  }

  let typecheck = "skipped";
  if (!dryRun) {
    const tscBin = path.join(repoRoot, "node_modules", "typescript", "bin", "tsc");
    if (fs.existsSync(tscBin)) {
      try {
        execFileSync(process.execPath, [tscBin, "--noEmit"], {
          cwd: repoRoot,
          encoding: "utf8",
          stdio: ["ignore", "pipe", "pipe"],
          timeout: 60000,
        });
        typecheck = "OK";
      } catch (err) {
        typecheck = `CRIT_${err?.status ?? 1}`;
      }
    }
  }

  const maxTtfb = routes.length ? Math.max(...routes.map((r) => r.ttfbMs || 0)) : 0;
  const secOk = routes.length
    ? routes.every((r) => r.headers?.csp && r.headers?.hsts && r.headers?.xcto && r.headers?.xfo)
    : null;

  const checks = [
    {
      check: "Prod routes (6)",
      status: dryRun || skipProbes ? "N/A" : routesOk === routes.length ? "OK" : routesOk >= 4 ? "WARN" : "CRIT",
      metric: dryRun || skipProbes ? "dry-run skip" : `${routesOk}/${routes.length} up · max ${maxTtfb}ms`,
      action: dryRun || skipProbes ? "rodar startup:run" : routesOk === routes.length ? "manter" : "checar Cloudflare Worker",
    },
    {
      check: "Security headers",
      status: secOk === null ? "N/A" : secOk ? "OK" : "WARN",
      metric: secOk === null ? "dry-run skip" : secOk ? "CSP/HSTS/XCTO/XFO ok" : "header ausente",
      action: secOk === false ? "revisar headers em src/middleware" : "ok",
    },
    {
      check: "Cron worker",
      status: cronStatus === "skipped" ? "N/A" : cronStatus.startsWith("HTTP_2") || cronStatus.startsWith("HTTP_4") ? "OK" : "WARN",
      metric: cronStatus,
      action: "stude-now-cron (0 9 */3 * *)",
    },
    {
      check: "AI evals (vitest)",
      status: evals.status === "skipped" ? "N/A" : evals.status === "OK" ? "OK" : "CRIT",
      metric: evals.status === "skipped" ? "dry-run skip" : `${evals.passed} pass · ${evals.ms}ms`,
      action: evals.status === "OK" ? `prompts.ts ${promptsBytes}B` : "inspecionar tests/evals",
    },
    {
      check: "Typecheck & pins",
      status: typecheck === "OK" && latestPins.length === 0 ? "OK" : typecheck.startsWith("CRIT") || latestPins.length > 0 ? "WARN" : "N/A",
      metric: `tsc=${typecheck} · latest_pins=${latestPins.length}`,
      action: latestPins.length ? `fixar ${latestPins.join(",")}` : "ok",
    },
  ];

  return {
    checks,
    routesOk,
    routesTotal: PROD_ROUTES.length,
    providers,
    evals,
    typecheck,
    latestPins,
    promptsBytes,
    cronStatus,
  };
}

function buildDraftManifest(date) {
  return [
    {
      id: "DRV-01",
      kind: "HyperFrames HTML (9:16)",
      path: "docs/automations/startup-os/drafts/hyperframes-reel-draft.html",
      channel: "TikTok / Reels",
      approval_id: "G-04",
      status: "DRAFT",
    },
    {
      id: "DRV-02",
      kind: "7-slide FitFolio Carousel (PT+EN)",
      path: "docs/automations/startup-os/drafts/carousel-fitfolio-pt-en.md",
      channel: "TikTok / IG",
      approval_id: "G-05",
      status: "DRAFT",
    },
    {
      id: "DRV-03",
      kind: "Ziggur Short Script (15-30s)",
      path: "docs/automations/startup-os/drafts/ziggur-short-script.md",
      channel: "Reels / TikTok",
      approval_id: "G-04",
      status: "DRAFT",
    },
    {
      id: "DRV-04",
      kind: "Image-Generator Prompt Brief",
      path: "docs/automations/startup-os/drafts/image-generator-brief.md",
      channel: "Carousel / Stories",
      approval_id: "G-06",
      status: "DRAFT",
    },
    {
      id: "DRV-05",
      kind: "Humanized Sales Outreach (PT+EN)",
      path: "docs/automations/startup-os/drafts/sales-outreach-drafts.md",
      channel: "DM / E-mail manual",
      approval_id: "G-03",
      status: "DRAFT",
    },
  ].map((d) => ({ ...d, updated: date }));
}

function buildApprovalQueue(date, health, signals) {
  const topSignal = signals[0];
  const expires = addDaysIso(date, 7);
  return [
    {
      id: "G-01",
      risk: "HIGH",
      action: "Executar 1 Pix real R$14,90 + 1 Stripe test em /conta",
      evidence: `HANDOFF §5A; providers=${health.providers ? JSON.stringify(health.providers) : "check live"}`,
      est_cost: "R$ 14,90 (reembolsável)",
      recommended: "GO",
      gate: "PENDING",
      expires,
    },
    {
      id: "G-02",
      risk: "MED",
      action: "Validar PDF real -> lote 2 ('Fazer outro lote') em prod",
      evidence: "HANDOFF §5A; Turnstile + Gemini fallback",
      est_cost: "R$ 0,00",
      recommended: "GO",
      gate: "PENDING",
      expires,
    },
    {
      id: "G-03",
      risk: "MED",
      action: "Enviar manualmente 3 abordagens (barter, rep 50%, global EN)",
      evidence: topSignal ? `top sinal ${topSignal.score}/100: ${topSignal.trigger.slice(0, 48)}` : "drafts/sales-outreach-drafts.md",
      est_cost: "R$ 0,00",
      recommended: "GO",
      gate: "PENDING",
      expires,
    },
    {
      id: "G-04",
      risk: "LOW",
      action: "Aprovar render MP4 local (HyperFrames) + gravação Ziggur",
      evidence: "drafts/hyperframes-reel-draft.html + ziggur-short-script.md",
      est_cost: "R$ 0,00 (sem TTS pago)",
      recommended: "GO",
      gate: "PENDING",
      expires,
    },
    {
      id: "G-05",
      risk: "LOW",
      action: "Publicar 2 carrosséis FitFolio 7 slides (PT-BR + EN)",
      evidence: "drafts/carousel-fitfolio-pt-en.md",
      est_cost: "R$ 0,00",
      recommended: "GO",
      gate: "PENDING",
      expires,
    },
    {
      id: "G-06",
      risk: "LOW",
      action: "Gerar 4 imagens estáticas (Warm Editorial + Brio) localmente",
      evidence: "drafts/image-generator-brief.md",
      est_cost: "R$ 0,00",
      recommended: "DEFER",
      gate: "PENDING",
      expires,
    },
    {
      id: "G-07",
      risk: "HIGH",
      action: "Habilitar stude-startup-os e pausar 5 sidecars antigos no painel",
      evidence: "docs/automations/startup-os/README.md",
      est_cost: "R$ 0,00",
      recommended: "GO",
      gate: "PENDING",
      expires,
    },
  ].slice(0, MAX_APPROVAL_GATES);
}

export function compactDossierToLimit(dossier, maxBytes = DOSSIER_BYTE_LIMIT) {
  const clone = JSON.parse(JSON.stringify(dossier));
  const size = () => Buffer.byteLength(JSON.stringify(clone), "utf8");
  if (size() <= maxBytes) return clone;

  // Step 1: trim snippets & evidence lengths.
  for (const s of clone.signals || []) {
    s.snippet = String(s.snippet || "").slice(0, 72);
    s.angle = String(s.angle || "").slice(0, 80);
  }
  if (size() <= maxBytes) return clone;

  // Step 2: drop lowest-scoring signals down to 4.
  while ((clone.signals || []).length > 4 && size() > maxBytes) {
    clone.signals.pop();
  }
  if (size() <= maxBytes) return clone;

  // Step 3: trim competitor benchmarks & degraded notes.
  if (clone.economics?.competitor_benchmarks) {
    clone.economics.competitor_benchmarks = clone.economics.competitor_benchmarks.slice(0, 3);
  }
  for (const d of clone.degraded_sources || []) {
    d.note = String(d.note || "").slice(0, 48);
  }
  while ((clone.degraded_sources || []).length > 5 && size() > maxBytes) {
    clone.degraded_sources.pop();
  }
  if (size() <= maxBytes) return clone;

  // Step 4: drop snippets completely and keep top 3 signals if still oversized.
  for (const s of clone.signals || []) delete s.snippet;
  while ((clone.signals || []).length > 3 && size() > maxBytes) {
    clone.signals.pop();
  }
  return clone;
}

export function buildUnifiedDossier({ mode, date, plans, research, social, content, health, signals }) {
  const degraded = [];
  if (research.degraded) degraded.push(research.degraded);
  if (social.degraded) degraded.push(social.degraded);
  for (const d of social.data?.degraded_sources || []) {
    degraded.push({
      id: String(d.id || "unknown"),
      platform: String(d.platform || "public"),
      status: String(d.status || "blocked"),
      note: sanitizeNoPii(d.note || "", 80),
    });
  }

  const hotCount = signals.filter((s) => s.tier === "HOT").length;
  const warmCount = signals.filter((s) => s.tier === "WARM").length;
  const topScore = signals[0]?.score ?? 0;
  const routesMetric = health.routesOk > 0 || mode !== "dry-run"
    ? `${health.routesOk}/${health.routesTotal}`
    : "skip (dry)";
  const evalMetric = health.evals.status === "skipped" ? "skip (dry)" : `${health.evals.passed} pass`;
  const healthStatus = health.evals.status.startsWith("CRIT")
    ? "CRIT"
    : health.routesOk === health.routesTotal && health.evals.status === "OK"
      ? "OK"
      : mode === "dry-run"
        ? "N/A"
        : "WARN";

  const kpis = [
    {
      kpi: "Custo fixo / APIs",
      value: "R$ 0,00",
      delta: "cap R$ 0",
      status: "OK",
      source: "spend-guard",
    },
    {
      kpi: "Sinais qualificados",
      value: `${signals.length} (${hotCount} HOT / ${warmCount} WARM)`,
      delta: `top ${topScore}/100`,
      status: signals.length > 0 ? "OK" : "WARN",
      source: "social+research",
    },
    {
      kpi: "Rotas prod & evals",
      value: `${routesMetric} · ${evalMetric}`,
      delta: `tsc=${health.typecheck}`,
      status: healthStatus,
      source: "support-probe",
    },
    {
      kpi: "Checkout ativo",
      value: health.providers ? `pix=${health.providers.pix ? "on" : "off"} stripe=${health.providers.stripe ? "on" : "off"}` : "verificar live",
      delta: "Fase B live",
      status: health.providers?.pix && health.providers?.stripe ? "OK" : mode === "dry-run" ? "N/A" : "WARN",
      source: "/api/checkout/providers",
    },
    {
      kpi: "Assets / Rascunhos",
      value: `5 DRAFT · ${content.catalog_carousels} catálogo`,
      delta: `${content.persona_accounts} contas`,
      status: "OK",
      source: "drafts+hooks",
    },
  ];

  const competitorBenchmarks = (research.data?.pricing || [])
    .filter((p) => (p.price_lines || []).length > 0)
    .map((p) => {
      const priced = p.price_lines.find((l) => /R\$|\$|€|£|\/m[eê]s|\/mo|month|year|ano/i.test(String(l)));
      return {
        name: sanitizeNoPii(p.name, 28),
        market: String(p.market || "global"),
        line: sanitizeNoPii(priced || p.price_lines[0], 72),
      };
    })
    .filter((b) => b.line.length >= 4 && !/^(planos|pro|anual)$/i.test(b.line))
    .slice(0, 4);

  const rawDossier = {
    schema_version: "1.0",
    run_id: `stude-os-${date}-${mode}`,
    generated_at: new Date().toISOString(),
    mode,
    project: {
      slug: "stude-now",
      preset: "saas-web",
      cost_cap_brl: 0,
    },
    kpis,
    approval_queue: buildApprovalQueue(date, health, signals),
    signals,
    drafts: buildDraftManifest(date),
    health: health.checks,
    economics: {
      cost_brl: 0,
      cost_cap_brl: 0,
      paid_api_lock: true,
      plans_count: plans.length,
      price_range_brl: plans.length ? `${plans[0].priceLabel}–${plans[plans.length - 1].priceLabel}` : "n/a",
      price_range_usd: plans.length ? `${plans[0].usdPriceLabel}–${plans[plans.length - 1].usdPriceLabel}` : "n/a",
      trial_days: 17,
      refund_days: 7,
      pix_live: Boolean(health.providers?.pix),
      stripe_live: Boolean(health.providers?.stripe),
      gemini_ref: "gemini-3.5-flash-lite ($0.30/1M in, $2.50/1M out, $0.03 cache)",
      bloco1_caps: "100k req/d Workers · 500MB DB · 50k MAU Supabase Free",
      bloco2_triggers: "Workers Paid $5/mês ou Supabase Pro $25/mês (pós-receita)",
      competitor_benchmarks: competitorBenchmarks,
      plans: plans.map((p) => ({
        id: p.id,
        brl: p.priceLabel,
        usd: p.usdPriceLabel,
        days: p.durationDays,
      })),
    },
    x_profiles: (social.data?.x_profiles || []).slice(0, 4).map((x) => ({
      handle: String(x.handle || ""),
      followers: Number(x.followers) || 0,
      tweets: Number(x.tweets) || 0,
    })),
    kill_switch: [
      {
        item: "ElevenLabs TTS pago",
        reason: "Sem receita validada ainda; usar voz própria/grátis até 1º Pix",
        status: "HOLD",
      },
      {
        item: "5 sidecars legados fragmentados",
        reason: "Consolidados neste Startup OS único (desativar manualmente no painel)",
        status: "DEACTIVATE",
      },
      {
        item: "Endpoints bloqueados (Reddit 403 / X syndication 429)",
        reason: "Zero bypass de anti-bot; substituir por RSS público se continuar 3 ciclos",
        status: degraded.some((d) => d.status === "blocked") ? "WATCH" : "OK",
      },
    ],
    degraded_sources: degraded,
  };

  return compactDossierToLimit(rawDossier, DOSSIER_BYTE_LIMIT);
}

export function renderCockpitMarkdown(dossier, date) {
  const degradedLabel = dossier.degraded_sources.length
    ? dossier.degraded_sources.map((d) => `${d.id}(${d.status})`).join(", ")
    : "none";

  const lines = [
    `# Startup OS Cockpit — ${dossier.project.slug} (${date})`,
    `> Mode: \`${dossier.mode}\` · Run ID: \`${dossier.run_id}\` · Cost: \`R$ 0.00\` · Degraded sources: \`${degradedLabel}\``,
    "",
    "## 1. Executive Snapshot (Top 5 Numbers)",
    "| KPI | Value | Delta | Status | Source |",
    "| :--- | :--- | :--- | :--- | :--- |",
    ...dossier.kpis.map((k) => `| ${k.kpi} | ${k.value} | ${k.delta} | ${k.status} | ${k.source} |`),
    "",
    "## 2. Go / No-Go Approval Queue",
    "| ID | Risk | Proposed Action | Evidence / Ref | Est. Cost | Recommended | Gate | Expires |",
    "| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |",
    ...dossier.approval_queue.map(
      (g) => `| ${g.id} | ${g.risk} | ${g.action} | ${sanitizeNoPii(g.evidence, 68)} | ${g.est_cost} | ${g.recommended} | ${g.gate} | ${g.expires} |`
    ),
    "",
    "## 3. Sales & Buying Signals (Ranked)",
    "| Score | Tier | Source | Trigger / Pain | Angle | Draft Ref | Age |",
    "| :--- | :--- | :--- | :--- | :--- | :--- | :--- |",
    ...(dossier.signals.length
      ? dossier.signals.map(
          (s) => `| ${s.score} | ${s.tier} | ${s.source} | ${sanitizeNoPii(s.trigger, 72)} | ${sanitizeNoPii(s.angle, 64)} | ${s.draft_ref} | ${s.age_d}d |`
        )
      : ["| - | - | - | Sem sinais HOT/WARM nesta coleta | - | - | - |"]),
    "",
    "## 4. Drafts Ready for Review",
    "| Asset ID | Kind | Path | Channel | Approval ID | Status |",
    "| :--- | :--- | :--- | :--- | :--- | :--- |",
    ...dossier.drafts.map((d) => `| ${d.id} | ${d.kind} | ${d.path} | ${d.channel} | ${d.approval_id} | ${d.status} |`),
    "",
    "## 5. Product, Architecture & Health",
    "| Check | Status | Metric | Action / Blocker |",
    "| :--- | :--- | :--- | :--- |",
    ...dossier.health.map((h) => `| ${h.check} | ${h.status} | ${h.metric} | ${h.action} |`),
    "",
    "## 6. Unit Economics & Spend Guard",
    "| Metric | Current | Cap / Target | Status |",
    "| :--- | :--- | :--- | :--- |",
    `| API & Infra Spend | R$ 0,00 | Cap R$ ${dossier.economics.cost_cap_brl.toFixed(2).replace(".", ",")} (paid lock=${dossier.economics.paid_api_lock}) | OK |`,
    `| Planos Fase B (${dossier.economics.plans_count}) | ${dossier.economics.price_range_brl} / ${dossier.economics.price_range_usd} | Trial ${dossier.economics.trial_days}d · Reembolso ${dossier.economics.refund_days}d | OK |`,
    `| Gemini ref | ${dossier.economics.gemini_ref} | Manter cache SHA-256 ativo | OK |`,
    `| Infra Bloco I | ${dossier.economics.bloco1_caps} | Upgrade Bloco II: ${dossier.economics.bloco2_triggers} | OK |`,
    ...dossier.economics.competitor_benchmarks.slice(0, 2).map(
      (b) => `| Benchmark ${b.name} (${b.market}) | ${b.line} | Referência externa | N/A |`
    ),
    "",
    "## 7. Next Action & Kill Switch",
    "- **Single Weekly Priority:** Validar 1º pagamento real Pix (`R$ 14,90`) em produção no `/conta`.",
    "- **Current Bet / Rock:** Fechar validação humana Bloco I (PDF lote 2, Pix, Stripe, OAuth Branding) — meta 14 dias.",
    `- **Kill Switch Candidates:** ${dossier.kill_switch.map((k) => `${k.item} [${k.status}]`).join(" · ")}.`,
    `- **Legacy Consolidation / Notes:** Desativar manualmente no painel os 5 sidecars antigos (${LEGACY_SIDECARS.join(", ")}) após habilitar \`stude-startup-os\` (ver \`docs/automations/startup-os/README.md\`). Nunca editar \`config.json\`. Dados agregados de Supabase/Stripe MCP entram na execução do agente Pro.`,
    "",
  ];

  // Guarantee strict <= 180 lines contract.
  return lines.slice(0, COCKPIT_LINE_LIMIT).join("\n");
}

function escapeHtml(text) {
  return String(text || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function buildDraftContents(dossier, date) {
  const paywallSignal = dossier.signals.find((s) => /paywall|pay|worth|cost|cancel|cobran/i.test(`${s.trigger} ${s.snippet || ""}`)) || dossier.signals[0];
  const topPain = paywallSignal?.trigger || "Quizlet (1★): paywall após poucas questões";
  const topSnippet = sanitizeNoPii(paywallSignal?.snippet || "I took hours to make flashcards and now paywalls block review.", 110);
  const secondPain = dossier.signals.find((s) => s.id !== paywallSignal?.id)?.trigger || "Revisão espaçada / FSRS até a prova";
  const priceRangeBrl = dossier.economics.price_range_brl;
  const priceRangeUsd = dossier.economics.price_range_usd;

  const hyperframesHtml = `<!DOCTYPE html>
<html lang="pt-BR">
  <head>
    <meta charset="utf-8" />
    <title>stude.now — Startup OS Reel Draft (${date})</title>
    <script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script>
    <style>
      * { box-sizing: border-box; margin: 0; padding: 0; }
      html, body { width: 1080px; height: 1920px; overflow: hidden; background: #fbf8f1; color: #1f1d1a; font-family: "DM Sans", "Inter", sans-serif; }
      #root { position: relative; width: 1080px; height: 1920px; background: #fbf8f1; background-image: radial-gradient(rgba(31,29,26,0.06) 1.5px, transparent 1.5px); background-size: 26px 26px; overflow: hidden; }
      .clip { position: absolute; inset: 0; }
      .safe { position: absolute; top: 170px; right: 160px; bottom: 280px; left: 72px; }
      .pill { display: inline-block; padding: 10px 20px; background: #fff; border: 3px solid #1f1d1a; box-shadow: 4px 4px 0 #1f1d1a; font-family: "JetBrains Mono", monospace; font-size: 24px; font-weight: 700; }
      .headline { font-size: 82px; font-weight: 900; line-height: 0.96; letter-spacing: -0.03em; text-transform: lowercase; }
      .card { margin-top: 40px; background: #fff; border: 4px solid #1f1d1a; border-radius: 26px; box-shadow: 8px 8px 0 #1f1d1a; padding: 36px; }
      .flood { position: absolute; inset: 0; background: #158a43; color: #fff; display: flex; flex-direction: column; justify-content: center; padding: 170px 160px 280px 72px; }
      .badge-err { color: #d42c3d; font-family: "JetBrains Mono", monospace; font-size: 24px; font-weight: 700; }
      .sub { font-size: 46px; font-weight: 700; line-height: 1.15; margin-top: 18px; }
    </style>
  </head>
  <body>
    <!-- DRAFT ONLY: nao renderizar MP4 sem Gate G-04 = GO -->
    <div id="root" data-composition-id="stude-startup-os-${date}" data-start="0" data-duration="22" data-width="1080" data-height="1920">
      <section id="s1" class="clip" data-start="0" data-duration="4.5" data-track-index="1">
        <div id="s1-inner" class="safe">
          <span class="pill">draft ${date} · dor real da semana</span>
          <h1 class="headline" style="color:#158a43;margin-top:34px;">montou baralho e levou paywall</h1>
          <div class="card">
            <p class="badge-err">${escapeHtml(topPain)}</p>
            <p class="sub">"${escapeHtml(topSnippet)}"</p>
          </div>
        </div>
      </section>
      <section id="s2" class="clip" data-start="4.5" data-duration="5.0" data-track-index="1">
        <div id="s2-inner" class="flood">
          <span class="pill" style="color:#1f1d1a;">sem trava na entrada</span>
          <h2 class="headline" style="color:#fff;margin-top:36px;">joga o pdf. responde 5 questões.</h2>
          <p class="sub" style="color:#fbf8f1;">17 dias com tudo liberado, sem cartão. depois você decide.</p>
        </div>
      </section>
      <section id="s3" class="clip" data-start="9.5" data-duration="7.0" data-track-index="1">
        <div id="s3-inner" class="safe">
          <span class="pill">demo real · capturebox</span>
          <div class="card">
            <p class="badge-err" style="color:#158a43;">NOTA | PDF | FOTO | ÁUDIO</p>
            <p class="sub">1. Cola a aula da semana.</p>
            <p class="sub">2. Recebe 5 questões com trecho literal.</p>
            <p class="sub">3. Revisão FSRS + exporta CSV pro Anki.</p>
          </div>
          <p class="sub" style="font-size:38px;margin-top:34px;">Preços: ${escapeHtml(priceRangeBrl)} (${escapeHtml(priceRangeUsd)})</p>
        </div>
      </section>
      <section id="s4" class="clip" data-start="16.5" data-duration="5.5" data-track-index="1">
        <div id="s4-inner" class="flood" style="background:#1f1d1a;">
          <h2 class="headline" style="color:#fbf8f1;">comenta prova</h2>
          <p class="sub" style="color:#158a43;">que eu mando o link direto.</p>
          <p class="sub" style="font-size:34px;color:#fbf8f1;margin-top:40px;">stude.now · 7 dias de reembolso · sem pegadinha</p>
        </div>
      </section>
    </div>
    <script>
      window.__hf = { total: 22 };
      gsap.fromTo("#s1-inner", { opacity: 0, y: 28 }, { opacity: 1, y: 0, duration: 0.35, ease: "power4.out" });
      gsap.fromTo("#s2-inner", { opacity: 0, scale: 0.92 }, { opacity: 1, scale: 1, duration: 0.3, delay: 4.5, ease: "back.out(1.4)" });
      gsap.fromTo("#s3-inner", { opacity: 0, y: 26 }, { opacity: 1, y: 0, duration: 0.35, delay: 9.5, ease: "power4.out" });
      gsap.fromTo("#s4-inner", { opacity: 0, scale: 0.95 }, { opacity: 1, scale: 1, duration: 0.3, delay: 16.5, ease: "power3.out" });
    </script>
  </body>
</html>
`;

  const carouselMd = `# Carrosséis FitFolio (7 slides) — DRAFT (${date})

> Status: \`DRAFT\` · Gate: \`G-05\` (\`PENDING\`) · Zero emojis nos slides 2–3 · Produto real entra só no Slide 4.  
> Dor real ancorada nesta semana: **${topPain}** · Sinal #2: **${secondPain}**

---

## Deck A — PT-BR (TikTok primeiro -> IG se passar de 2x média)

- **Slide 1 (Hook 1ª pessoa + parênteses):**  
  \`5 ajustes que eu fiz quando meu app travou na véspera da P1\`  
  \`(o 4º leva menos de 2 minutos)\`
- **Slide 2 (zero emojis):**  
  \`1. Parei de montar 80 flashcards à mão às 23h.\`  
  \`Quando o app cobra depois de 4 perguntas, você perde tempo e calma.\`
- **Slide 3 (zero emojis):**  
  \`2. Passo a aula pra 5 questões curtas logo depois da sala.\`  
  \`Testar o trecho que o professor explicou mostra onde dá branco antes da prova.\`
- **Slide 4 (Produto real — screenshot):**  
  \`3. O site que eu uso pra transformar PDF em teste sem cadastro.\`  
  \`[SCREENSHOT REAL: CaptureBox do stude.now com Nota | PDF | Foto | Áudio + 1 questão com source_excerpt]\`
- **Slide 5:**  
  \`4. Só reviso a fila de erros com repetição espaçada (FSRS).\`  
  \`Se quiser levar pro Anki, exporta CSV grátis direto do navegador.\`
- **Slide 6:**  
  \`5. Se precisar de semana de prova, pago avulso R$ 14,90 sem renovação surpresa.\`  
  \`17 dias liberados antes de pagar qualquer coisa, com reembolso em 7 dias.\`
- **Slide 7 (CTA leve):**  
  \`Salva isso antes da sua próxima P1 e manda pro grupo da turma.\`

**Legenda sugerida:** Montei resumo a noite inteira e travei na hora da revisão. Esse fluxo resolveu com o próprio PDF da aula. #faculdade #p1 #estudos #universitario

---

## Deck B — EN (Global StudyTok — US/UK/CA/AU)

- **Slide 1 (first-person hook + parenthetical):**  
  \`5 things I changed after getting locked out mid-finals\`  
  \`(step 4 saves an hour per lecture)\`
- **Slide 2 (zero emojis):**  
  \`1. Stopped paying after 4 flashcards just to check what I missed.\`  
  \`Midterms week is too short for surprise paywalls.\`
- **Slide 3 (zero emojis):**  
  \`2. Run 5 short questions the same day a lecture drops.\`  
  \`Seeing the exact source paragraph beats rereading 60 highlighted slides.\`
- **Slide 4 (Product slide — real screenshot):**  
  \`3. Drop the PDF into stude.now with zero signup wall.\`  
  \`[REAL SCREENSHOT: stude.now EN CaptureBox + 5-question quiz + FSRS ReadinessRing]\`
- **Slide 5:**  
  \`4. Keep your data portable.\`  
  \`Export clean Anki CSV right from the browser whenever you want.\`
- **Slide 6:**  
  \`5. 17 days free without a card.\`  
  \`Exam Week pass is $3.90 one-time, annual is $39.90 ($3.33/mo equivalent).\`
- **Slide 7 (soft CTA):**  
  \`Save this before your next midterm and share it with your study group.\`

**Caption:** Spent hours making decks before getting hit by a paywall right before exams. Switching to 5 quick source-backed questions fixed it. #finals #studytok #medschool #flashcards

---

**Checagem LGPD / IP:** apagar nomes, CPFs, prontuários e fotos de pacientes antes de gravar prints (LGPD Art. 11). Zero marcas/mascotes de terceiros.
`;

  const ziggurMd = `# Roteiros Curtos Ziggur / Faceless (15–30s) — DRAFT (${date})

> Status: \`DRAFT\` · Gate: \`G-04\` (\`PENDING\`) · Áudio alvo: \`-14 LUFS\` (true peak \`-1.0 dBTP\`).  
> **Sem ElevenLabs pago** até aprovação explícita no Gate; usar voz própria ou leitura seca.

## Roteiro PT-BR (~24s) — Palavra-chave: \`PROVA\`
- **0–3s (Hook visual):** Tela papel \`#FBF8F1\`, recorte da reclamação real (\`${topPain}\`).  
  *Fala:* "Imagina passar horas montando flashcard e o app travar depois de quatro perguntas."
- **3–16s (Demo real \`CaptureBox\`):** Gravação de tela real subindo PDF ou foto da lousa em \`stude.now\`.  
  *Fala:* "No stude.now você cola a nota ou sobe o PDF da aula sem criar conta. Saem cinco questões curtas com o trecho exato da fonte, fila FSRS pros erros e exportação grátis pro Anki."
- **16–24s (Oferta real + CTA):** Mostrar \`/conta\` sem susto (\`17 dias\`, Semana de Prova \`R$ 14,90\`).  
  *Fala:* "Comenta PROVA que eu te mando o link direto."

## Script EN (~22s) — Keyword: \`EXAM\`
- **0–3s (Visual hook):** Real 1-star review theme (\`${topPain}\`).  
  *VO:* "You spent hours building flashcards and got hit with a paywall before finals."
- **3–15s (Real demo):** Screen-record dropping a lecture PDF into \`stude.now\` (EN locale).  
  *VO:* "Drop your slides into stude.now without signing up. Five source-backed questions, FSRS review, and free Anki CSV export. Seventeen days free, no card."
- **15–22s (CTA):**  
  *VO:* "Comment EXAM and I will send the link."

## SFX mínimos
- \`pop.wav\` nos cards iniciais (0–3s) · \`whoosh.wav\` no corte pra demo · \`chime.wav\` no acerto.
`;

  const imageBriefMd = `# Brief de Prompts de Imagem — DRAFT (${date})

> Status: \`DRAFT\` · Gate: \`G-06\` (\`PENDING\`) · Estética: **Warm Editorial** (\`#F7F4EE\` / \`#FBF8F1\`, tinta \`#1F1D1A\`, acento único esmeralda \`#158A43\`).  
> Marca: mascote original em pixel art **Brio** (caderno geométrico). Zero IP de terceiros, zero rosto real de aluno/paciente (LGPD Art. 11).

| Asset | Uso | Aspecto | Prompt-base |
| :--- | :--- | :--- | :--- |
| IMG-01 | Capa Carrossel PT-BR | 4:5 (1080×1350) | Minimalist editorial flat paper illustration on \`#FBF8F1\` dot-grid background, clean dark charcoal \`#1F1D1A\` ink outlines, neat stack of lecture PDF pages transforming into 5 crisp quiz index cards with one emerald \`#158A43\` accent tab, zero text, flat Swiss print texture. |
| IMG-02 | Slide Dor / Antes | 4:5 (1080×1350) | Warm editorial desk scene from top-down angle, messy highlighted paper notes and coffee mug under dim lamp, muted cream \`#F7F4EE\` and coral \`#D42C3D\` warning stamp accent, clean vector-like ink drawing, zero logos, zero text. |
| IMG-03 | Mascote Brio — Estudo | 1:1 (1024×1024) | Original cute minimalist geometric notebook mascot in crisp pixel art on flat \`#F7F4EE\` paper background, subtle emerald \`#158A43\` bookmark ribbon, dark charcoal \`#1F1D1A\` outline, cheerful calm expression, no bird/owl features, no text. |
| IMG-04 | Fundo Stories Pós-Lote | 9:16 (1080×1920) | Clean mobile wallpaper background in warm cream paper \`#F7F4EE\` with faint horizontal notebook rule lines and a single vertical emerald \`#158A43\` margin line on the left, subtle paper grain, ample empty center space for UI stats overlay, zero text. |

**Checklist antes de gerar:** confirmar que o gerador escolhido tem custo \`R$ 0,00\` (sem API paga).
`;

  const outreachMd = `# Abordagens Humanizadas de Vendas & Parcerias — DRAFT (${date})

> Status: \`DRAFT\` · Gate: \`G-03\` (\`PENDING\`) · **ENVIO 100% MANUAL.** Zero disparo automático, zero scraping de LinkedIn, zero PII.  
> Base de dor real desta semana: **${topPain}** · Números reais Fase B: \`${priceRangeBrl}\` / \`${priceRangeUsd}\`, trial \`17 dias\`, reembolso \`7 dias\`.

---

## 1. Micro-Influenciador Universitário (2k–30k seguidores · Permuta PT-BR)
**Assunto:** Acesso Anual pro seu semestre pra testar no stude.now

Oi [Nome], acompanho seus posts de [Curso] e gosto do jeito direto que você mostra revisão de prova.

Essa semana vi vários estudantes reclamando de app travando atrás de paywall bem na véspera de prova. No stude.now você sobe o PDF da aula ou foto da lousa sem cadastro, responde 5 questões com o trecho da fonte e ainda exporta CSV pro Anki se quiser.

Queria te liberar o plano Anual (ou um link de Turma pra sua sala) sem custo pra você testar numa matéria real. Se curtir e fizer sentido, topa mostrar em 1 vídeo curto? Sem obrigação.

## 2. Representante de Turma (Comissão 50% recorrente · Plano Turma R$ 99,00/mês)
**Assunto:** Link da sala pra P1 + 50% recorrente no stude.now

Oi [Nome], vi que você ajuda a organizar os resumos de [Curso].

No modo Turma (\`/t/\`) do stude.now, você sobe o PDF da aula uma vez só e até 50 alunos da sala revisam as mesmas questões pelo celular sem ficar caçando arquivo no WhatsApp.

Pra representantes de sala estamos oferecendo 50% recorrente nas renovações do plano Turma (R$ 99,00/mês, cerca de R$ 1,98 por aluno) — ou teste grátis pra próxima P1. Se quiser, me manda o tema da próxima prova que eu preparo um link de exemplo.

## 3. Global Study Creator (EN — StudyTok / Med / Exam Prep)
**Subject:** Free Annual pass to test stude.now with your real lecture PDFs

Hi [Name], been following your exam prep notes and appreciate how practical your routines are.

A lot of students this week got hit with paywalls right after building flashcards ("${sanitizeNoPii(topSnippet, 85)}"). We built stude.now so you drop a PDF or whiteboard photo with zero signup wall, get 5 source-backed questions, FSRS review, and free Anki CSV export. It ships in 10 languages.

Happy to unlock a free Annual pass ($39.90 value) or a 50-student class link to test on your next lecture. If it actually helps, would you be open to a quick 20s study-with-me clip? No strings attached.

## 4. Resposta Rápida em DM (Comentário \`PROVA\` / \`PDF\` / \`EXAM\`)
Oi! Aqui está o link direto do stude.now: https://stude-now.estudo-sistema.workers.dev

Não precisa criar conta pra testar: cola um trecho de nota, sobe o PDF ou manda foto da lousa e saem 5 questões curtas na hora. Se rodar numa matéria hoje, me conta o que achou.

## 5. Respostas Curtas a Objeções
- **LGPD:** "Não vendemos dado e o app não usa pixel de anúncio. Evite subir nome, CPF ou prontuário de paciente (LGPD Art. 11). Você exporta JSON e apaga a conta quando quiser em \`/conta\`."
- **'Já uso Anki':** "Ótimo — o stude.now não prende seu material. Você gera as questões rápido do PDF e exporta CSV compatível com Anki grátis no navegador."
- **'Não quero assinatura':** "Tem 17 dias livres sem cartão. Se só quiser a semana de prova, o passe de 14 dias é R$ 14,90 ($3.90) pagamento único, sem renovação automática, com 7 dias de reembolso."

## 6. Follow-up Manual (D+3 / D+7)
- **D+3:** "Oi [Nome], conseguiu testar com algum PDF dessa semana? Se quiser, gero 1 link rápido da sua matéria."
- **D+7:** "Fechando por aqui pra não lotar sua caixa — se precisar na próxima P1, o acesso fica de pé. Bons estudos!"
`;

  return [
    { filename: "hyperframes-reel-draft.html", content: hyperframesHtml },
    { filename: "carousel-fitfolio-pt-en.md", content: carouselMd },
    { filename: "ziggur-short-script.md", content: ziggurMd },
    { filename: "image-generator-brief.md", content: imageBriefMd },
    { filename: "sales-outreach-drafts.md", content: outreachMd },
  ];
}

function writeFileUtf8(filePath, content) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, content, "utf8");
  return Buffer.byteLength(content, "utf8");
}

export async function runStartupOs(rawOpts = {}, repoRoot = REPO_ROOT) {
  const opts = {
    mode: rawOpts.mode || (rawOpts.dryRun ? "dry-run" : "on-demand"),
    dryRun: Boolean(rawOpts.dryRun || rawOpts.mode === "dry-run"),
    outDir: rawOpts.outDir || "",
    docsDir: rawOpts.docsDir || "",
    date: rawOpts.date || todayIsoDate(),
    refreshSocial: Boolean(rawOpts.refreshSocial),
    skipProbes: Boolean(rawOpts.skipProbes),
  };

  const refreshIssue = maybeRefreshSocial(repoRoot, opts);
  const plans = readPlansFromConfig(repoRoot);
  const research = loadResearch(repoRoot);
  const social = loadSocial(repoRoot, { dryRun: opts.dryRun });
  if (refreshIssue) social.data.degraded_sources = [...(social.data.degraded_sources || []), refreshIssue];
  const content = loadContentSummary(repoRoot);
  const health = await collectHealth(repoRoot, opts);
  const signals = scoreAndFilterSignals(social.data, research.data, MAX_SIGNALS);

  const dossier = buildUnifiedDossier({
    mode: opts.mode,
    date: opts.date,
    plans,
    research,
    social,
    content,
    health,
    signals,
  });

  const cockpitMd = renderCockpitMarkdown(dossier, opts.date);
  const drafts = buildDraftContents(dossier, opts.date);

  const resolvedOutDir = opts.outDir ? path.resolve(repoRoot, opts.outDir) : DEFAULT_OUT_DIR;
  const resolvedDocsDir = opts.docsDir ? path.resolve(repoRoot, opts.docsDir) : DEFAULT_DOCS_DIR;
  const dossierPath = path.join(resolvedOutDir, "startup-os-dossier.json");
  const cockpitPath = path.join(resolvedDocsDir, `${opts.date}-cockpit.md`);
  const draftsDir = path.join(resolvedDocsDir, "drafts");

  const shouldWrite = !opts.dryRun || Boolean(opts.outDir) || Boolean(opts.docsDir);
  let dossierBytes = Buffer.byteLength(JSON.stringify(dossier), "utf8");
  let cockpitLines = cockpitMd.split(/\r?\n/).length;

  if (shouldWrite) {
    if (!opts.dryRun || opts.outDir) {
      dossierBytes = writeFileUtf8(dossierPath, JSON.stringify(dossier));
    }
    if (!opts.dryRun || opts.docsDir) {
      writeFileUtf8(cockpitPath, cockpitMd);
      for (const d of drafts) {
        writeFileUtf8(path.join(draftsDir, d.filename), d.content);
      }
    }
  }

  return {
    dossier,
    dossierPath: !opts.dryRun || opts.outDir ? dossierPath : "(dry-run memory)",
    cockpitPath: !opts.dryRun || opts.docsDir ? cockpitPath : "(dry-run memory)",
    draftsDir: !opts.dryRun || opts.docsDir ? draftsDir : "(dry-run memory)",
    dossierBytes,
    cockpitLines,
    draftsCount: drafts.length,
    shouldWrite,
  };
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const res = await runStartupOs(opts, REPO_ROOT);
  const hot = res.dossier.signals.filter((s) => s.tier === "HOT").length;
  const warm = res.dossier.signals.filter((s) => s.tier === "WARM").length;
  console.log(
    [
      `[startup-os] mode=${opts.mode} date=${opts.date} cost=R$0.00`,
      `[startup-os] signals=${res.dossier.signals.length} (HOT=${hot} WARM=${warm}) gates=${res.dossier.approval_queue.length} (PENDING)`,
      `[startup-os] degraded=${res.dossier.degraded_sources.length} drafts=${res.draftsCount} (DRAFT)`,
      `[startup-os] dossier=${res.dossierPath} bytes=${res.dossierBytes}/${DOSSIER_BYTE_LIMIT}`,
      `[startup-os] cockpit=${res.cockpitPath} lines=${res.cockpitLines}/${COCKPIT_LINE_LIMIT}`,
      `[startup-os] drafts_dir=${res.draftsDir}`,
    ].join("\n")
  );
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  main().catch((err) => {
    console.error(`[startup-os] error: ${err?.message || err}`);
    process.exit(1);
  });
}
