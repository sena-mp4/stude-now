import { afterEach, describe, expect, it, vi } from "vitest";
import {
  sendPaymentConfirmedEmail,
  sendStudyReviewEmail,
  sendTrialNoticeEmail,
} from "@/services/email";
import { pickReminder } from "../../workers/cron/src/index";

const ORIGINAL_RESEND_KEY = process.env.RESEND_API_KEY;
const ORIGINAL_RESEND_FROM = process.env.RESEND_FROM_EMAIL;

afterEach(() => {
  if (ORIGINAL_RESEND_KEY === undefined) {
    delete process.env.RESEND_API_KEY;
  } else {
    process.env.RESEND_API_KEY = ORIGINAL_RESEND_KEY;
  }
  if (ORIGINAL_RESEND_FROM === undefined) {
    delete process.env.RESEND_FROM_EMAIL;
  } else {
    process.env.RESEND_FROM_EMAIL = ORIGINAL_RESEND_FROM;
  }
});

describe("Resend transactional emails", () => {
  it("rejeita payloads invalidos via Zod antes mesmo de enviar", async () => {
    const fetchSpy = vi.fn();

    const r1 = await sendPaymentConfirmedEmail(
      {
        to: "invalido",
        planName: "",
        amountLabel: "R$ 24,90",
        planEndsAtIso: "2026-12-31T00:00:00Z",
        appUrl: "https://stude.now",
      },
      { apiKey: "re_test_123", fetchImpl: fetchSpy as unknown as typeof fetch },
    );
    expect(r1.ok).toBe(false);
    expect(r1.mode).toBe("error");
    expect(r1.error).toBeTruthy();

    const r2 = await sendTrialNoticeEmail(
      {
        to: "aluno@faculdade.edu.br",
        kind: "ending_soon",
        daysLeft: -1,
        streakCount: 2,
        appUrl: "not-a-url",
      },
      { apiKey: "re_test_123", fetchImpl: fetchSpy as unknown as typeof fetch },
    );
    expect(r2.ok).toBe(false);
    expect(r2.mode).toBe("error");

    const r3 = await sendStudyReviewEmail(
      {
        to: "aluno@faculdade.edu.br",
        dueCount: 0,
        appUrl: "https://stude.now",
      },
      { apiKey: "re_test_123", fetchImpl: fetchSpy as unknown as typeof fetch },
    );
    expect(r3.ok).toBe(false);
    expect(r3.mode).toBe("error");
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("faz fallback para dry-run quando RESEND_API_KEY esta ausente", async () => {
    delete process.env.RESEND_API_KEY;
    const fetchSpy = vi.fn();

    const pay = await sendPaymentConfirmedEmail(
      {
        to: "aluno@faculdade.edu.br",
        planName: "Mensal",
        amountLabel: "R$ 24,90",
        planEndsAtIso: "2027-01-26T12:00:00Z",
        appUrl: "https://estudo-sistema.estudo-sistema.workers.dev",
      },
      { fetchImpl: fetchSpy as unknown as typeof fetch },
    );
    expect(pay).toEqual({ ok: false, skipped: true, mode: "dry-run" });

    const trial = await sendTrialNoticeEmail(
      {
        to: "aluno@faculdade.edu.br",
        kind: "soft_wall",
        daysLeft: 0,
        streakCount: 4,
        appUrl: "https://estudo-sistema.estudo-sistema.workers.dev",
      },
      { fetchImpl: fetchSpy as unknown as typeof fetch },
    );
    expect(trial).toEqual({ ok: false, skipped: true, mode: "dry-run" });

    const review = await sendStudyReviewEmail(
      {
        to: "aluno@faculdade.edu.br",
        dueCount: 3,
        examTitle: "P1 Neuropsicologia",
        appUrl: "https://estudo-sistema.estudo-sistema.workers.dev",
      },
      { fetchImpl: fetchSpy as unknown as typeof fetch },
    );
    expect(review).toEqual({ ok: false, skipped: true, mode: "dry-run" });
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("formata payload REST do Resend corretamente para os 3 fluxos", async () => {
    const fetchMock = vi.fn<typeof fetch>(async () =>
      new Response(JSON.stringify({ id: "email_123" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );

    const paymentRes = await sendPaymentConfirmedEmail(
      {
        to: "maria@usp.br",
        planName: "Semana de Prova",
        amountLabel: "R$ 14,90",
        planEndsAtIso: "2027-01-10T12:00:00Z",
        appUrl: "https://estudo-sistema.estudo-sistema.workers.dev/",
      },
      {
        apiKey: "re_live_abc",
        fromEmail: "stude.now <oi@stude.now>",
        fetchImpl: fetchMock,
      },
    );
    expect(paymentRes).toEqual({ ok: true, mode: "live", id: "email_123" });

    const trialRes = await sendTrialNoticeEmail(
      {
        to: "maria@usp.br",
        kind: "ending_soon",
        daysLeft: 2,
        streakCount: 5,
        appUrl: "https://estudo-sistema.estudo-sistema.workers.dev",
      },
      {
        apiKey: "re_live_abc",
        fetchImpl: fetchMock,
      },
    );
    expect(trialRes).toEqual({ ok: true, mode: "live", id: "email_123" });

    const reviewRes = await sendStudyReviewEmail(
      {
        to: "maria@usp.br",
        dueCount: 6,
        examTitle: "Fisiologia II",
        appUrl: "https://estudo-sistema.estudo-sistema.workers.dev",
      },
      {
        apiKey: "re_live_abc",
        fetchImpl: fetchMock,
      },
    );
    expect(reviewRes).toEqual({ ok: true, mode: "live", id: "email_123" });

    expect(fetchMock).toHaveBeenCalledTimes(3);

    const calls = fetchMock.mock.calls.map(([url, init]) => ({
      url: String(url),
      headers: (init?.headers ?? {}) as Record<string, string>,
      body: JSON.parse(String(init?.body ?? "{}")) as {
        from: string;
        to: string[];
        subject: string;
        text: string;
        html: string;
      },
    }));

    for (const call of calls) {
      expect(call.url).toBe("https://api.resend.com/emails");
      expect(call.headers.Authorization).toBe("Bearer re_live_abc");
      expect(call.headers["Content-Type"]).toBe("application/json");
      expect(call.body.from).toBe("stude.now <oi@stude.now>");
      expect(call.body.to).toEqual(["maria@usp.br"]);
      expect(call.body.subject).toContain("stude.now");
      expect(call.body.html).toContain("stude.now");
      expect(call.body.html).not.toMatch(/rascunho/i);
      expect(call.body.text).not.toMatch(/rascunho/i);
    }

    expect(calls[0].body.subject).toContain("Semana de Prova");
    expect(calls[0].body.html).toContain("https://estudo-sistema.estudo-sistema.workers.dev/estudar");
    expect(calls[1].body.html).toContain("https://estudo-sistema.estudo-sistema.workers.dev/conta");
    expect(calls[2].body.subject).toContain("6 questões prontas");
    expect(calls[2].body.html).toContain("Fisiologia II");
  });

  it("retorna erro controlado quando API do Resend responde HTTP != 2xx", async () => {
    const fetchMock = vi.fn(async () => new Response("rate limit", { status: 429 }));

    const res = await sendStudyReviewEmail(
      {
        to: "aluno@faculdade.edu.br",
        dueCount: 1,
        appUrl: "https://estudo-sistema.estudo-sistema.workers.dev",
      },
      { apiKey: "re_live_abc", fetchImpl: fetchMock as unknown as typeof fetch },
    );

    expect(res).toEqual({ ok: false, mode: "error", error: "Resend HTTP 429" });
  });

  it("rejeita appUrl com protocolo javascript: em todos os schemas", async () => {
    const fetchSpy = vi.fn();

    const r1 = await sendPaymentConfirmedEmail(
      {
        to: "aluno@faculdade.edu.br",
        planName: "Mensal",
        amountLabel: "R$ 24,90",
        planEndsAtIso: "2027-01-26T12:00:00Z",
        appUrl: "javascript:alert(1)",
      },
      { apiKey: "re_test_123", fetchImpl: fetchSpy as unknown as typeof fetch },
    );
    expect(r1.ok).toBe(false);
    expect(r1.mode).toBe("error");

    const r2 = await sendTrialNoticeEmail(
      {
        to: "aluno@faculdade.edu.br",
        kind: "ending_soon",
        daysLeft: 1,
        streakCount: 2,
        appUrl: "javascript:alert(1)",
      },
      { apiKey: "re_test_123", fetchImpl: fetchSpy as unknown as typeof fetch },
    );
    expect(r2.ok).toBe(false);
    expect(r2.mode).toBe("error");

    const r3 = await sendStudyReviewEmail(
      {
        to: "aluno@faculdade.edu.br",
        dueCount: 2,
        appUrl: "javascript:alert(1)",
      },
      { apiKey: "re_test_123", fetchImpl: fetchSpy as unknown as typeof fetch },
    );
    expect(r3.ok).toBe(false);
    expect(r3.mode).toBe("error");
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("pickReminder nao envia aviso de trial expirado para assinante pago ativo, mas mantem lembrete de inatividade", () => {
    const paidWithExpiredTrial = pickReminder(0, -5, false);
    expect(paidWithExpiredTrial).toBeNull();

    const paidInactive = pickReminder(3, -5, false);
    expect(paidInactive).not.toBeNull();
    expect(paidInactive?.title).toContain("Conceitos da P1");
    expect(paidInactive?.title).not.toMatch(/período inicial|teste gratuito/i);

    const trialExpired = pickReminder(0, -1, true);
    expect(trialExpired?.title).toContain("preservados");
  });
});
