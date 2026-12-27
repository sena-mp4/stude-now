import { buildPushPayload, type PushSubscription } from "@pushforge/builder";

export interface CronEnv {
  NEXT_PUBLIC_SUPABASE_URL?: string;
  SUPABASE_SERVICE_ROLE_KEY?: string;
  NEXT_PUBLIC_VAPID_PUBLIC_KEY?: string;
  VAPID_PRIVATE_JWK?: string;
  VAPID_SUBJECT?: string;
}

interface ProfileRow {
  id: string;
  last_study_date: string | null;
  trial_ends_at: string;
}

interface SubRow {
  endpoint: string;
  p256dh: string;
  auth: string;
}

function daysBetween(fromIso: string, to: Date): number {
  const diff = to.getTime() - new Date(fromIso).getTime();
  return Math.floor(diff / 86_400_000);
}

function pickReminder(daysSinceLastStudy: number, daysToTrialEnd: number) {
  if (daysToTrialEnd <= -1) {
    return {
      title: "Seus cadernos estão preservados",
      body: "O Soft Wall começou, mas suas leituras e turmas seguem livres. Confira os planos quando quiser.",
    };
  }
  if (daysToTrialEnd <= 2) {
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

export default {
  async scheduled(_controller: unknown, env: CronEnv) {
    if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
      console.log("[cron] Variáveis do Supabase ausentes; pulando keepalive e push.");
      return;
    }

    const headers = {
      apikey: env.SUPABASE_SERVICE_ROLE_KEY,
      Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
    };

    // Keepalive leve para evitar pausa automatica apos 7 dias no Supabase Free
    const keepaliveRes = await fetch(
      `${env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/profiles?select=id,last_study_date,trial_ends_at&limit=50`,
      { headers },
    );

    if (!keepaliveRes.ok) {
      console.error("[cron] Falha no keepalive:", keepaliveRes.status);
      return;
    }

    const profiles = (await keepaliveRes.json()) as ProfileRow[];
    console.log(`[cron] Keepalive OK (${profiles.length} perfis lidos).`);

    if (
      !env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ||
      !env.VAPID_PRIVATE_JWK ||
      !env.VAPID_SUBJECT
    ) {
      console.log("[cron] Chaves VAPID ausentes; pulando envio de push.");
      return;
    }

    const now = new Date();
    const privateJwk = JSON.parse(env.VAPID_PRIVATE_JWK) as JsonWebKey;

    for (const profile of profiles) {
      const daysSinceStudy = profile.last_study_date
        ? daysBetween(`${profile.last_study_date}T00:00:00Z`, now)
        : 1;
      const daysToTrialEnd = Math.ceil(
        (new Date(profile.trial_ends_at).getTime() - now.getTime()) / 86_400_000,
      );
      const msg = pickReminder(daysSinceStudy, daysToTrialEnd);
      if (!msg) continue;

      const subRes = await fetch(
        `${env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/push_subscriptions?user_id=eq.${encodeURIComponent(profile.id)}&select=endpoint,p256dh,auth`,
        { headers },
      );
      if (!subRes.ok) continue;

      const subs = (await subRes.json()) as SubRow[];
      for (const sub of subs) {
        try {
          const subscription: PushSubscription = {
            endpoint: sub.endpoint,
            keys: { p256dh: sub.p256dh, auth: sub.auth },
          };
          const payload = await buildPushPayload(
            {
              data: JSON.stringify({ ...msg, url: "/painel" }),
              options: { ttl: 86400 },
            },
            subscription,
            {
              subject: env.VAPID_SUBJECT,
              publicKey: env.NEXT_PUBLIC_VAPID_PUBLIC_KEY,
              privateKey: privateJwk,
            },
          );
          await fetch(sub.endpoint, payload);
        } catch {
          console.warn("[cron] Falha ao enviar push individual.");
        }
      }
    }
  },
};
