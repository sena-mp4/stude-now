import { buildPushHTTPRequest, type PushSubscription } from "@pushforge/builder";

export interface CronEnv {
  NEXT_PUBLIC_SUPABASE_URL?: string;
  SUPABASE_SERVICE_ROLE_KEY?: string;
  NEXT_PUBLIC_VAPID_PUBLIC_KEY?: string;
  VAPID_PRIVATE_JWK?: string;
  VAPID_SUBJECT?: string;
  RESEND_API_KEY?: string;
  RESEND_FROM_EMAIL?: string;
  NEXT_PUBLIC_APP_URL?: string;
}

interface ProfileRow {
  id: string;
  email: string | null;
  plan: string;
  plan_ends_at: string | null;
  last_study_date: string | null;
  trial_ends_at: string;
  streak_count: number;
  trial_ending_notified_at: string | null;
  soft_wall_notified_at: string | null;
  last_review_email_at: string | null;
}

interface SubRow {
  endpoint: string;
  p256dh: string;
  auth: string;
}

const PAGE_SIZE = 100;
const RESEND_ENDPOINT = "https://api.resend.com/emails";
const DEFAULT_FROM_EMAIL = "stude.now <oi@stude.now>";
const DEFAULT_APP_URL = "https://estudo-sistema.estudo-sistema.workers.dev";
const SEVEN_DAYS_MS = 7 * 86_400_000;

