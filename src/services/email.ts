import { z } from "zod";
import { readEnv } from "@/config/env";
import {
  formatLocaleDate,
  getDictionary,
  interpolate,
  LOCALE_META,
  SUPPORTED_LOCALES,
  type Locale,
} from "@/i18n";

const RESEND_ENDPOINT = "https://api.resend.com/emails";
const DEFAULT_FROM_EMAIL = "stude.now <oi@stude.now>";

export interface TransactionalEmailResult {
  ok: boolean;
  skipped?: boolean;
  mode: "live" | "dry-run" | "error";
  id?: string;
  error?: string;
}

export interface EmailSendDeps {
  apiKey?: string;
  fromEmail?: string;
  fetchImpl?: typeof fetch;
}

const HttpUrlSchema = z
  .string()
  .url()
  .refine((u) => /^https?:\/\//i.test(u), "appUrl deve usar protocolo http ou https");

export const PaymentConfirmedPayloadSchema = z.object({
  to: z.string().email(),
  planName: z.string().min(1),
  amountLabel: z.string().min(1),
  planEndsAtIso: z.string().min(1),
  appUrl: HttpUrlSchema,
  locale: z.enum(SUPPORTED_LOCALES).optional(),
});

export const TrialNoticePayloadSchema = z.object({
  to: z.string().email(),
  kind: z.enum(["ending_soon", "soft_wall"]),
  daysLeft: z.number().int().min(0),
  streakCount: z.number().int().min(0),
  appUrl: HttpUrlSchema,
  locale: z.enum(SUPPORTED_LOCALES).optional(),
});

export const StudyReviewPayloadSchema = z.object({
  to: z.string().email(),
  dueCount: z.number().int().min(1),
  examTitle: z.string().optional(),
  appUrl: HttpUrlSchema,
  locale: z.enum(SUPPORTED_LOCALES).optional(),
});

export type PaymentConfirmedPayload = z.infer<typeof PaymentConfirmedPayloadSchema>;
export type TrialNoticePayload = z.infer<typeof TrialNoticePayloadSchema>;
export type StudyReviewPayload = z.infer<typeof StudyReviewPayloadSchema>;

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatDateForLocale(iso: string, locale: Locale): string {
  return formatLocaleDate(
    iso,
    locale,
    locale === "pt-BR" ? "America/Sao_Paulo" : undefined,
  );
}

function stripTrailingSlash(url: string): string {
  return url.replace(/\/+$/, "");
}

function renderHtml(
  title: string,
  paragraphs: string[],
  ctaLabel: string,
  ctaUrl: string,
  locale: Locale = "pt-BR",
): string {
  const dict = getDictionary(locale);
  const htmlLang = LOCALE_META[locale]?.htmlLang ?? "pt-BR";
  const bodyHtml = paragraphs
    .map((p) => `<p style="margin:0 0 14px;color:#1F1E1A;font-size:15px;line-height:1.55;">${p}</p>`)
    .join("");

  return [
    `<!doctype html><html lang="${escapeHtml(htmlLang)}"><body style="margin:0;padding:24px;background:#FBF8F1;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;">`,
    `<div style="max-width:520px;margin:0 auto;background:#FFFFFF;border:1px solid #E6E0D3;border-radius:12px;padding:24px;">`,
    `<div style="font-size:13px;font-weight:700;color:#225DA0;margin-bottom:14px;">stude.now</div>`,
    `<h1 style="margin:0 0 16px;font-size:20px;line-height:1.3;color:#1F1E1A;">${escapeHtml(title)}</h1>`,
    bodyHtml,
    `<p style="margin:20px 0 0;"><a href="${escapeHtml(ctaUrl)}" style="display:inline-block;padding:11px 18px;background:#158A43;color:#FFFFFF;text-decoration:none;border-radius:8px;font-weight:600;font-size:14px;">${escapeHtml(ctaLabel)}</a></p>`,
    `<p style="margin:20px 0 0;font-size:12px;color:#6E6A60;">${escapeHtml(dict.email.footerNotice)}</p>`,
    `</div></body></html>`,
  ].join("");
}

async function dispatchResendEmail(
  message: { to: string; subject: string; text: string; html: string },
  deps?: EmailSendDeps,
): Promise<TransactionalEmailResult> {
  const apiKey = (deps?.apiKey ?? readEnv("RESEND_API_KEY")).trim();
  if (!apiKey) {
    return { ok: false, skipped: true, mode: "dry-run" };
  }

  const fromEmail =
    (deps?.fromEmail ?? readEnv("RESEND_FROM_EMAIL")).trim() || DEFAULT_FROM_EMAIL;
  const fetchImpl = deps?.fetchImpl ?? fetch;

  try {
    const res = await fetchImpl(RESEND_ENDPOINT, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [message.to],
        subject: message.subject,
        text: message.text,
        html: message.html,
      }),
    });

    if (!res.ok) {
      return { ok: false, mode: "error", error: `Resend HTTP ${res.status}` };
    }

    const data = (await res.json().catch(() => ({}))) as { id?: string };
    return { ok: true, mode: "live", id: data.id };
  } catch (err) {
    return {
      ok: false,
      mode: "error",
      error: err instanceof Error ? err.message : "Falha ao conectar ao Resend",
    };
  }
}

