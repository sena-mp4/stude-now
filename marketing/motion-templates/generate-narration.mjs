#!/usr/bin/env node
/**
 * Local ElevenLabs narration generator for stude.now motion-graphics drafts.
 * SAFETY GUARDRAILS:
 * - Defaults strictly to --dry-run (zero paid API calls, zero secrets printed).
 * - Only calls ElevenLabs API when BOTH --execute and --confirm-paid flags are provided.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const manifestPath = path.join(__dirname, "elevenlabs-narration-manifest.json");

const args = new Set(process.argv.slice(2));
const hasExecute = args.has("--execute");
const hasConfirmPaid = args.has("--confirm-paid");
const isLive = hasExecute && hasConfirmPaid;

function main() {
  if (!fs.existsSync(manifestPath)) {
    console.error("Manifest not found:", manifestPath);
    process.exit(1);
  }

  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
  const tracks = Array.isArray(manifest.tracks) ? manifest.tracks : [];
  const totalChars = tracks.reduce((sum, t) => sum + String(t.text ?? "").length, 0);

  const apiKey = process.env.ELEVENLABS_API_KEY ?? "";
  const voiceIdArg = process.argv.find((a) => a.startsWith("--voice-id="));
  const voiceId = voiceIdArg ? voiceIdArg.split("=")[1] : manifest.defaultVoiceId;

  console.log("=== stude.now ElevenLabs Narration Runner ===");
  console.log(`Account reference : ${manifest.accountEmail}`);
  console.log(`Mode              : ${isLive ? "LIVE (--execute --confirm-paid)" : "DRY-RUN (safe default)"}`);
  console.log(`API key in env    : ${apiKey.length > 0 ? "PRESENT (masked)" : "MISSING"}`);
  console.log(`Tracks queued     : ${tracks.length}`);
  console.log(`Estimated chars   : ${totalChars}`);
  console.log(`Target loudness   : ${manifest.targetLoudnessLufs} LUFS`);

  for (const track of tracks) {
    const chars = String(track.text ?? "").length;
    console.log(`- [${track.id}] (${chars} chars) -> ${track.outputFile}`);
  }

  if (!isLive) {
    console.log(
      "\n[DRY-RUN] Nenhuma chamada paga foi feita. Para executar após confirmar saldo e Voice ID na ElevenLabs, rode:\n" +
        "  node marketing/motion-templates/generate-narration.mjs --execute --confirm-paid --voice-id=SEU_VOICE_ID"
    );
    return;
  }

  if (!apiKey) {
    console.error("Erro: ELEVENLABS_API_KEY ausente nas variaveis de ambiente.");
    process.exit(1);
  }

  if (!voiceId || voiceId.startsWith("REPLACE_")) {
    console.error("Erro: informe um --voice-id valido da sua conta ElevenLabs.");
    process.exit(1);
  }

  return executeLive(manifest, tracks, apiKey, voiceId);
}

async function executeLive(manifest, tracks, apiKey, voiceId) {
  for (const track of tracks) {
    const outPath = path.join(__dirname, track.outputFile);
    fs.mkdirSync(path.dirname(outPath), { recursive: true });

    const endpoint = `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}`;
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "xi-api-key": apiKey,
        "Content-Type": "application/json",
        Accept: "audio/mpeg",
      },
      body: JSON.stringify({
        text: track.text,
        model_id: manifest.defaultModelId || "eleven_multilingual_v2",
        voice_settings: manifest.voiceSettings,
      }),
    });

    if (!response.ok) {
      const errBody = await response.text().catch(() => "");
      console.error(`Falha na faixa ${track.id}: HTTP ${response.status} ${errBody.slice(0, 200)}`);
      process.exit(1);
    }

    const buffer = Buffer.from(await response.arrayBuffer());
    fs.writeFileSync(outPath, buffer);
    console.log(`Gerado: ${outPath} (${buffer.byteLength} bytes)`);
  }
}

Promise.resolve(main()).catch((err) => {
  console.error("Erro inesperado:", err instanceof Error ? err.message : String(err));
  process.exit(1);
});
