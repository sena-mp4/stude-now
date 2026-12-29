import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import {
  COCKPIT_LINE_LIMIT,
  DOSSIER_BYTE_LIMIT,
  MAX_APPROVAL_GATES,
  buildUnifiedDossier,
  classifyTier,
  compactDossierToLimit,
  isSocialCacheNonLive,
  loadSocial,
  recencyMultiplier,
  renderCockpitMarkdown,
  sanitizeNoPii,
  scoreAndFilterSignals,
} from "./startup-os.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "..");
const scriptPath = path.join(__dirname, "startup-os.mjs");
const sidecarPath = path.join(os.homedir(), ".gemini", "config", "sidecars", "stude-startup-os", "sidecar.json");

const REQUIRED_DOSSIER_KEYS = [
  "schema_version",
  "run_id",
  "generated_at",
  "mode",
  "project",
  "kpis",
  "approval_queue",
  "signals",
  "drafts",
  "health",
  "economics",
  "kill_switch",
  "degraded_sources",
];

const REQUIRED_COCKPIT_SECTIONS = [
  "## 1. Executive Snapshot (Top 5 Numbers)",
  "## 2. Go / No-Go Approval Queue",
  "## 3. Sales & Buying Signals (Ranked)",
  "## 4. Drafts Ready for Review",
  "## 5. Product, Architecture & Health",
  "## 6. Unit Economics & Spend Guard",
  "## 7. Next Action & Kill Switch",
];

const EMOJI_RE = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;

test("sanitizeNoPii strips emails, handles, phones, query strings, and key prefixes", () => {
  const dirty = "Contact john@example.com or @randomuser +55 11 98765-4321 https://x.com/p?token=abc rk_live_1234567890abcdef";
  const clean = sanitizeNoPii(dirty, 300);
  assert.ok(!clean.includes("john@example.com"));
  assert.ok(!clean.includes("@randomuser"));
  assert.ok(!clean.includes("98765-4321"));
  assert.ok(!clean.includes("token=abc"));
  assert.ok(!clean.includes("rk_live_1234567890abcdef"));
  assert.ok(clean.includes("[email]"));
  assert.ok(clean.includes("[handle]"));
  assert.ok(clean.includes("[redacted]"));
});

test("recencyMultiplier and classifyTier follow reference blueprint thresholds", () => {
  assert.equal(recencyMultiplier(0), 1.0);
  assert.equal(recencyMultiplier(2), 1.0);
  assert.equal(recencyMultiplier(3), 0.85);
  assert.equal(recencyMultiplier(7), 0.85);
  assert.equal(recencyMultiplier(15), 0.6);
  assert.equal(recencyMultiplier(45), 0.3);

  assert.equal(classifyTier(100), "HOT");
  assert.equal(classifyTier(75), "HOT");
  assert.equal(classifyTier(74), "WARM");
  assert.equal(classifyTier(45), "WARM");
  assert.equal(classifyTier(44), "COLD");
});

