#!/usr/bin/env node
/**
 * Parameterized HyperFrames motion-graphics batch generator for stude.now.
 * - Creates self-contained project folders (index.html + variables.json) from template-base.html.
 * - Defaults to dry-run / HTML generation only.
 * - Only invokes `hyperframes render` locally if --run-render is explicitly passed.
 */

import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const catalogPath = path.join(__dirname, "hooks-catalog.json");
const templatesDir = path.resolve(__dirname, "../motion-templates");

function parseArg(prefix, fallback) {
  const found = process.argv.find((a) => a.startsWith(prefix));
  return found ? found.slice(prefix.length) : fallback;
}

const isDryRun = process.argv.includes("--dry-run");
const runRender = process.argv.includes("--run-render");
const onlyId = parseArg("--id=", null);
const outRoot = path.resolve(
  process.cwd(),
  parseArg("--out=", "marketing/output/motion-batch")
);

function injectVariablesDefaults(html, variables) {
  let updated = html;
  const mapAttrMatch = updated.match(/data-composition-variables='([\s\S]*?)'/);
  if (mapAttrMatch) {
    try {
      const schema = JSON.parse(mapAttrMatch[1]);
      for (const item of schema) {
        if (Object.prototype.hasOwnProperty.call(variables, item.id)) {
          item.default = variables[item.id];
        }
      }
      updated = updated.replace(
        mapAttrMatch[0],
        `data-composition-variables='${JSON.stringify(schema)}'`
      );
    } catch {
      // Keep original schema if custom template has no JSON variables block
    }
  }
  return updated;
}

function main() {
  const catalog = JSON.parse(fs.readFileSync(catalogPath, "utf8"));
  const variants = onlyId
    ? catalog.motionVariants.filter((v) => v.id === onlyId)
    : catalog.motionVariants;

  if (variants.length === 0) {
    console.error("Nenhuma variante encontrada em hooks-catalog.json.");
    process.exit(1);
  }

  console.log(`=== stude.now Motion Batch Builder (${isDryRun ? "DRY-RUN" : "WRITE"}) ===`);
  console.log(`Variants: ${variants.length} | Output: ${outRoot}`);

  for (const variant of variants) {
    const srcTemplate = path.join(templatesDir, variant.template);
    if (!fs.existsSync(srcTemplate)) {
      console.error(`Template ausente: ${srcTemplate}`);
      process.exit(1);
    }

    const projectDir = path.join(outRoot, variant.id);
    const outMp4 = path.join(projectDir, `${variant.id}.mp4`);
    const renderCmd = `hyperframes render "${projectDir}" --output "${outMp4}"`;

    console.log(`- [${variant.id}] template=${variant.template} | cmd=${renderCmd}`);

    if (isDryRun) continue;

    fs.mkdirSync(projectDir, { recursive: true });
    const rawHtml = fs.readFileSync(srcTemplate, "utf8");
    const parameterized = injectVariablesDefaults(rawHtml, variant.variables || {});
    fs.writeFileSync(path.join(projectDir, "index.html"), parameterized, "utf8");
    fs.writeFileSync(
      path.join(projectDir, "variables.json"),
      JSON.stringify(variant.variables || {}, null, 2),
      "utf8"
    );

    if (runRender) {
      const res = spawnSync("hyperframes", ["render", projectDir, "--output", outMp4], {
        stdio: "inherit",
        shell: process.platform === "win32",
      });
      if (res.status !== 0) {
        console.error(`Falha ao renderizar ${variant.id} (exit ${res.status}).`);
        process.exit(res.status || 1);
      }
    }
  }

  if (!runRender) {
    console.log(
      "\n[INFO] Pastas HyperFrames preparadas sem render pesado. Para renderizar localmente um projeto, passe --run-render ou rode:\n" +
        `  hyperframes render "${path.join(outRoot, variants[0].id)}" --output "${path.join(outRoot, variants[0].id, `${variants[0].id}.mp4`)}"`
    );
  }
}

main();