export async function sendPaymentConfirmedEmail(
  payload: z.input<typeof PaymentConfirmedPayloadSchema>,
  deps?: EmailSendDeps,
): Promise<TransactionalEmailResult> {
  const parsed = PaymentConfirmedPayloadSchema.safeParse(payload);
  if (!parsed.success) {
    return {
      ok: false,
      mode: "error",
      error: parsed.error.issues.map((i) => i.message).join("; "),
    };
  }

  const { to, planName, amountLabel, planEndsAtIso, appUrl } = parsed.data;
  const locale: Locale = parsed.data.locale ?? "pt-BR";
  const dict = getDictionary(locale);
  const studyUrl = `${stripTrailingSlash(appUrl)}/estudar`;
  const endDateLabel = formatDateForLocale(planEndsAtIso, locale);
  const subject = interpolate(dict.email.paymentSubject, { planName });

  const text = [
    interpolate(dict.email.paymentText1, { amountLabel, planName }),
    interpolate(dict.email.paymentText2, { endDateLabel }),
    interpolate(dict.email.paymentText3, { studyUrl }),
  ].join("\n\n");

  const html = renderHtml(
    dict.email.paymentTitle,
    [
      interpolate(dict.email.paymentHtml1, {
        amountLabel: escapeHtml(amountLabel),
        planName: escapeHtml(planName),
      }),
      interpolate(dict.email.paymentHtml2, {
        endDateLabel: escapeHtml(endDateLabel),
      }),
    ],
    dict.email.paymentCta,
    studyUrl,
    locale,
  );

  return dispatchResendEmail({ to, subject, text, html }, deps);
}

export async function sendTrialNoticeEmail(
  payload: z.input<typeof TrialNoticePayloadSchema>,
  deps?: EmailSendDeps,
): Promise<TransactionalEmailResult> {
  const parsed = TrialNoticePayloadSchema.safeParse(payload);
  if (!parsed.success) {
    return {
      ok: false,
      mode: "error",
      error: parsed.error.issues.map((i) => i.message).join("; "),
    };
  }

  const { to, kind, daysLeft, streakCount, appUrl } = parsed.data;
  const locale: Locale = parsed.data.locale ?? "pt-BR";
  const dict = getDictionary(locale);
  const base = stripTrailingSlash(appUrl);
  const accountUrl = `${base}/conta`;

  if (kind === "ending_soon") {
    const daysText =
      daysLeft <= 1
        ? dict.email.endingSoonLessOneDay
        : interpolate(dict.email.endingSoonDays, { days: daysLeft });
    const dayWord =
      streakCount === 1
        ? dict.common.streakDaySingular
        : dict.common.streakDayPlural;
    const streakLine =
      streakCount > 0
        ? interpolate(dict.email.endingSoonStreak, { count: streakCount, dayWord })
        : dict.email.endingSoonNoStreak;

    const subject = interpolate(dict.email.endingSoonSubject, { daysText });
    const text = [
      interpolate(dict.email.endingSoonText1, { daysText }),
      `${streakLine} ${locale === "pt-BR" ? "Mesmo depois desse prazo, o que você já gerou continua acessível." : ""}`.trim(),
      interpolate(dict.email.endingSoonText3, { accountUrl }),
    ].join("\n\n");

    const html = renderHtml(
      dict.email.endingSoonTitle,
      [
        interpolate(dict.email.endingSoonHtml1, { daysText: escapeHtml(daysText) }),
        interpolate(dict.email.endingSoonHtml2, { streakLine: escapeHtml(streakLine) }),
      ],
      dict.email.endingSoonCta,
      accountUrl,
      locale,
    );

    return dispatchResendEmail({ to, subject, text, html }, deps);
  }

  const subject = dict.email.softWallSubject;
  const text = [
    dict.email.softWallText1,
    dict.email.softWallText2,
    interpolate(dict.email.softWallText3, { accountUrl }),
  ].join("\n\n");

  const html = renderHtml(
    dict.email.softWallTitle,
    [dict.email.softWallHtml1, dict.email.softWallHtml2],
    dict.email.softWallCta,
    accountUrl,
    locale,
  );

  return dispatchResendEmail({ to, subject, text, html }, deps);
}

export async function sendStudyReviewEmail(
  payload: z.input<typeof StudyReviewPayloadSchema>,
  deps?: EmailSendDeps,
): Promise<TransactionalEmailResult> {
  const parsed = StudyReviewPayloadSchema.safeParse(payload);
  if (!parsed.success) {
    return {
      ok: false,
      mode: "error",
      error: parsed.error.issues.map((i) => i.message).join("; "),
    };
  }

  const { to, dueCount, examTitle, appUrl } = parsed.data;
  const locale: Locale = parsed.data.locale ?? "pt-BR";
  const dict = getDictionary(locale);
  const studyUrl = `${stripTrailingSlash(appUrl)}/estudar`;
  const countLabel =
    dueCount === 1
      ? dict.email.reviewSingular
      : interpolate(dict.email.reviewPlural, { count: dueCount });
  const subject = interpolate(dict.email.reviewSubject, { countLabel });
  const examLine = examTitle
    ? interpolate(dict.email.reviewTopicLine, { examTitle })
    : dict.email.reviewFallbackLine;

  const text = [
    interpolate(dict.email.reviewText1, { countLabel }),
    examLine,
    interpolate(dict.email.reviewText3, { studyUrl }),
  ].join("\n\n");

  const html = renderHtml(
    dict.email.reviewTitle,
    [
      interpolate(dict.email.reviewHtml1, { countLabel: escapeHtml(countLabel) }),
      escapeHtml(examLine),
    ],
    dict.email.reviewCta,
    studyUrl,
    locale,
  );

  return dispatchResendEmail({ to, subject, text, html }, deps);
}