test("loadSocial rejects synthetic dry-run social-dossier.json in live mode", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "stude-social-guard-"));
  try {
    const outDir = path.join(tmp, "research", "output");
    fs.mkdirSync(outDir, { recursive: true });
    const fakeDossier = {
      schema_version: "1.0",
      mode: "dry-run",
      signals: [{ id: "fake-1", score: 80, title: "Fake dry-run signal" }],
      x_profiles: [{ handle: "fake", followers: 1, tweets: 1 }],
      degraded_sources: [{ id: "fake-src", status: "blocked", note: "HTTP 403 simulado" }],
    };
    fs.writeFileSync(path.join(outDir, "social-dossier.json"), JSON.stringify(fakeDossier), "utf8");
    assert.equal(isSocialCacheNonLive(fakeDossier), true);

    const liveLoaded = loadSocial(tmp, { dryRun: false });
    assert.equal(liveLoaded.source, null);
    assert.equal(liveLoaded.data.signals.length, 0);
    assert.equal(liveLoaded.data.x_profiles.length, 0);
    assert.equal(liveLoaded.degraded?.status, "stale");
    assert.ok(liveLoaded.degraded?.note.includes("dry-run"));

    const dryLoaded = loadSocial(tmp, { dryRun: true });
    assert.ok(dryLoaded.source);
    assert.equal(dryLoaded.data.signals.length, 1);
    assert.equal(dryLoaded.degraded, null);

    const liveDossier = { ...fakeDossier, mode: "live" };
    fs.writeFileSync(path.join(outDir, "social-dossier.json"), JSON.stringify(liveDossier), "utf8");
    assert.equal(isSocialCacheNonLive(liveDossier), false);
    const realLoaded = loadSocial(tmp, { dryRun: false });
    assert.ok(realLoaded.source);
    assert.equal(realLoaded.data.signals.length, 1);
    assert.equal(realLoaded.degraded, null);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("scoreAndFilterSignals drops COLD < 45, deduplicates, and sorts by score then intent", () => {
  const social = {
    signals: [
      { id: "cold-1", score: 30, platform: "hn", type: "competitor_pain", age_d: 1, title: "Too weak" },
      { id: "warm-pain", score: 71, platform: "hn", type: "competitor_pain", age_d: 2, title: "Pain 71" },
      { id: "warm-buy", score: 71, platform: "appstore", type: "buying_signal", age_d: 5, title: "Buy 71" },
      { id: "warm-buy", score: 99, platform: "appstore", type: "buying_signal", age_d: 1, title: "Duplicate ignored" },
      { id: "hot-1", score: 88, platform: "x", type: "buying_signal", age_d: 1, title: "Hot 88" },
    ],
  };
  const ranked = scoreAndFilterSignals(social, { top_themes: [] }, 10);
  assert.equal(ranked.length, 3);
  assert.equal(ranked[0].id, "hot-1");
  assert.equal(ranked[0].tier, "HOT");
  assert.equal(ranked[1].id, "warm-buy");
  assert.equal(ranked[2].id, "warm-pain");
});

test("compactDossierToLimit keeps oversized payloads strictly <= 14 KB", () => {
  const huge = {
    schema_version: "1.0",
    signals: Array.from({ length: 40 }, (_, i) => ({
      id: `s-${i}`,
      score: 90 - i,
      tier: "WARM",
      snippet: "x".repeat(450),
      angle: "y".repeat(350),
    })),
    economics: {
      competitor_benchmarks: Array.from({ length: 12 }, (_, i) => ({ name: `c${i}`, line: "z".repeat(200) })),
    },
    degraded_sources: Array.from({ length: 20 }, (_, i) => ({ id: `d-${i}`, status: "blocked", note: "n".repeat(200) })),
  };
  const compacted = compactDossierToLimit(huge, DOSSIER_BYTE_LIMIT);
  const bytes = Buffer.byteLength(JSON.stringify(compacted), "utf8");
  assert.ok(bytes <= DOSSIER_BYTE_LIMIT, `Expected <= ${DOSSIER_BYTE_LIMIT} bytes, got ${bytes}`);
});

test("buildUnifiedDossier and renderCockpitMarkdown match exact contract", () => {
  const dossier = buildUnifiedDossier({
    mode: "dry-run",
    date: "2026-12-29",
    plans: [{ id: "boost", priceLabel: "R$ 14,90", usdPriceLabel: "$3.90", durationDays: 14 }],
    research: { data: { pricing: [], top_themes: [] }, degraded: null },
    social: { data: { x_profiles: [], degraded_sources: [] }, degraded: null },
    content: { persona_accounts: 8, catalog_carousels: 8, generated_carousels: 0, generated_faceless: 0 },
    health: { checks: [], routesOk: 0, routesTotal: 6, providers: null, evals: { status: "skipped", passed: 0, ms: 0 }, typecheck: "skipped" },
    signals: [{ id: "s1", score: 71, tier: "WARM", source: "appstore", age_d: 3, trigger: "Paywall", snippet: "Locked out", angle: "17d free", draft_ref: "drafts/carousel-fitfolio-pt-en.md" }],
  });

  for (const key of REQUIRED_DOSSIER_KEYS) {
    assert.ok(key in dossier, `Missing dossier key: ${key}`);
  }
  assert.ok(dossier.approval_queue.length <= MAX_APPROVAL_GATES);
  assert.ok(dossier.approval_queue.every((g) => g.gate === "PENDING"));

  const md = renderCockpitMarkdown(dossier, "2026-12-29");
  const lines = md.split(/\r?\n/);
  assert.ok(lines.length <= COCKPIT_LINE_LIMIT, `Cockpit too long: ${lines.length} lines`);
  for (const section of REQUIRED_COCKPIT_SECTIONS) {
    assert.ok(md.includes(section), `Missing cockpit section: ${section}`);
  }
  assert.ok(md.includes("R$ 0.00"));
});

test("CLI --dry-run exits 0 with compact stdout and writes full isolated draft suite", () => {
  const memOut = execFileSync(process.execPath, [scriptPath, "--dry-run"], {
    cwd: repoRoot,
    encoding: "utf8",
  });
  const memLines = memOut.trim().split(/\r?\n/).filter(Boolean);
  assert.ok(memLines.length >= 3 && memLines.length <= 10, `Unexpected line count: ${memLines.length}`);
  assert.ok(memLines[0].startsWith("[startup-os] mode=dry-run"));

  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "stude-startup-os-"));
  try {
    const outDir = path.join(tmp, "out");
    const docsDir = path.join(tmp, "docs");
    execFileSync(
      process.execPath,
      [scriptPath, "--dry-run", `--out-dir=${outDir}`, `--docs-dir=${docsDir}`, "--date=2026-12-29"],
      { cwd: repoRoot, encoding: "utf8" }
    );

    const dossierPath = path.join(outDir, "startup-os-dossier.json");
    const cockpitPath = path.join(docsDir, "2026-12-29-cockpit.md");
    const draftsDir = path.join(docsDir, "drafts");
    assert.ok(fs.existsSync(dossierPath));
    assert.ok(fs.existsSync(cockpitPath));
    assert.ok(fs.statSync(dossierPath).size <= DOSSIER_BYTE_LIMIT);

    const expectedDrafts = [
      "hyperframes-reel-draft.html",
      "carousel-fitfolio-pt-en.md",
      "ziggur-short-script.md",
      "image-generator-brief.md",
      "sales-outreach-drafts.md",
    ];
    for (const file of expectedDrafts) {
      const full = path.join(draftsDir, file);
      assert.ok(fs.existsSync(full), `Missing draft: ${file}`);
      const content = fs.readFileSync(full, "utf8");
      assert.ok(!content.includes("solve_cloudflare=True"), `Forbidden flag in ${file}`);
      assert.ok(!/\b(?:sk|rk)_live_[A-Za-z0-9]{10,}\b/.test(content), `Possible secret in ${file}`);
    }

    // HyperFrames static contract checks
    const hf = fs.readFileSync(path.join(draftsDir, "hyperframes-reel-draft.html"), "utf8");
    assert.ok(hf.includes('class="clip"'));
    assert.ok(hf.includes("data-start="));
    assert.ok(hf.includes("data-duration="));
    assert.ok(hf.includes("gsap.fromTo("));
    assert.ok(!hf.includes("repeat: -1"));
    assert.ok(!hf.includes("Math.random("));
    assert.ok(!/\.clip\s*\{[^}]*transform:/i.test(hf));

    // FitFolio carousel: zero emojis in Slides 2 & 3
    const carousel = fs.readFileSync(path.join(draftsDir, "carousel-fitfolio-pt-en.md"), "utf8");
    const slide23Matches = carousel.match(/\*\*Slide [23][^]*?(?=\*\*Slide 4)/g) || [];
    assert.equal(slide23Matches.length, 2, "Expected PT-BR and EN Slide 2-3 blocks");
    for (const block of slide23Matches) {
      assert.ok(!EMOJI_RE.test(block), `Emoji found in Slides 2-3: ${block}`);
    }

    // Sales & Ziggur key checks
    const ziggur = fs.readFileSync(path.join(draftsDir, "ziggur-short-script.md"), "utf8");
    assert.ok(ziggur.includes("-14 LUFS"));
    assert.ok(ziggur.includes("PROVA") && ziggur.includes("EXAM"));

    const sales = fs.readFileSync(path.join(draftsDir, "sales-outreach-drafts.md"), "utf8");
    assert.ok(sales.includes("50%") && sales.includes("R$ 99,00/mês"));
    assert.ok(sales.includes("ENVIO 100% MANUAL"));
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("unified sidecar.json and package.json scripts match security and scheduling contract", () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(repoRoot, "package.json"), "utf8"));
  assert.equal(pkg.scripts["startup:run"], "node automations/startup-os.mjs");
  assert.equal(pkg.scripts["startup:dry"], "node automations/startup-os.mjs --dry-run");
  assert.equal(pkg.scripts["startup:test"], "node --test automations/startup-os.test.mjs");
  assert.ok(pkg.scripts["ops:test"] && pkg.scripts["research:test"]);

  assert.ok(fs.existsSync(sidecarPath), `Missing sidecar: ${sidecarPath}`);
  const sc = JSON.parse(fs.readFileSync(sidecarPath, "utf8"));
  assert.equal(sc.builtin, "schedule");
  assert.equal(sc.restart_policy, "always");
  assert.equal(sc.args[0], "CRON_TZ=America/Sao_Paulo 0 8 * * 1");
  assert.equal(sc.args[1], "agentapi");
  assert.equal(sc.args[2], "new-conversation");
  assert.ok(sc.args.includes("--model=pro"));
  assert.ok(sc.args.includes("--"));

  const grants = sc.agent_permissions?.access_grants || [];
  assert.ok(grants.length >= 8);
  for (const g of grants) {
    assert.ok(!/\(\*\)/.test(g), `Wildcard grant forbidden: ${g}`);
    if (g.startsWith("read_file(") && g.endsWith(")")) {
      const target = g.slice("read_file(".length, -1);
      assert.ok(fs.existsSync(target), `Granted read_file path missing: ${target}`);
    }
  }
});
