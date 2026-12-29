#!/usr/bin/env node
/**
 * Unified weekly ops dossier builder for stude-now departments: content, sales, support, finance.
 * - Zero external dependencies (Node stdlib only).
 * - Zero PII and zero secret logging.
 * - Compute-over-Context: emits compact JSON dossiers (<= 8 KB) + concise stdout (<= 10 lines).
 */

import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..");
const PROD_URL = "https://stude-now.estudo-sistema.workers.dev";
const CRON_URL = "https://stude-now-cron.estudo-sistema.workers.dev";
const PROD_ROUTES = ["/", "/estudar", "/conta", "/privacidade", "/termos", "/api/checkout/providers"];
const DEFAULT_OUT_DIR = path.join(REPO_ROOT, "automations", "output");

function parseArgs(argv) {
  let dept = "";
  let dryRun = false;
  let outDir = "";

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--dry-run") {
      dryRun = true;
    } else if (arg.startsWith("--dept=")) {
      dept = arg.slice("--dept=".length).trim().toLowerCase();
    } else if (arg === "--dept" && argv[i + 1]) {
      dept = argv[i + 1].trim().toLowerCase();
      i += 1;
    } else if (arg.startsWith("--out-dir=")) {
      outDir = arg.slice("--out-dir=".length).trim();
    } else if (arg === "--out-dir" && argv[i + 1]) {
      outDir = argv[i + 1].trim();
      i += 1;
    }
  }
  return { dept, dryRun, outDir };
}

function todayIsoDate() {
  return new Date().toISOString().slice(0, 10);
}

function writeJsonCompact(filePath, data) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const serialized = JSON.stringify(data, null, 0);
  fs.writeFileSync(filePath, serialized, "utf8");
  return Buffer.byteLength(serialized, "utf8");
}

function resolveDossierPath(outDir, filename) {
  const base = outDir ? path.resolve(REPO_ROOT, outDir) : DEFAULT_OUT_DIR;
  return path.join(base, filename);
}

export function readPlansFromConfig(repoRoot = REPO_ROOT) {
  const plansPath = path.join(repoRoot, "src", "config", "plans.ts");
  if (!fs.existsSync(plansPath)) return [];
  const src = fs.readFileSync(plansPath, "utf8");
  const blocks = src.match(/\{\s*id:\s*"[^"]+"[\s\S]*?available:\s*(?:true|false),?\s*\}/g) || [];
  return blocks.map((b) => {
    const pick = (re) => (b.match(re)?.[1] ?? "").trim();
    return {
      id: pick(/id:\s*"([^"]+)"/),
      name: pick(/name:\s*"([^"]+)"/),
      priceCents: Number(pick(/priceCents:\s*(\d+)/)) || 0,
      usdPriceCents: Number(pick(/usdPriceCents:\s*(\d+)/)) || 0,
      durationDays: Number(pick(/durationDays:\s*(\d+)/)) || 0,
      priceLabel: pick(/priceLabel:\s*"([^"]+)"/),
      usdPriceLabel: pick(/usdPriceLabel:\s*"([^"]+)"/),
      monthlyEquivalent: pick(/monthlyEquivalent:\s*"([^"]+)"/) || undefined,
      available: pick(/available:\s*(true|false)/) === "true",
    };
  });
}

