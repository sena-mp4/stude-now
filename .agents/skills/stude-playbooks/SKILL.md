---
name: stude-playbooks
description: >-
  Project playbooks for stude-now: Vinext/Cloudflare Workers deploy checklist,
  Supabase migrations and PGlite RLS testing, Gemini prompt/question-generation
  eval hill-climbing (`npm run evals`), and weekly R$ 0 content pack /
  HyperFrames + FFmpeg video production (`npm run content:test`).
---

# stude-now Playbooks

Read only the section matching the current task.

## 1. Prompt & AI Eval Hill-Climbing
- Run baseline before editing `src/config/prompts.ts`, `src/domain/question.ts`, or `src/services/gemini.ts`:
  ```bash
  npm run evals
  ```
- Keep `BASE_RULES` locale-neutral when updating `src/config/prompts.ts` (note: `BASE_RULES` currently specifies PT-BR while `buildLocaleInstruction()` specifies the target locale — resolve this cleanly only when explicitly requested).
- After each single change, re-run `npm run evals` and verify:
  - Prompt overhead (`buildGenerationPrompt` without source text) stays `<= 2200` chars across all `(locale, area)` pairs.
  - Typed question contract (`validateGenerated`) keeps 100% of valid items and rejects 100% of malformed/hallucinated items.
  - Validation batch throughput stays `< 150ms` for 100 items.

## 2. Cloudflare Workers + Vinext Deploy Checklist
1. Confirm `package.json` dependencies remain pinned with semver (`^`), never `"latest"`.
2. Run `npm run typecheck`, `npm run evals`, and `npm test`.
3. Run `npm run build` and check `dist/server/wrangler.json` matches `wrangler.jsonc`.
4. Smoke-test locally with `npm run start` before deploying with `npm run deploy`.
5. Keep `next.config.ts` and `vite.config.ts` aligned when changing framework options.

## 3. Supabase Migrations & PGlite RLS Verification
1. Add new SQL migration files under `supabase/migrations/` in sequential order.
2. Verify policies, triggers, and RPCs against PGlite via `tests/unit/rls.test.ts` and `tests/unit/payments-rls.test.ts`.
3. Ensure user-scoped tables isolate rows by `auth.uid()` and cache/internal tables deny authenticated reads.
4. Keep `.env.example` updated if introducing new env vars; never commit `.env.local`.

## 4. Weekly Content Pack & Video Production (R$ 0)
1. **RAM & sequential execution:** Host has `5.9 GB` RAM (~`2.1 GB` free). Run Playwright captures and `hyperframes render` strictly sequentially (never two Chromium/render jobs at once) and always close browsers in `finally {}`.
2. **Live `stude.now` UI captures (zero PII):** On `/conta` at `390×844`, switch locale via `select[data-testid="language-selector"]:visible` (the first `<select>` in DOM is the hidden desktop sidebar). Crop/frame from top (`object-fit: cover; object-position: top center`, `height <= 610px` at `420px` width or `580px` at `390px` width) so Cloudflare Turnstile (`y > 1320px`) stays excluded.
3. **Offline Warm Editorial bundling:** Copy variable `.woff2` fonts from `node_modules/@fontsource-variable/{dm-sans,newsreader,jetbrains-mono}` into `assets/fonts/` and local `gsap.min.js` from `%APPDATA%\npm\node_modules\hyperframes\dist\vendor\npm\gsap@3.15.0\dist\gsap.min.js` (zero CDN fetches). Palette: `#F7F4EE` paper, `#151412` charcoal, `#158A43` emerald sole accent, `2px` left margin rule, 9% hairlines.
4. **HyperFrames 9:16 contract & craft:** Keep all text/UI inside universal safe box `x:[120..770]`, `y:[296..1240]` (avoids TikTok/Reels/Shorts right rail below `y=840px`). Keep Frame 0 visible (`opacity >= 0.85`), enter multi-word secondary quotes at `t=0` (prevents `line_unread`), place a visual beat every `<= 3s` (prevents `dead_stretch`), and avoid duplicate `tl.fromTo()` on the same selector without `immediateRender: false`. Always run `hyperframes check <dir> --json` (`errorCount === 0`, `outside_safe_zone === 0`) before render.
5. **Zero-cost audio & PowerShell FFmpeg QA:** Synthesize royalty-free SFX (`pop`/`whoosh`/`chime`) + rhythmic bed at 48 kHz stereo PCM, normalize two-pass `loudnorm=I=-14:TP=-1.0:LRA=11`, mux `-c:v libx264 -pix_fmt yuv420p -crf 20 -movflags +faststart -c:a aac -b:a 192k`, verify with `ffprobe`, `volumedetect` (`max_volume < 0 dB`), and `contact-sheet.png`. In Windows PowerShell 5.1, use `cmd /c "ffmpeg ... 2>&1"` for `volumedetect` so stderr output does not trip a non-zero exit code.
6. **Startup OS & MCP guardrails:** Keep `R$ 0,00` default spend (ElevenLabs voice `Sena` locked without explicit approval), zero auto-posting, never edit `config.json`, never sum BRL + USD cents together in Supabase `payment_events` aggregates, and skip live Stripe MCP gracefully if only sandbox is connected.
7. **Validation command:** Run `npm run content:test` after producing or updating a weekly content pack.
