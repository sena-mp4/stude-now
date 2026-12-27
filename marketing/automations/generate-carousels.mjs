#!/usr/bin/env node
/**
 * FitFolio-style 7-slide TikTok/IG Carousel HTML & Caption Generator for stude.now.
 * Enforces Matheus Gobbi rules:
 * - Slide 1: List hook + parenthetical second line, zero emojis
 * - Slides 2-6: Short concrete tips, zero emojis, Slide 4 = real stude.now product slot
 * - Slide 7: Zero hard pitch (soft save/follow CTA)
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const catalogPath = path.join(__dirname, "hooks-catalog.json");

function parseArg(prefix, fallback) {
  const found = process.argv.find((a) => a.startsWith(prefix));
  return found ? found.slice(prefix.length) : fallback;
}

const isDryRun = process.argv.includes("--dry-run");
const onlyId = parseArg("--id=", null);
const outRoot = path.resolve(
  process.cwd(),
  parseArg("--out=", "marketing/output/carousels")
);

function escapeHtml(text) {
  return String(text ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function buildSlideHtml(carousel, slideIndex, slideData) {
  const isCover = slideIndex === 0;
  const totalSlides = 1 + carousel.slides.length;
  const pageNum = slideIndex + 1;

  if (isCover) {
    return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(carousel.id)} - Slide 1</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    width: 1080px; height: 1350px; overflow: hidden;
    background: #13161B; color: #FBF8F1;
    font-family: "Inter", system-ui, sans-serif;
    display: flex; flex-direction: column; justify-content: center;
    padding: 96px 88px;
    background-image: radial-gradient(circle at 50% 35%, #1E2530 0%, #13161B 75%);
  }
  .pill {
    display: inline-block; align-self: flex-start;
    padding: 10px 20px; border-radius: 999px;
    border: 2px solid #3B4252; color: #C7C2B8;
    font-size: 24px; font-weight: 700; margin-bottom: 36px;
  }
  h1 {
    font-size: 76px; font-weight: 900; line-height: 1.04;
    letter-spacing: -0.03em; margin-bottom: 26px;
  }
  .sub {
    font-size: 40px; font-weight: 600; color: #6EE7B7;
  }
  .footer {
    position: absolute; bottom: 72px; left: 88px; right: 88px;
    display: flex; justify-content: space-between; font-size: 24px; color: #918B80;
  }
</style>
</head>
<body>
  <span class="pill">${escapeHtml(carousel.niche)}</span>
  <h1>${escapeHtml(carousel.slide1Hook)}</h1>
  <p class="sub">${escapeHtml(carousel.slide1Sub)}</p>
  <div class="footer"><span>desliza pro lado</span><span>1 / ${totalSlides}</span></div>
</body>
</html>`;
  }

  const isProduct = Boolean(slideData.isProductSlide);
  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(carousel.id)} - Slide ${pageNum}</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    width: 1080px; height: 1350px; overflow: hidden;
    background: #FBF8F1; color: #1F1D1A;
    font-family: "Inter", system-ui, sans-serif;
    display: flex; flex-direction: column; justify-content: center;
    padding: 96px 88px;
    background-image: radial-gradient(rgba(31,29,26,0.06) 1.5px, transparent 1.5px);
    background-size: 24px 24px;
  }
  .num {
    font-family: "JetBrains Mono", monospace;
    font-size: 38px; font-weight: 800; color: #158A43; margin-bottom: 20px;
  }
  h2 {
    font-size: 62px; font-weight: 900; line-height: 1.08;
    letter-spacing: -0.03em; margin-bottom: 28px;
  }
  p.body {
    font-size: 38px; line-height: 1.35; color: #4B463F; font-weight: 500;
  }
  .screen-slot {
    margin-top: 42px; padding: 34px; border-radius: 28px;
    border: 3px solid #1F1D1A; background: #FFFFFF;
    box-shadow: 8px 8px 0 #1F1D1A;
  }
  .screen-tag {
    display: inline-block; padding: 8px 16px; border-radius: 999px;
    background: #E9F9EE; color: #0F6631; font-weight: 800; font-size: 22px;
    margin-bottom: 16px;
  }
  .footer {
    position: absolute; bottom: 72px; left: 88px; right: 88px;
    display: flex; justify-content: space-between; font-size: 24px; color: #787166;
  }
</style>
</head>
<body>
  <div class="num">${escapeHtml(slideData.num)}</div>
  <h2>${escapeHtml(slideData.title)}</h2>
  <p class="body">${escapeHtml(slideData.body)}</p>
  ${
    isProduct
      ? `<div class="screen-slot">
           <span class="screen-tag">screenshot real do app (stude.now)</span>
           <p style="font-size:26px;font-weight:700;color:#1F1D1A;">${escapeHtml(
             slideData.screenshotHint || "Inserir print real da tela do stude.now"
           )}</p>
         </div>`
      : ""
  }
  <div class="footer"><span>${isProduct ? "stude.now" : escapeHtml(carousel.niche)}</span><span>${pageNum} / ${totalSlides}</span></div>
</body>
</html>`;
}

function main() {
  const catalog = JSON.parse(fs.readFileSync(catalogPath, "utf8"));
  const list = onlyId
    ? catalog.carousels.filter((c) => c.id === onlyId)
    : catalog.carousels;

  if (list.length === 0) {
    console.error("Nenhum carrossel encontrado para o filtro informado.");
    process.exit(1);
  }

  console.log(`=== stude.now Carousel Generator (${isDryRun ? "DRY-RUN" : "WRITE"}) ===`);
  console.log(`Decks: ${list.length} | Output: ${outRoot}`);

  for (const carousel of list) {
    const totalSlides = 1 + carousel.slides.length;
    console.log(`- [${carousel.id}] ${totalSlides} slides | "${carousel.slide1Hook}"`);

    if (isDryRun) continue;

    const deckDir = path.join(outRoot, carousel.id);
    fs.mkdirSync(deckDir, { recursive: true });

    fs.writeFileSync(
      path.join(deckDir, "slide-01-hook.html"),
      buildSlideHtml(carousel, 0, null),
      "utf8"
    );

    carousel.slides.forEach((slide, idx) => {
      const fileNum = String(idx + 2).padStart(2, "0");
      fs.writeFileSync(
        path.join(deckDir, `slide-${fileNum}.html`),
        buildSlideHtml(carousel, idx + 1, slide),
        "utf8"
      );
    });

    const captionTxt = [
      carousel.caption,
      "",
      carousel.hashtags.join(" "),
      "",
      "Checklist FitFolio:",
      "- Slide 1 com lista + parênteses, zero emojis",
      "- Substituir placeholder do Slide 4 por screenshot real do stude.now antes de exportar PNG",
      "- Publicar no TikTok primeiro; só levar para o Instagram se bater >= 2x a média de views",
    ].join("\n");

    fs.writeFileSync(path.join(deckDir, "caption.txt"), captionTxt, "utf8");
  }
}

main();