export function extractTopPainsFromBrief(markdown, limit = 4) {
  const lines = String(markdown || "").split(/\r?\n/);
  const secIdx = lines.findIndex((l) => /^##\s+3\.\s+O que Estudantes Pedem/i.test(l));
  if (secIdx === -1) return [];

  const pains = [];
  for (let i = secIdx + 1; i < lines.length; i += 1) {
    const line = lines[i].trim();
    if (line.startsWith("## ")) break;
    if (!line.startsWith("|")) continue;
    if (/^\|\s*(?:Tema|:---)/i.test(line)) continue;
    const cols = line
      .split("|")
      .slice(1, -1)
      .map((c) => c.trim());
    if (cols.length >= 5) {
      pains.push({
        theme: cols[0],
        mentions: Number(cols[1]) || 0,
        negative: Number(cols[2]) || 0,
        competitors: cols[3],
        angle: cols[4],
      });
    }
    if (pains.length >= limit) break;
  }
  return pains;
}

export function summarizePayments(rows) {
  const byStatus = { paid: 0, pending: 0, expired: 0, refunded: 0 };
  const paidByProvider = {};
  const paidByPlan = {};
  let paidTotalCents = 0;

  for (const row of rows || []) {
    const status = String(row?.status || "unknown");
    const cents = Number(row?.amount_cents) || 0;
    if (status in byStatus) byStatus[status] += 1;
    if (status === "paid") {
      paidTotalCents += cents;
      const provider = String(row?.provider || "unknown");
      const plan = String(row?.plan_id || "unknown");
      paidByProvider[provider] = (paidByProvider[provider] || 0) + cents;
      paidByPlan[plan] = (paidByPlan[plan] || 0) + cents;
    }
  }
  return { totalRows: (rows || []).length, byStatus, paidTotalCents, paidByProvider, paidByPlan };
}

function loadResearchDossier(repoRoot = REPO_ROOT) {
  const dossierPath = path.join(repoRoot, "research", "output", "latest-dossier.json");
  if (fs.existsSync(dossierPath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(dossierPath, "utf8"));
      return { source: dossierPath, data: parsed };
    } catch {
      // Fallback to newest markdown brief below.
    }
  }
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
  if (candidates.length === 0) return { source: null, data: null };
  candidates.sort((a, b) => path.basename(b).localeCompare(path.basename(a)));
  const best = candidates[0];
  const md = fs.readFileSync(best, "utf8");
  return {
    source: best,
    data: {
      ran_at: path.basename(best).slice(0, 10),
      pricing: [],
      reviews: [],
      top_themes: extractTopPainsFromBrief(md, 4).map((p) => ({
        label: p.theme,
        mention_count: p.mentions,
        negative_mentions: p.negative,
        stude_angle: p.angle,
        competitors_affected: p.competitors.split(",").map((s) => s.trim()).filter(Boolean),
        sample_quotes: [],
      })),
    },
  };
}

function readHooksCatalogSummary() {
  const catalogPath = path.join(REPO_ROOT, "marketing", "automations", "hooks-catalog.json");
  if (!fs.existsSync(catalogPath)) return { personaAccounts: [], carousels: [] };
  const catalog = JSON.parse(fs.readFileSync(catalogPath, "utf8"));
  return {
    personaAccounts: (catalog.personaAccounts || []).map((a) => ({
      id: a.id,
      persona: a.persona,
      niche: a.niche,
    })),
    carousels: (catalog.carousels || []).map((c) => ({
      id: c.id,
      niche: c.niche,
      slide1Hook: String(c.slide1Hook || "").slice(0, 90),
    })),
  };
}

