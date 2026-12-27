#!/usr/bin/env node
/**
 * 30-day Ziggur + FitFolio Execution Calendar & Draft-Only Outreach Pack for stude.now.
 * - Generates calendar-30d.md, calendar-30d.json, and drafts-dm-and-outreach.md.
 * - Zero automatic sending or social posting.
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
const outRoot = path.resolve(
  process.cwd(),
  parseArg("--out=", "marketing/output/calendar")
);
const accountsCount = Number(parseArg("--accounts=", "4"));

function buildSchedule(catalog, count) {
  const activeAccounts = catalog.personaAccounts.slice(0, Math.max(1, Math.min(count, catalog.personaAccounts.length)));
  const days = [];

  for (let day = 1; day <= 30; day += 1) {
    const phase =
      day <= 5
        ? "Aquecimento + Primeiros Testes"
        : day <= 14
          ? "Validação TikTok-First (1-2 posts/conta)"
          : "Escala + Port para IG Reels + Revisão Stop-Loss";

    const assignments = activeAccounts.map((acc, idx) => {
      const carousel = catalog.carousels[(day + idx) % catalog.carousels.length];
      const motion = catalog.motionVariants[(day + idx) % catalog.motionVariants.length];
      const action =
        day <= 3
          ? "20 min aquecimento organico (curtir/salvar nicho, zero posts)"
          : day % 2 === 0
            ? `Postar carrossel "${carousel.id}" no TikTok`
            : `Postar motion/talking-head "${motion.id}" no TikTok (+ port IG se vencedor)`;
      return {
        accountId: acc.id,
        persona: acc.persona,
        warmupMinutes: 20,
        action,
      };
    });

    days.push({
      day,
      phase,
      stopLossCheck: day % 7 === 0,
      assignments,
    });
  }

  return { activeAccounts, days };
}

function renderCalendarMarkdown(schedule) {
  const lines = [
    "# Calendário Operacional de 30 Dias — `stude.now` (Baseado em FitFolio + Ziggur)",
    "",
    `**Contas ativas nesta fase:** ${schedule.activeAccounts.length} contas de persona (escalável até 16 contas conforme rotina).`,
    "",
    "## Regras Fixas de Higiene Anti-Shadowban (FitFolio)",
    "- 20 minutos/dia de aquecimento manual por conta (seguir, curtir e salvar conteúdo real do nicho).",
    "- **Proibido:** contas da operação interagirem entre si (zero curtida, zero comentário cruzado).",
    "- Responder comentários reais em até 1 hora para empurrar retenção.",
    "- **Gate Stop-Loss (dias 7, 14, 21, 28):** se entrarem cliques no `stude.now` mas ninguém concluir o primeiro lote de 5 questões nem converter no Pix após o trial, pausar escala de tráfego e ajustar ativação/oferta.",
    "",
    "## Cronograma Dia a Dia",
    "",
  ];

  for (const item of schedule.days) {
    lines.push(`### Dia ${String(item.day).padStart(2, "0")} — ${item.phase}${item.stopLossCheck ? " · [CHECK STOP-LOSS]" : ""}`);
    for (const a of item.assignments) {
      lines.push(`- **${a.accountId}** (${a.persona}): ${a.action}`);
    }
    lines.push("");
  }

  return lines.join("\n");
}

function renderDraftsMarkdown(catalog) {
  const lines = [
    "# Rascunhos de DM, Afiliados e Permuta (SOMENTE RASCUNHO — Zero Envio Automático)",
    "",
    "Use estes modelos apenas após revisão humana para responder comentários ou abordar parceiros manualmente.",
    "",
    "## 1. Respostas de Comentário-Chave (FitFolio)",
    "",
  ];

  for (const dm of catalog.dmDrafts) {
    lines.push(`### Palavra-chave: \`${dm.keyword}\` (${dm.triggerPlatform})`);
    lines.push(`- **Resposta pública no comentário:** ${dm.replyPublic}`);
    lines.push(`- **Rascunho de DM:** ${dm.replyDm}`);
    lines.push("");
  }

  lines.push(
    "## 2. Abordagem de Micro-Influenciador por Permuta (Ziggur / App Builders)",
    "- **Oferta:** 1 plano Anual ou Turma liberado em troca de 1 Reel/TikTok + Stories mostrando um PDF real da faculdade virando questões no `stude.now`.",
    `- **Link base:** ${catalog.appUrl}`,
    "",
    "## 3. Representante de Turma (50% Recorrente estilo FitFolio + Plano Turma)",
    "- **Oferta:** 50% recorrente nas renovações dos alunos da sala ou acesso gratuito pro grupo testar na semana de P1.",
    `- **Página de planos:** ${catalog.appUrl}/conta`
  );

  return lines.join("\n");
}

function main() {
  const catalog = JSON.parse(fs.readFileSync(catalogPath, "utf8"));
  const schedule = buildSchedule(catalog, accountsCount);

  console.log(`=== stude.now 30-Day Calendar Builder (${isDryRun ? "DRY-RUN" : "WRITE"}) ===`);
  console.log(`Persona accounts: ${schedule.activeAccounts.length} | Days: ${schedule.days.length} | Output: ${outRoot}`);

  if (isDryRun) return;

  fs.mkdirSync(outRoot, { recursive: true });
  fs.writeFileSync(path.join(outRoot, "calendar-30d.json"), JSON.stringify(schedule, null, 2), "utf8");
  fs.writeFileSync(path.join(outRoot, "calendar-30d.md"), renderCalendarMarkdown(schedule), "utf8");
  fs.writeFileSync(path.join(outRoot, "drafts-dm-and-outreach.md"), renderDraftsMarkdown(catalog), "utf8");
  console.log("Arquivos gerados:", outRoot);
}

main();
