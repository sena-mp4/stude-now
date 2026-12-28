#!/usr/bin/env node
/**
 * 10-Locale Faceless Video Script, Shotlist & Subtitle Generator for stude.now.
 * - Zero external dependencies (Node stdlib only).
 * - Defaults strictly to --dry-run (validates all 10 locales, prints manifest + HyperFrames commands, writes nothing).
 * - Pass --write to emit JSON, SRT subtitles, and Markdown shotlists into marketing/output/faceless-scripts/ (or --out=<dir>).
 * - Spend guardrail: R$ 0 paid API calls (zero network calls).
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const catalogPath = path.join(__dirname, "hooks-catalog.json");
const templatesDir = path.resolve(__dirname, "../motion-templates");

const REQUIRED_LOCALES = [
  "pt-BR",
  "en",
  "es",
  "fr",
  "de",
  "it",
  "ja",
  "ko",
  "zh-CN",
  "hi",
];

const FORBIDDEN_BRAND_REGEX = /\b(duolingo|lingots|super duolingo|duolingo max|feather bold|din round)\b/i;

function parseArg(prefix, fallback) {
  const found = process.argv.find((arg) => arg.startsWith(prefix));
  return found ? found.slice(prefix.length) : fallback;
}

const isWrite = process.argv.includes("--write");
const isDryRun = !isWrite || process.argv.includes("--dry-run");
const onlyId = parseArg("--id=", null);
const onlyLocale = parseArg("--locale=", "all");
const outRoot = path.resolve(
  process.cwd(),
  parseArg("--out=", "marketing/output/faceless-scripts")
);

function formatSrtTime(seconds) {
  const totalMs = Math.max(0, Math.round(seconds * 1000));
  const ms = totalMs % 1000;
  const totalSec = Math.floor(totalMs / 1000);
  const s = totalSec % 60;
  const totalMin = Math.floor(totalSec / 60);
  const m = totalMin % 60;
  const h = Math.floor(totalMin / 60);
  const pad = (val, size = 2) => String(val).padStart(size, "0");
  return `${pad(h)}:${pad(m)}:${pad(s)},${pad(ms, 3)}`;
}

function buildSrt(captionBeats) {
  return captionBeats
    .map((beat, index) => {
      const start = formatSrtTime(beat.startSec);
      const end = formatSrtTime(beat.endSec);
      return `${index + 1}\n${start} --> ${end}\n${beat.text}\n`;
    })
    .join("\n");
}

function validateScriptLocale(script, locale, data) {
  const errors = [];
  if (!data || typeof data !== "object") {
    return [`[${script.id}/${locale}] missing locale block`];
  }
  for (const field of ["hudLabel", "hook", "narration", "cta"]) {
    const val = String(data[field] ?? "").trim();
    if (!val) {
      errors.push(`[${script.id}/${locale}] empty field "${field}"`);
    }
    if (FORBIDDEN_BRAND_REGEX.test(val)) {
      errors.push(`[${script.id}/${locale}] forbidden third-party brand term in "${field}"`);
    }
  }
  if (!Array.isArray(data.captionBeats) || data.captionBeats.length < 3) {
    errors.push(`[${script.id}/${locale}] expected at least 3 captionBeats`);
  } else {
    for (const [idx, beat] of data.captionBeats.entries()) {
      if (
        typeof beat.startSec !== "number" ||
        typeof beat.endSec !== "number" ||
        beat.startSec >= beat.endSec ||
        beat.endSec > script.durationSec + 0.05
      ) {
        errors.push(`[${script.id}/${locale}] invalid captionBeats[${idx}] timing`);
      }
      if (!String(beat.text ?? "").trim()) {
        errors.push(`[${script.id}/${locale}] empty captionBeats[${idx}].text`);
      }
    }
  }
  if (!Array.isArray(data.shotlist) || data.shotlist.length < 3) {
    errors.push(`[${script.id}/${locale}] expected at least 3 shotlist rows`);
  }
  return errors;
}

function renderMarkdownScript(script, locale, data, appUrl, renderCmd) {
  const lines = [
    `# ${script.id} (${locale})`,
    "",
    `- **Template:** \`marketing/motion-templates/${script.template}\``,
    `- **Aesthetic:** \`${script.aesthetic}\``,
    `- **Duration:** ${script.durationSec}s | **Pacing:** ${script.targetWpm} WPM | **Audio Target:** ${script.targetLufs} LUFS`,
    `- **Product URL:** ${appUrl}`,
    "",
    "## Spoken Script (R$ 0 Local / Dry-Run)",
    `- **HUD:** \`${data.hudLabel}\``,
    `- **Hook (0-3s):** ${data.hook}`,
    `- **Narration:** ${data.narration}`,
    `- **CTA:** ${data.cta}`,
    "",
    "## Shotlist (9:16 Safe Zone)",
    "",
    "| Time | Visual | SFX / Pulse |",
    "|---|---|---|",
    ...data.shotlist.map((row) => `| ${row.time} | ${row.visual} | ${row.sfx} |`),
    "",
    "## Safe-Zone Captions (SRT)",
    "",
    "```srt",
    buildSrt(data.captionBeats).trimEnd(),
    "```",
    "",
    "## Local HyperFrames Render Command",
    "",
    "```bash",
    renderCmd,
    "```",
    "",
  ];
  return lines.join("\n");
}

function injectTemplateVars(html, vars) {
  let updated = html;
  const attrMatch = updated.match(/data-composition-variables='([\s\S]*?)'/);
  if (!attrMatch) return updated;
  try {
    const schema = JSON.parse(attrMatch[1]);
    for (const item of schema) {
      if (vars && Object.prototype.hasOwnProperty.call(vars, item.id)) {
        item.default = vars[item.id];
      }
    }
    updated = updated.replace(
      attrMatch[0],
      `data-composition-variables='${JSON.stringify(schema)}'`
    );
  } catch {
    return html;
  }
  return updated;
}

function main() {
  if (!fs.existsSync(catalogPath)) {
    console.error("Missing hooks-catalog.json:", catalogPath);
    process.exit(1);
  }

  const catalog = JSON.parse(fs.readFileSync(catalogPath, "utf8"));
  const scripts = Array.isArray(catalog.facelessScripts) ? catalog.facelessScripts : [];
  if (scripts.length === 0) {
    console.error("No facelessScripts found in hooks-catalog.json.");
    process.exit(1);
  }

  const selectedScripts = onlyId
    ? scripts.filter((s) => s.id === onlyId)
    : scripts;
  if (selectedScripts.length === 0) {
    console.error(`No faceless script matched --id=${onlyId}`);
    process.exit(1);
  }

  if (onlyLocale !== "all" && !REQUIRED_LOCALES.includes(onlyLocale)) {
    console.error(`Unsupported locale "${onlyLocale}". Expected one of: ${REQUIRED_LOCALES.join(", ")}`);
    process.exit(1);
  }

  const targetLocales = onlyLocale === "all" ? REQUIRED_LOCALES : [onlyLocale];
  const validationErrors = [];

  console.log(`=== stude.now Faceless 10-Locale Script Generator (${isDryRun ? "DRY-RUN" : "WRITE"}) ===`);
  console.log(`Spend check: R$ 0 (local catalog only, zero paid API calls)`);
  console.log(`Scripts: ${selectedScripts.length} | Locales: ${targetLocales.join(", ")} | Out: ${outRoot}`);

  for (const script of selectedScripts) {
    const templateFile = path.join(templatesDir, script.template);
    if (!fs.existsSync(templateFile)) {
      validationErrors.push(`[${script.id}] missing template ${script.template}`);
      continue;
    }

    const templateHtml = fs.readFileSync(templateFile, "utf8");
    const localesObj = script.locales || {};

    for (const loc of REQUIRED_LOCALES) {
      validationErrors.push(...validateScriptLocale(script, loc, localesObj[loc]));
    }

    for (const loc of targetLocales) {
      const data = localesObj[loc];
      if (!data) continue;
      const projectDir = path.join(outRoot, script.id, loc);
      const outMp4 = path.join(projectDir, `${script.id}-${loc}.mp4`);
      const renderCmd = `hyperframes render "${projectDir}" --output "${outMp4}"`;

      console.log(`- [${script.id}][${loc}] ${script.durationSec}s | "${data.hook}"`);

      if (isDryRun) continue;

      fs.mkdirSync(projectDir, { recursive: true });
      fs.writeFileSync(
        path.join(projectDir, "index.html"),
        injectTemplateVars(templateHtml, data.templateVars),
        "utf8"
      );
      fs.writeFileSync(
        path.join(projectDir, "captions.srt"),
        buildSrt(data.captionBeats),
        "utf8"
      );
      fs.writeFileSync(
        path.join(projectDir, "script.md"),
        renderMarkdownScript(script, loc, data, catalog.appUrl, renderCmd),
        "utf8"
      );
      fs.writeFileSync(
        path.join(projectDir, "manifest.json"),
        JSON.stringify(
          {
            id: script.id,
            locale: loc,
            template: script.template,
            aesthetic: script.aesthetic,
            durationSec: script.durationSec,
            targetWpm: script.targetWpm,
            targetLufs: script.targetLufs,
            renderCommand: renderCmd,
            ...data,
          },
          null,
          2
        ),
        "utf8"
      );
    }
  }

  if (validationErrors.length > 0) {
    console.error("\nValidation failed:");
    for (const err of validationErrors) {
      console.error(`  - ${err}`);
    }
    process.exit(1);
  }

  console.log(`\n[OK] Validated ${selectedScripts.length} script(s) across ${REQUIRED_LOCALES.length} locales (0 errors, R$ 0 spend).`);
  if (isDryRun) {
    console.log("Pass --write to materialize HTML, SRT, Markdown shotlists, and JSON manifests locally.");
  }
}

main();