function runNodeScript(scriptRelPath, extraArgs = []) {
  return execFileSync(process.execPath, [path.join(REPO_ROOT, scriptRelPath), ...extraArgs], {
    cwd: REPO_ROOT,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
}

function countDirs(dirPath) {
  if (!fs.existsSync(dirPath)) return 0;
  return fs.readdirSync(dirPath, { withFileTypes: true }).filter((d) => d.isDirectory()).length;
}

function runContent({ dryRun, outDir }) {
  const mode = dryRun ? "dry-run" : "live";
  const carOut = runNodeScript("marketing/automations/generate-carousels.mjs", dryRun ? ["--dry-run"] : []);
  const faceOut = runNodeScript("marketing/automations/generate-faceless-scripts.mjs", dryRun ? ["--dry-run"] : ["--write"]);
  runNodeScript("marketing/automations/build-content-calendar.mjs", dryRun ? ["--accounts=4", "--dry-run"] : ["--accounts=4"]);

  const carCount = dryRun
    ? Number((carOut.match(/(\d+)/) || ["0"])[1])
    : countDirs(path.join(REPO_ROOT, "marketing", "output", "carousels"));
  const faceCount = dryRun
    ? Number((faceOut.match(/(\d+)/) || ["0"])[1])
    : countDirs(path.join(REPO_ROOT, "marketing", "output", "faceless-scripts"));

  const research = loadResearchDossier(REPO_ROOT);
  const catalog = readHooksCatalogSummary();
  const plans = readPlansFromConfig(REPO_ROOT);
  const topThemes = (research.data?.top_themes || []).slice(0, 4).map((t) => ({
    label: t.label,
    mentions: t.mention_count,
    negative: t.negative_mentions,
    angle: t.stude_angle,
    quotes: (t.sample_quotes || []).slice(0, 2).map((q) => String(q).slice(0, 160)),
  }));
  const competitorQuotes = (research.data?.reviews || [])
    .flatMap((r) => (r.sample_complaints || []).slice(0, 1).map((q) => `[${r.name}/${r.country}] ${String(q).slice(0, 160)}`))
    .slice(0, 6);

  const dossier = {
    dept: "content",
    date: todayIsoDate(),
    mode,
    assets: { carousels_generated: carCount, faceless_generated: faceCount, calendar_30d: true },
    existing_carousels: catalog.carousels.slice(0, 10),
    persona_accounts: catalog.personaAccounts.slice(0, 8),
    research_source: research.source ? path.relative(REPO_ROOT, research.source) : null,
    top_themes: topThemes,
    verbatim_complaints: competitorQuotes,
    plans_ref: plans.map((p) => `${p.id}:${p.priceLabel}/${p.usdPriceLabel}`),
  };

  const dossierPath = resolveDossierPath(outDir, "content-dossier.json");
  const bytes = !dryRun || outDir ? writeJsonCompact(dossierPath, dossier) : Buffer.byteLength(JSON.stringify(dossier), "utf8");

  console.log(
    [
      `[content] mode=${mode} carousels=${carCount} faceless=${faceCount} calendar=ok`,
      `[content] themes=${topThemes.length} verbatim_quotes=${competitorQuotes.length} research=${research.source ? path.basename(research.source) : "none"}`,
      `[content] dossier=${!dryRun || outDir ? dossierPath : "(dry-run memory)"} bytes=${bytes}`,
      `[content] target_report=docs/automations/content/${todayIsoDate()}.md`,
    ].join("\n")
  );
}

function runSales({ dryRun, outDir }) {
  const mode = dryRun ? "dry-run" : "live";
  const research = loadResearchDossier(REPO_ROOT);
  const catalog = readHooksCatalogSummary();
  const plans = readPlansFromConfig(REPO_ROOT);

  const competitorPricing = (research.data?.pricing || [])
    .filter((p) => (p.price_lines || []).length > 0)
    .slice(0, 6)
    .map((p) => ({
      name: p.name,
      market: p.market,
      lines: p.price_lines.slice(0, 3).map((l) => String(l).slice(0, 100)),
    }));

  const topThemes = (research.data?.top_themes || []).slice(0, 4).map((t) => ({
    label: t.label,
    negative: t.negative_mentions,
    angle: t.stude_angle,
    quote: String((t.sample_quotes || [])[0] || "").slice(0, 160),
  }));

  const dossier = {
    dept: "sales",
    date: todayIsoDate(),
    mode,
    stude_now_offer: {
      trial_days: 17,
      card_required_for_trial: false,
      refund_guarantee_days: 7,
      class_rep_commission: "50% recorrente sobre renovações (Turma R$ 99,00/mês)",
      micro_influencer_barter: "2k–30k seguidores: acesso Anual/Turma em troca de 2 vídeos + Stories",
      plans,
    },
    persona_niches: catalog.personaAccounts,
    competitor_pricing: competitorPricing,
    pain_hooks: topThemes,
    research_source: research.source ? path.relative(REPO_ROOT, research.source) : null,
  };

  const dossierPath = resolveDossierPath(outDir, "sales-dossier.json");
  const bytes = !dryRun || outDir ? writeJsonCompact(dossierPath, dossier) : Buffer.byteLength(JSON.stringify(dossier), "utf8");

  console.log(
    [
      `[sales] mode=${mode} plans=${plans.length} niches=${catalog.personaAccounts.length} comp_pricing=${competitorPricing.length}`,
      `[sales] pain_hooks=${topThemes.length} research=${research.source ? path.basename(research.source) : "none"}`,
      `[sales] dossier=${!dryRun || outDir ? dossierPath : "(dry-run memory)"} bytes=${bytes}`,
      `[sales] target_report=docs/automations/sales/${todayIsoDate()}.md`,
    ].join("\n")
  );
}

async function probeRoute(baseUrl, route) {
  const t0 = Date.now();
  try {
    const res = await fetch(`${baseUrl}${route}`, {
      method: "GET",
      signal: AbortSignal.timeout(10000),
    });
    const ttfbMs = Date.now() - t0;
    const secHeaders = {
      csp: Boolean(res.headers.get("content-security-policy")),
      hsts: Boolean(res.headers.get("strict-transport-security")),
      xcto: res.headers.get("x-content-type-options") || "",
      xfo: res.headers.get("x-frame-options") || "",
    };
    let json = null;
    if (route === "/api/checkout/providers" && res.ok) {
      json = await res.json().catch(() => null);
    }
    return { route, status: res.status, ttfbMs, secHeaders, ...(json ? { providers: json } : {}) };
  } catch (err) {
    return { route, status: 0, ttfbMs: Date.now() - t0, error: String(err?.message || err).slice(0, 80) };
  }
}

function checkPackageDeps() {
  const pkg = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, "package.json"), "utf8"));
  const all = { ...(pkg.dependencies || {}), ...(pkg.devDependencies || {}) };
  const latestPinned = Object.entries(all).filter(([, v]) => String(v).trim() === "latest").map(([k]) => k);
  return { depCount: Object.keys(all).length, latestPinned };
}