function daysBetween(fromIso: string, to: Date): number {
  const diff = to.getTime() - new Date(fromIso).getTime();
  return Math.floor(diff / 86_400_000);
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function renderEmailHtml(title: string, paragraphs: string[], ctaLabel: string, ctaUrl: string): string {
  const bodyHtml = paragraphs
    .map((p) => `<p style="margin:0 0 14px;color:#1F1E1A;font-size:15px;line-height:1.55;">${p}</p>`)
    .join("");

  return [
    `<!doctype html><html lang="pt-BR"><body style="margin:0;padding:24px;background:#FBF8F1;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;">`,
    `<div style="max-width:520px;margin:0 auto;background:#FFFFFF;border:1px solid #E6E0D3;border-radius:12px;padding:24px;">`,
    `<div style="font-size:13px;font-weight:700;color:#225DA0;margin-bottom:14px;">stude.now</div>`,
    `<h1 style="margin:0 0 16px;font-size:20px;line-height:1.3;color:#1F1E1A;">${escapeHtml(title)}</h1>`,
    bodyHtml,
    `<p style="margin:20px 0 0;"><a href="${escapeHtml(ctaUrl)}" style="display:inline-block;padding:11px 18px;background:#158A43;color:#FFFFFF;text-decoration:none;border-radius:8px;font-weight:600;font-size:14px;">${escapeHtml(ctaLabel)}</a></p>`,
    `<p style="margin:20px 0 0;font-size:12px;color:#6E6A60;">Aviso transacional da sua conta no stude.now.</p>`,
    `</div></body></html>`,
  ].join("");
}

export function pickReminder(
  daysSinceLastStudy: number,
  daysToTrialEnd: number,
  isTrialOrFree = true,
) {
  if (isTrialOrFree && daysToTrialEnd <= -1) {
    return {
      title: "Seus materiais estão preservados no stude.now",
      body: "O período inicial terminou, mas suas leituras e turmas seguem salvas. Confira os planos quando quiser.",
    };
  }
  if (isTrialOrFree && daysToTrialEnd <= 2) {
    return {
      title: "Seu teste gratuito está chegando ao fim",
      body: "Você já acumulou cartões FSRS e dias de sequência. Continue revisando sem perder o histórico.",
    };
  }
  if (daysSinceLastStudy >= 5) {
    return {
      title: "O caderno de papel não avisou",
      body: "As anotações ficaram paradas. Que tal resgatar 5 questões em 2 minutos?",
    };
  }
  if (daysSinceLastStudy >= 3) {
    return {
      title: "Conceitos da P1 começando a cair",
      body: "Uma revisão curta agora segura o conteúdo até a prova.",
    };
  }
  if (daysSinceLastStudy >= 1) {
    return {
      title: "Salve sua sequência em 90s",
      body: "Só 5 questões rápidas para manter o ritmo hoje.",
    };
  }
  return null;
}

function parseExactCount(contentRange: string | null): number {
  if (!contentRange) return 0;
  const match = /\/(\d+)$/.exec(contentRange);
  if (!match) return 0;
  const count = Number(match[1]);
  return Number.isFinite(count) ? count : 0;
}

async function sendResendEmail(
  apiKey: string,
  fromEmail: string,
  to: string,
  subject: string,
  text: string,
  html: string,
): Promise<boolean> {
  try {
    const res = await fetch(RESEND_ENDPOINT, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ from: fromEmail, to: [to], subject, text, html }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

async function patchProfileFlag(
  supabaseUrl: string,
  headers: Record<string, string>,
  profileId: string,
  patch: Record<string, string>,
): Promise<boolean> {
  const res = await fetch(
    `${supabaseUrl}/rest/v1/profiles?id=eq.${encodeURIComponent(profileId)}`,
    {
      method: "PATCH",
      headers: {
        ...headers,
        "Content-Type": "application/json",
        Prefer: "return=minimal",
      },
      body: JSON.stringify(patch),
    },
  );
  if (!res.ok) {
    console.warn("[cron] Falha ao atualizar flag do perfil:", res.status);
  }
  return res.ok;
}

async function fetchDueQuestionsCount(
  supabaseUrl: string,
  headers: Record<string, string>,
  profileId: string,
  nowIso: string,
): Promise<number> {
  const res = await fetch(
    `${supabaseUrl}/rest/v1/questions?user_id=eq.${encodeURIComponent(profileId)}&due_at=lte.${encodeURIComponent(nowIso)}&select=id`,
    {
      method: "HEAD",
      headers: {
        ...headers,
        Prefer: "count=exact",
      },
    },
  );
  if (!res.ok) return 0;
  return parseExactCount(res.headers.get("content-range"));
}

export default {
  async scheduled(_controller: unknown, env: CronEnv) {
    if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
      console.log("[cron] Variáveis do Supabase ausentes; pulando keepalive, e-mail e push.");
      return;
    }

    const supabaseUrl = env.NEXT_PUBLIC_SUPABASE_URL.replace(/\/+$/, "");
    const headers = {
      apikey: env.SUPABASE_SERVICE_ROLE_KEY,
      Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
    };

    const profiles: ProfileRow[] = [];
    for (let offset = 0; ; offset += PAGE_SIZE) {
      const res = await fetch(
        `${supabaseUrl}/rest/v1/profiles?select=id,email,plan,plan_ends_at,last_study_date,trial_ends_at,streak_count,trial_ending_notified_at,soft_wall_notified_at,last_review_email_at&order=id.asc&limit=${PAGE_SIZE}&offset=${offset}`,
        { headers },
      );

      if (!res.ok) {
        console.error("[cron] Falha ao paginar perfis:", res.status);
        if (offset === 0) return;
        break;
      }

      const batch = (await res.json()) as ProfileRow[];
      profiles.push(...batch);
      if (batch.length < PAGE_SIZE) break;
    }

    console.log(`[cron] Keepalive OK (${profiles.length} perfis lidos).`);

    const hasVapid = Boolean(
      env.NEXT_PUBLIC_VAPID_PUBLIC_KEY &&
        env.VAPID_PRIVATE_JWK &&
        env.VAPID_SUBJECT,
    );
    const resendApiKey = env.RESEND_API_KEY?.trim() || "";
    const fromEmail = env.RESEND_FROM_EMAIL?.trim() || DEFAULT_FROM_EMAIL;
    const appUrl = (env.NEXT_PUBLIC_APP_URL?.trim() || DEFAULT_APP_URL).replace(/\/+$/, "");

    if (!hasVapid) {
      console.log("[cron] Chaves VAPID ausentes; pulando envio de push.");
    }
    if (!resendApiKey) {
      console.log("[cron] RESEND_API_KEY ausente; pulando envio de e-mails transacionais.");
    }

    if (!hasVapid && !resendApiKey) return;

    const now = new Date();
    const nowIso = now.toISOString();
    let privateJwk: JsonWebKey | null = null;
    if (hasVapid) {
      try {
        privateJwk = JSON.parse(env.VAPID_PRIVATE_JWK as string) as JsonWebKey;
      } catch {
        console.error("[cron] VAPID_PRIVATE_JWK inválido; pulando push e mantendo e-mails.");
      }
    }

    for (const profile of profiles) {
      const isTrialOrFree = profile.plan === "trial" || profile.plan === "free";
      const daysSinceStudy = profile.last_study_date
        ? daysBetween(`${profile.last_study_date}T00:00:00Z`, now)
        : -1;
      const daysToTrialEnd = Math.ceil(
        (new Date(profile.trial_ends_at).getTime() - now.getTime()) / 86_400_000,
      );

      if (hasVapid && privateJwk && env.VAPID_SUBJECT) {
        const msg = pickReminder(daysSinceStudy, daysToTrialEnd, isTrialOrFree);
        if (msg) {
          const subRes = await fetch(
            `${supabaseUrl}/rest/v1/push_subscriptions?user_id=eq.${encodeURIComponent(profile.id)}&select=endpoint,p256dh,auth`,
            { headers },
          );
          if (subRes.ok) {
            const subs = (await subRes.json()) as SubRow[];
            for (const sub of subs) {
              try {
                const subscription: PushSubscription = {
                  endpoint: sub.endpoint,
                  keys: { p256dh: sub.p256dh, auth: sub.auth },
                };
                const { endpoint, headers: pushHeaders, body } = await buildPushHTTPRequest({
                  privateJWK: privateJwk,
                  subscription,
                  message: {
                    payload: { ...msg, url: "/estudar" },
                    adminContact: env.VAPID_SUBJECT,
                    options: { ttl: 86400 },
                  },
                });
                const pushRes = await fetch(endpoint, { method: "POST", headers: pushHeaders, body });
                if (pushRes.status === 404 || pushRes.status === 410) {
                  await fetch(
                    `${supabaseUrl}/rest/v1/push_subscriptions?endpoint=eq.${encodeURIComponent(sub.endpoint)}`,
                    { method: "DELETE", headers },
                  ).catch(() => {});
                }
              } catch {
                console.warn("[cron] Falha ao enviar push individual.");
              }
            }
          }
        }
      }

      if (resendApiKey && profile.email) {
        if (isTrialOrFree && daysToTrialEnd > 0 && daysToTrialEnd <= 2 && !profile.trial_ending_notified_at) {
          const daysText = daysToTrialEnd <= 1 ? "menos de 1 dia" : `${daysToTrialEnd} dias`;
          const streakLine =
            profile.streak_count > 0
              ? `Você está com ${profile.streak_count} ${profile.streak_count === 1 ? "dia" : "dias"} de sequência.`
              : "Seus materiais e cartões de revisão já estão salvos na sua conta.";
          const accountUrl = `${appUrl}/conta`;

          const sent = await sendResendEmail(
            resendApiKey,
            fromEmail,
            profile.email,
            `Seu período gratuito no stude.now termina em ${daysText}`,
            [
              `Falta ${daysText} para o fim dos 17 dias liberados no stude.now.`,
              `${streakLine} Mesmo depois desse prazo, o que você já gerou continua acessível.`,
              `Ver planos a partir de R$ 14,90: ${accountUrl}`,
            ].join("\n\n"),
            renderEmailHtml(
              "Seu teste está perto do fim",
              [
                `Falta <strong>${escapeHtml(daysText)}</strong> para terminar o período inicial de 17 dias no stude.now.`,
                `${escapeHtml(streakLine)} Quando o teste acaba, seus materiais e revisões continuam salvos.`,
              ],
              "Ver opções de plano",
              accountUrl,
            ),
          );
          if (sent) {
            await patchProfileFlag(supabaseUrl, headers, profile.id, {
              trial_ending_notified_at: nowIso,
            });
          }
        } else if (isTrialOrFree && daysToTrialEnd <= 0 && !profile.soft_wall_notified_at) {
          const accountUrl = `${appUrl}/conta`;
          const sent = await sendResendEmail(
            resendApiKey,
            fromEmail,
            profile.email,
            "Seus materiais continuam salvos no stude.now",
            [
              "Os 17 dias iniciais terminaram, mas seus materiais enviados, questões e revisões continuam disponíveis.",
              "No modo gratuito você pode enviar 1 novo material por semana ou assinar um plano via Pix quando precisar de mais volume.",
              `Acessar planos: ${accountUrl}`,
            ].join("\n\n"),
            renderEmailHtml(
              "Seus materiais seguem salvos",
              [
                "Os 17 dias com tudo liberado terminaram, mas seus materiais, questões e turmas continuam disponíveis na sua conta.",
                "Você segue com 1 novo material por semana no modo gratuito e pode ativar um plano via Pix a qualquer momento.",
              ],
              "Escolher plano",
              accountUrl,
            ),
          );
          if (sent) {
            await patchProfileFlag(supabaseUrl, headers, profile.id, {
              soft_wall_notified_at: nowIso,
            });
          }
        } else if (
          daysSinceStudy >= 3 &&
          (!profile.last_review_email_at ||
            now.getTime() - new Date(profile.last_review_email_at).getTime() >= SEVEN_DAYS_MS)
        ) {
          const dueCount = await fetchDueQuestionsCount(supabaseUrl, headers, profile.id, nowIso);
          if (dueCount >= 1) {
            const studyUrl = `${appUrl}/estudar`;
            const countLabel = dueCount === 1 ? "1 questão pronta" : `${dueCount} questões prontas`;
            const sent = await sendResendEmail(
              resendApiKey,
              fromEmail,
              profile.email,
              `${countLabel} para revisar no stude.now`,
              [
                `Você tem ${countLabel} na fila de revisão espaçada do stude.now.`,
                "Uma bateria curta de 2 minutos ajuda a segurar o conteúdo antes da prova.",
                `Revisar agora: ${studyUrl}`,
              ].join("\n\n"),
              renderEmailHtml(
                "Hora de revisar antes que esfrie",
                [
                  `Você tem <strong>${escapeHtml(countLabel)}</strong> aguardando revisão no seu ritmo FSRS.`,
                  "Uma bateria curta de 2 minutos ajuda a segurar o conteúdo antes da prova.",
                ],
                "Revisar agora",
                studyUrl,
              ),
            );
            if (sent) {
              await patchProfileFlag(supabaseUrl, headers, profile.id, {
                last_review_email_at: nowIso,
              });
            }
          }
        }
      }
    }
  },
};
