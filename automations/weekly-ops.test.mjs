import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { extractTopPainsFromBrief, readPlansFromConfig, summarizePayments } from "./weekly-ops.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "..");
const scriptPath = path.join(__dirname, "weekly-ops.mjs");

test("readPlansFromConfig parses all 5 Fase B plans from src/config/plans.ts", () => {
  const plans = readPlansFromConfig(repoRoot);
  assert.equal(plans.length, 5);
  assert.equal(plans[0].id, "boost");
  assert.equal(plans[0].priceCents, 1490);
  assert.equal(plans[4].id, "anual");
  assert.equal(plans[4].priceCents, 14990);
  assert.ok(plans.every((p) => p.available));
});

test("extractTopPainsFromBrief parses Section 3 table", () => {
  const sample = [
    "# Monday Brief",
    "## 3. O que Estudantes Pedem (Oportunidades Produto & Conteúdo)",
    "| Tema | Menções | Negativas (≤3★) | Concorrentes | Ângulo `stude.now` |",
    "| :--- | ---: | ---: | :--- | :--- |",
    "| Lentidão no celular | 76 | 71 | Quizlet, Passei Direto | PWA leve |",
    "| Paywall agressivo | 63 | 59 | Knowt, RemNote | 17d livre |",
    "## 4. Saúde da Coleta",
  ].join("\n");

  const pains = extractTopPainsFromBrief(sample, 3);
  assert.equal(pains.length, 2);
  assert.equal(pains[0].theme, "Lentidão no celular");
  assert.equal(pains[0].negative, 71);
  assert.equal(pains[1].mentions, 63);
});

test("summarizePayments aggregates counts and paid totals", () => {
  const res = summarizePayments([
    { provider: "mercadopago", plan_id: "boost", amount_cents: 1490, status: "paid" },
    { provider: "mercadopago", plan_id: "mensal", amount_cents: 3490, status: "paid" },
    { provider: "stripe", plan_id: "boost", amount_cents: 390, status: "pending" },
    { provider: "mercadopago", plan_id: "mensal", amount_cents: 3490, status: "refunded" },
  ]);
  assert.equal(res.totalRows, 4);
  assert.equal(res.byStatus.paid, 2);
  assert.equal(res.byStatus.pending, 1);
  assert.equal(res.byStatus.refunded, 1);
  assert.equal(res.paidTotalCents, 4980);
  assert.equal(res.paidByProvider.mercadopago, 4980);
  assert.equal(res.paidByPlan.boost, 1490);
});

for (const dept of ["content", "sales", "support", "finance"]) {
  test(`weekly-ops --dept ${dept} --dry-run exits 0 with compact output`, () => {
    const out = execFileSync(process.execPath, [scriptPath, "--dept", dept, "--dry-run"], {
      cwd: repoRoot,
      encoding: "utf8",
    });
    const lines = out.trim().split(/\r?\n/).filter(Boolean);
    assert.ok(lines.length >= 2 && lines.length <= 12, `Expected compact output, got ${lines.length} lines`);
    assert.ok(lines[0].startsWith(`[${dept}]`), `Unexpected first line: ${lines[0]}`);
  });
}

test("weekly-ops writes compact JSON dossiers under 8 KB", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "stude-ops-"));
  try {
    for (const dept of ["sales", "finance"]) {
      execFileSync(process.execPath, [scriptPath, "--dept", dept, "--dry-run", `--out-dir=${tmp}`], {
        cwd: repoRoot,
        encoding: "utf8",
      });
      const file = path.join(tmp, `${dept}-dossier.json`);
      assert.ok(fs.existsSync(file));
      const stat = fs.statSync(file);
      assert.ok(stat.size <= 8192, `${dept} dossier too large: ${stat.size} bytes`);
      const parsed = JSON.parse(fs.readFileSync(file, "utf8"));
      assert.equal(parsed.dept, dept);
    }
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