async function runSupport({ dryRun, outDir }) {
  const mode = dryRun ? "dry-run" : "live";

  // 1. Live production route & security header probes
  const routes = [];
  let cronStatus = "skipped";
  if (!dryRun) {
    for (const r of PROD_ROUTES) {
      routes.push(await probeRoute(PROD_URL, r));
    }
    const cronProbe = await probeRoute(CRON_URL, "/");
    cronStatus = cronProbe.status ? `HTTP_${cronProbe.status}` : `ERR`;
  }

  // 2. AI evals (direct node -> vitest.mjs to avoid Windows npm.cmd EINVAL)
  const vitestBin = path.join(REPO_ROOT, "node_modules", "vitest", "vitest.mjs");
  let evals = { status: "skipped", passed: 0, ms: 0 };
  const tEval = Date.now();
  try {
    const raw = execFileSync(process.execPath, [vitestBin, "run", "tests/evals"], {
      cwd: REPO_ROOT,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    });
    const clean = raw.replace(/\x1b\[[0-9;]*m/g, "");
    const m = clean.match(/Tests\s+(\d+)\s+passed/i);
    evals = { status: "ok", passed: m ? Number(m[1]) : 0, ms: Date.now() - tEval };
  } catch (err) {
    evals = { status: `fail_${err?.status ?? 1}`, passed: 0, ms: Date.now() - tEval };
  }

  // 3. Typecheck (skipped in dry-run for speed)
  let typecheck = "skipped";
  if (!dryRun) {
    const tscBin = path.join(REPO_ROOT, "node_modules", "typescript", "bin", "tsc");
    if (fs.existsSync(tscBin)) {
      try {
        execFileSync(process.execPath, [tscBin, "--noEmit"], {
          cwd: REPO_ROOT,
          encoding: "utf8",
          stdio: ["ignore", "pipe", "pipe"],
        });
        typecheck = "ok";
      } catch (err) {
        typecheck = `fail_${err?.status ?? 1}`;
      }
    }
  }

  // 4. Static playbooks check
  const pkgCheck = checkPackageDeps();
  const promptsPath = path.join(REPO_ROOT, "src", "config", "prompts.ts");
  const promptsBytes = fs.existsSync(promptsPath) ? fs.statSync(promptsPath).size : 0;

  const dossier = {
    dept: "support",
    date: todayIsoDate(),
    mode,
    prod_url: PROD_URL,
    cron_status: cronStatus,
    routes,
    evals,
    typecheck,
    static_checks: {
      latest_pins: pkgCheck.latestPinned,
      dep_count: pkgCheck.depCount,
      prompts_ts_bytes: promptsBytes,
    },
    supabase_note: "Use supabase_mcp/get_advisors and aggregate execute_sql (zero PII) inside the agent run.",
  };

  const dossierPath = resolveDossierPath(outDir, "support-dossier.json");
  const bytes = !dryRun || outDir ? writeJsonCompact(dossierPath, dossier) : Buffer.byteLength(JSON.stringify(dossier), "utf8");

  const okRoutes = routes.filter((r) => r.status >= 200 && r.status < 400).length;
  const prov = routes.find((r) => r.providers)?.providers;
  console.log(
    [
      `[support] mode=${mode} routes_ok=${dryRun ? "skipped" : `${okRoutes}/${routes.length}`} cron=${cronStatus}`,
      `[support] evals=${evals.status}(${evals.passed}) typecheck=${typecheck} latest_pins=${pkgCheck.latestPinned.length}`,
      `[support] providers=${prov ? JSON.stringify(prov) : "n/a"} prompts_bytes=${promptsBytes}`,
      `[support] dossier=${!dryRun || outDir ? dossierPath : "(dry-run memory)"} bytes=${bytes}`,
      `[support] target_report=docs/automations/support/${todayIsoDate()}.md`,
    ].join("\n")
  );
}

function runFinance({ dryRun, outDir }) {
  const mode = dryRun ? "dry-run" : "live";
  const plans = readPlansFromConfig(REPO_ROOT);
  const research = loadResearchDossier(REPO_ROOT);
  const competitorPricing = (research.data?.pricing || [])
    .filter((p) => (p.price_lines || []).length > 0)
    .slice(0, 6)
    .map((p) => ({
      name: p.name,
      market: p.market,
      lines: p.price_lines.slice(0, 2).map((l) => String(l).slice(0, 90)),
    }));

  const dossier = {
    dept: "finance",
    date: todayIsoDate(),
    mode,
    plans,
    unit_economics_ref: {
      gemini_model: "gemini-3.5-flash-lite",
      gemini_in_usd_per_1m: 0.30,
      gemini_out_usd_per_1m: 2.50,
      gemini_cache_read_usd_per_1m: 0.03,
      mercadopago_pix_note: "Taxa local Pix BRL (sem mensalidade); validar margem líquida sobre R$ 14,90–R$ 149,90",
      stripe_note: "Gateway cartão global (sem mensalidade); conta acct_1UrgAPKWWc0KZ8Vz",
      bloco_1_free_caps: {
        workers_req_per_day: 100000,
        supabase_db_mb: 500,
        supabase_mau: 50000,
      },
      bloco_2_triggers: {
        workers_paid_usd_month: 5,
        supabase_pro_usd_month: 25,
      },
    },
    competitor_pricing: competitorPricing,
    mcp_note: "Use supabase_mcp/execute_sql (aggregate counts only, zero PII) and stripe_stripe read-only MCP inside the agent run.",
  };

  const dossierPath = resolveDossierPath(outDir, "finance-dossier.json");
  const bytes = !dryRun || outDir ? writeJsonCompact(dossierPath, dossier) : Buffer.byteLength(JSON.stringify(dossier), "utf8");

  console.log(
    [
      `[finance] mode=${mode} plans=${plans.length} comp_pricing=${competitorPricing.length}`,
      `[finance] dossier=${!dryRun || outDir ? dossierPath : "(dry-run memory)"} bytes=${bytes}`,
      `[finance] target_report=docs/automations/finance/${todayIsoDate()}.md`,
    ].join("\n")
  );
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.dept === "content") return runContent(opts);
  if (opts.dept === "sales") return runSales(opts);
  if (opts.dept === "support") return runSupport(opts);
  if (opts.dept === "finance") return runFinance(opts);
  console.error("Usage: node automations/weekly-ops.mjs --dept=<content|sales|support|finance> [--dry-run] [--out-dir=<dir>]");
  process.exit(1);
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  main().catch((err) => {
    console.error(`[weekly-ops] error: ${err?.message || err}`);
    process.exit(1);
  });
}
