import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "../..");
const packDir = path.resolve(
  process.env.CONTENT_PACK_DIR || path.join(repoRoot, "marketing", "output", "2026-12-29")
);
const packExists = fs.existsSync(packDir);
const startupDocsDir = path.join(repoRoot, "docs", "automations", "startup-os");
const draftsDir = path.join(startupDocsDir, "drafts");
const playbookPath = path.join(repoRoot, ".agents", "skills", "stude-playbooks", "SKILL.md");

const EMOJI_RE = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
const SECRET_OR_EMAIL_RE =
  /(sk_live_|rk_live_[A-Za-z0-9]|SUPABASE_SERVICE_ROLE_KEY=|[a-zA-Z0-9._%+-]+@(?!resend\.dev|stude\.now)[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/;

const REQUIRED_COCKPIT_SECTIONS = [
  "## 1. Executive Snapshot (Top 5 Numbers)",
  "## 2. Go / No-Go Approval Queue",
  "## 3. Sales & Buying Signals (Ranked)",
  "## 4. Drafts Ready for Review",
  "## 5. Product, Architecture & Health",
  "## 6. Unit Economics & Spend Guard",
  "## 7. Next Action & Kill Switch",
];

function probeJson(filePath) {
  const out = execFileSync(
    "ffprobe",
    [
      "-v",
      "error",
      "-show_entries",
      "stream=codec_type,codec_name,width,height,pix_fmt,r_frame_rate,sample_rate,channels",
      "-show_entries",
      "format=duration,size",
      "-of",
      "json",
      filePath,
    ],
    { encoding: "utf8" }
  );
  return JSON.parse(out);
}

function measureVolume(filePath) {
  const res = spawnSync(
    "ffmpeg",
    ["-hide_banner", "-i", filePath, "-af", "volumedetect", "-f", "null", "-"],
    { encoding: "utf8" }
  );
  const text = `${res.stdout || ""}\n${res.stderr || ""}`;
  const meanMatch = text.match(/mean_volume:\s*(-?\d+(?:\.\d+)?)\s*dB/);
  const maxMatch = text.match(/max_volume:\s*(-?\d+(?:\.\d+)?)\s*dB/);
  assert.ok(meanMatch, `volumedetect mean_volume missing for ${filePath}`);
  assert.ok(maxMatch, `volumedetect max_volume missing for ${filePath}`);
  return { mean: Number(meanMatch[1]), max: Number(maxMatch[1]) };
}

function assertPngDimensions(filePath, expectedW, expectedH) {
  assert.ok(fs.existsSync(filePath), `missing image: ${filePath}`);
  assert.ok(fs.statSync(filePath).size > 0, `empty image: ${filePath}`);
  const info = probeJson(filePath);
  const stream = info.streams.find((s) => s.codec_type === "video");
  assert.ok(stream, `no video/image stream in ${filePath}`);
  assert.equal(stream.width, expectedW, `width mismatch for ${filePath}`);
  assert.equal(stream.height, expectedH, `height mismatch for ${filePath}`);
}

function assertNoPiiOrSecrets(content, label) {
  assert.ok(!SECRET_OR_EMAIL_RE.test(content), `PII or secret match found in ${label}`);
}

test("playbook persists weekly content and video production lessons", () => {
  const md = fs.readFileSync(playbookPath, "utf8");
  assert.ok(md.includes("## 4. Weekly Content Pack & Video Production (R$ 0)"));
  for (const token of [
    "5.9 GB",
    "language-selector",
    "outside_safe_zone",
    "loudnorm=I=-14",
    "R$ 0",
    "npm run content:test",
  ]) {
    assert.ok(md.includes(token), `playbook missing lesson token: ${token}`);
  }
});

test("latest startup-os cockpit and 5 drafts satisfy contract, Fase B numbers, and zero PII", () => {
  const cockpits = fs
    .readdirSync(startupDocsDir)
    .filter((f) => /^\d{4}-\d{2}-\d{2}-cockpit\.md$/.test(f))
    .sort();
  assert.ok(cockpits.length > 0, "no cockpit file found");
  const cockpitPath = path.join(startupDocsDir, cockpits[cockpits.length - 1]);
  const cockpit = fs.readFileSync(cockpitPath, "utf8");
  const lines = cockpit.split(/\r?\n/);

  assert.ok(lines.length <= 180, `cockpit exceeds 180 lines: ${lines.length}`);
  for (const section of REQUIRED_COCKPIT_SECTIONS) {
    assert.ok(cockpit.includes(section), `cockpit missing section: ${section}`);
  }
  const pendingCount = lines.filter((l) => l.includes("| PENDING |")).length;
  assert.ok(pendingCount > 0 && pendingCount <= 7, `unexpected PENDING gates count: ${pendingCount}`);
  for (const marker of ["R$ 14,90", "R$ 149,90", "$3.90", "$39.90", "17d", "7d"]) {
    assert.ok(cockpit.includes(marker), `cockpit missing Fase B marker: ${marker}`);
  }
  assertNoPiiOrSecrets(cockpit, cockpitPath);

  const expectedDrafts = [
    "hyperframes-reel-draft.html",
    "carousel-fitfolio-pt-en.md",
    "ziggur-short-script.md",
    "image-generator-brief.md",
    "sales-outreach-drafts.md",
  ];
  for (const file of expectedDrafts) {
    const full = path.join(draftsDir, file);
    assert.ok(fs.existsSync(full), `missing draft: ${file}`);
    const body = fs.readFileSync(full, "utf8");
    assertNoPiiOrSecrets(body, full);
  }

  const carouselMd = fs.readFileSync(path.join(draftsDir, "carousel-fitfolio-pt-en.md"), "utf8");
  const slide23Matches = [...carouselMd.matchAll(/^- \*\*Slide [23].*$/gm)];
  assert.ok(slide23Matches.length >= 4, "expected Slide 2 and 3 entries for both PT and EN");
  for (const line of carouselMd.split(/\r?\n/)) {
    if (line.includes("Slide 2") || line.includes("Slide 3")) {
      assert.ok(!EMOJI_RE.test(line), `emoji forbidden in Slide 2/3 line: ${line}`);
    }
  }

  const reelDraftHtml = fs.readFileSync(path.join(draftsDir, "hyperframes-reel-draft.html"), "utf8");
  for (const token of ["#F7F4EE", "#151412", "#158A43", "Newsreader"]) {
    assert.ok(reelDraftHtml.includes(token), `draft HTML missing Warm Editorial token: ${token}`);
  }
});

test("helper scripts pass node --check syntax validation", (t) => {
  if (!packExists) return t.skip(`content pack not present at ${packDir}`);
  for (const script of ["capture-app.mjs", "build-audio.mjs", "build-carousels.mjs"]) {
    const full = path.join(packDir, script);
    assert.ok(fs.existsSync(full), `missing helper script: ${full}`);
    execFileSync(process.execPath, ["--check", full], { stdio: "pipe" });
  }
});

test("HyperFrames reel compositions obey offline, safe-zone, and determinism contract", (t) => {
  if (!packExists) return t.skip(`content pack not present at ${packDir}`);
  for (const slug of ["reel-pt", "reel-en"]) {
    const dir = path.join(packDir, slug);
    const html = fs.readFileSync(path.join(dir, "index.html"), "utf8");
    assert.ok(html.includes('window.__timelines["main"] = tl;'), `${slug}: missing timeline registration`);
    assert.ok(html.includes("gsap.fromTo") || html.includes("tl.fromTo"), `${slug}: missing fromTo tweens`);
    assert.ok(html.includes('src="assets/gsap.min.js"'), `${slug}: missing local gsap.min.js`);
    assert.ok(!html.includes("cdn.jsdelivr.net"), `${slug}: external CDN fetch disallowed`);
    assert.ok(html.includes("assets/fonts/"), `${slug}: missing local @font-face woff2`);
    assert.ok(html.includes("top: 296px;"), `${slug}: safe-box top missing`);
    assert.ok(html.includes("left: 120px;"), `${slug}: safe-box left missing`);
    assert.ok(html.includes("width: 650px;"), `${slug}: safe-box width missing`);
    assert.ok(html.includes("height: 944px;"), `${slug}: safe-box height missing`);
    assert.ok(!/Date\.now\(|Math\.random\(|repeat:\s*-1/.test(html), `${slug}: non-deterministic JS found`);

    const srt = fs.readFileSync(path.join(dir, "captions.srt"), "utf8");
    const cues = (srt.match(/-->/g) || []).length;
    assert.ok(cues >= 6, `${slug}: expected >= 6 SRT cues, got ${cues}`);
  }
});

test("rendered MP4 reels pass ffprobe specs, loudnorm headroom, and cover/contact PNG checks", (t) => {
  if (!packExists) return t.skip(`content pack not present at ${packDir}`);
  const reels = [
    ["reel-pt", "stude-now-reel-pt-2026-12-29.mp4"],
    ["reel-en", "stude-now-reel-en-2026-12-29.mp4"],
  ];
  for (const [slug, mp4Name] of reels) {
    const dir = path.join(packDir, slug);
    const mp4 = path.join(dir, mp4Name);
    assert.ok(fs.existsSync(mp4), `missing MP4: ${mp4}`);
    assert.ok(fs.statSync(mp4).size > 100_000, `MP4 suspiciously small: ${mp4}`);

    const info = probeJson(mp4);
    const v = info.streams.find((s) => s.codec_type === "video");
    const a = info.streams.find((s) => s.codec_type === "audio");
    const duration = Number(info.format.duration);

    assert.ok(v, `${slug}: missing video stream`);
    assert.equal(v.codec_name, "h264", `${slug}: codec must be h264`);
    assert.equal(v.width, 1080, `${slug}: width must be 1080`);
    assert.equal(v.height, 1920, `${slug}: height must be 1920`);
    assert.equal(v.pix_fmt, "yuv420p", `${slug}: pix_fmt must be yuv420p`);
    assert.equal(v.r_frame_rate, "30/1", `${slug}: fps must be 30/1`);

    assert.ok(a, `${slug}: missing audio stream`);
    assert.equal(a.codec_name, "aac", `${slug}: audio codec must be aac`);
    assert.ok(duration >= 21.5 && duration <= 22.5, `${slug}: bad duration ${duration}`);

    const vol = measureVolume(mp4);
    assert.ok(vol.max <= -0.5, `${slug}: audio clipping risk max_volume=${vol.max}`);
    assert.ok(vol.mean >= -22 && vol.mean <= -11, `${slug}: audio mean out of range ${vol.mean}`);

    assertPngDimensions(path.join(dir, "cover-9x16.png"), 1080, 1920);
    const sheet = path.join(dir, "contact-sheet.png");
    assert.ok(fs.existsSync(sheet) && fs.statSync(sheet).size > 10_000, `${slug}: missing contact-sheet.png`);
  }
});

test("FitFolio 7-slide carousels render 14 PNGs at 1080x1350 with captions", (t) => {
  if (!packExists) return t.skip(`content pack not present at ${packDir}`);
  for (const dirName of ["carousel-pt", "carousel-en"]) {
    const dir = path.join(packDir, dirName);
    const caption = fs.readFileSync(path.join(dir, "caption.txt"), "utf8").trim();
    assert.ok(caption.length > 20, `${dirName}: empty caption.txt`);
    for (let i = 1; i <= 7; i++) {
      assertPngDimensions(path.join(dir, `slide-0${i}.png`), 1080, 1350);
    }
  }
});

test("4 Warm Editorial images match exact target dimensions", (t) => {
  if (!packExists) return t.skip(`content pack not present at ${packDir}`);
  const expected = [
    ["img-01-cover-4x5.png", 1080, 1350],
    ["img-02-pain-4x5.png", 1080, 1350],
    ["img-03-brio-1x1.png", 1024, 1024],
    ["img-04-stories-9x16.png", 1080, 1920],
  ];
  for (const [name, w, h] of expected) {
    assertPngDimensions(path.join(packDir, "images", name), w, h);
  }
});

test("audio kit, real app screenshots, and delivery README pass invariants", (t) => {
  if (!packExists) return t.skip(`content pack not present at ${packDir}`);
  const masterWav = path.join(packDir, "audio", "reel-bed-master.wav");
  const info = probeJson(masterWav);
  const a = info.streams.find((s) => s.codec_type === "audio");
  const duration = Number(info.format.duration);
  assert.ok(a, "master wav missing audio stream");
  assert.equal(Number(a.sample_rate), 48000);
  assert.equal(Number(a.channels), 2);
  assert.ok(duration >= 21.5 && duration <= 22.5, `unexpected master wav duration ${duration}`);

  for (const sfx of ["pop.wav", "whoosh.wav", "chime.wav"]) {
    const p = path.join(packDir, "audio", sfx);
    assert.ok(fs.existsSync(p) && fs.statSync(p).size > 1000, `missing SFX: ${sfx}`);
  }
  for (const shot of ["app-home-pt.png", "app-home-en.png", "app-conta-pt.png"]) {
    assertPngDimensions(path.join(packDir, "screenshots", shot), 780, 1688);
  }

  const readme = fs.readFileSync(path.join(packDir, "README.md"), "utf8");
  assert.ok(readme.includes("R$ 0,00"), "README missing R$ 0,00 spend marker");
  assertNoPiiOrSecrets(readme, path.join(packDir, "README.md"));
});
