import { describe, expect, it, vi } from "vitest";
import { buildGenerationPrompt } from "@/config/prompts";
import {
  dedupeQuestionsByStem,
  handleGenerateRequest,
  type GenerateHandlerDeps,
} from "@/services/generate-handler";

const VALID_HASH = "a".repeat(64);
const GEN_ID = "33333333-3333-4333-8333-333333333333";

function makeQuestion(idx: number, stemOverride?: string) {
  return {
    title_tag: `Conceito numero ${idx}`,
    stem: stemOverride ?? `Enunciado unico de teste numero ${idx} para validar ondas.`,
    hint: "Dica curta de teste.",
    options: ["A", "B", "C", "D", "E"],
    correct_index: 1,
    explanation: "Explicacao concisa da alternativa correta.",
    source_excerpt: "trecho de teste",
    has_latex: false,
  };
}

function activeProfile(overrides?: Partial<{
  plan: string;
  trial_ends_at: string;
  plan_ends_at: string | null;
  credits_used: number;
  credits_limit: number;
  credits_period_start: string;
}>) {
  return {
    plan: "trial",
    trial_ends_at: new Date(Date.now() + 10 * 86_400_000).toISOString(),
    plan_ends_at: null,
    credits_used: 0,
    credits_limit: 50,
    credits_period_start: new Date().toISOString(),
    ...overrides,
  };
}

function baseDeps(overrides?: Partial<GenerateHandlerDeps>): GenerateHandlerDeps {
  return {
    hasGemini: false,
    hasSupabase: false,
    verifyTurnstile: vi.fn(async () => ({ ok: true })),
    getUserId: vi.fn(async () => "user-1"),
    getProfile: vi.fn(async () => activeProfile()),
    getCached: vi.fn(async () => null),
    consumeCredit: vi.fn(async () => true),
    verifyGenerationAuth: vi.fn(async () => true),
    refundCredit: vi.fn(async () => true),
    generate: vi.fn(async () => []),
    saveWaveCache: vi.fn(async () => {}),
    ...overrides,
  };
}

describe("handleGenerateRequest", () => {
  it("retorna modo demo quando faltam chaves externas", async () => {
    const res = await handleGenerateRequest(
      {
        generationId: GEN_ID,
        contentHash: VALID_HASH,
        area: "psicologia",
        wave: 1,
        text: "Texto valido de estudo.",
      },
      null,
      baseDeps(),
    );

    expect(res.status).toBe(200);
    expect(res.body.mode).toBe("demo");
  });

  it("retorna 400 para payload, generationId ou hash invalido", async () => {
    expect((await handleGenerateRequest({}, null, baseDeps())).status).toBe(400);
    expect(
      (
        await handleGenerateRequest(
          { generationId: GEN_ID, contentHash: "curto", area: "psicologia", wave: 1, text: "Texto." },
          null,
          baseDeps(),
        )
      ).status,
    ).toBe(400);
  });

  it("cobra apenas 1 credito por envio (onda 1 + onda 2 com mesmo generationId)", async () => {
    const consumeCredit = vi.fn(async () => true);
    const verifyGenerationAuth = vi.fn(async () => true);
    const saveWaveCache = vi.fn(async () => {});
    const generate = vi
      .fn()
      .mockResolvedValueOnce([makeQuestion(1), makeQuestion(2)])
      .mockResolvedValueOnce([makeQuestion(3), makeQuestion(4)]);

    const deps = baseDeps({
      hasGemini: true,
      hasSupabase: true,
      consumeCredit,
      verifyGenerationAuth,
      saveWaveCache,
      generate,
    });

    const w1 = await handleGenerateRequest(
      { generationId: GEN_ID, contentHash: VALID_HASH, area: "psicologia", wave: 1, text: "trecho de teste com mais de vinte e cinco caracteres" },
      null,
      deps,
    );
    const w2 = await handleGenerateRequest(
      { generationId: GEN_ID, contentHash: VALID_HASH, area: "psicologia", wave: 2, text: "trecho de teste com mais de vinte e cinco caracteres" },
      null,
      deps,
    );

    expect(w1.status).toBe(200);
    expect(w2.status).toBe(200);
    expect(consumeCredit).toHaveBeenCalledTimes(1);
    expect(verifyGenerationAuth).toHaveBeenCalledTimes(1);
    expect(verifyGenerationAuth).toHaveBeenCalledWith(GEN_ID, VALID_HASH, "psicologia");
  });

  it("nao retorna cache parcial como hit (nao corta turma para 2 questoes)", async () => {
    const consumeCredit = vi.fn(async () => true);
    const generate = vi.fn(async () => [makeQuestion(1), makeQuestion(2)]);

    const res = await handleGenerateRequest(
      { generationId: GEN_ID, contentHash: VALID_HASH, area: "psicologia", wave: 1, text: "trecho de teste com mais de vinte e cinco caracteres" },
      null,
      baseDeps({
        hasGemini: true,
        hasSupabase: true,
        getCached: vi.fn(async () => ({
          wave1: [makeQuestion(1), makeQuestion(2)],
          wave2: [],
          questions: [],
          isComplete: false,
        })),
        consumeCredit,
        generate,
      }),
    );

    expect(res.status).toBe(200);
    expect(res.body.mode).toBe("live");
    expect(consumeCredit).toHaveBeenCalledTimes(1);
  });

  it("retorna cache hit sem gastar credito somente quando cache esta completo", async () => {
    const consumeCredit = vi.fn(async () => true);
    const all = Array.from({ length: 10 }, (_, i) => makeQuestion(i + 1));

    const res = await handleGenerateRequest(
      { generationId: GEN_ID, contentHash: VALID_HASH, area: "psicologia", wave: 1, text: "trecho de teste com mais de vinte e cinco caracteres" },
      null,
      baseDeps({
        hasGemini: true,
        hasSupabase: true,
        getCached: vi.fn(async () => ({
          wave1: all.slice(0, 2),
          wave2: all.slice(2),
          questions: all,
          isComplete: true,
        })),
        consumeCredit,
      }),
    );

    expect(res.status).toBe(200);
    expect(res.body.mode).toBe("cache");
    expect(consumeCredit).not.toHaveBeenCalled();
  });

  it("estorna o credito quando a onda 1 falha por erro de API/timeout", async () => {
    const refundCredit = vi.fn(async () => true);
    const res = await handleGenerateRequest(
      { generationId: GEN_ID, contentHash: VALID_HASH, area: "psicologia", wave: 1, text: "trecho de teste com mais de vinte e cinco caracteres" },
      null,
      baseDeps({
        hasGemini: true,
        hasSupabase: true,
        generate: vi.fn(async () => {
          throw new Error("timeout");
        }),
        refundCredit,
      }),
    );

    expect(res.status).toBe(502);
    expect(refundCredit).toHaveBeenCalledTimes(1);
    expect(refundCredit).toHaveBeenCalledWith(GEN_ID);
  });

  it("bloqueia audio e excesso de credito no servidor durante Soft Wall", async () => {
    const softWallProfile = activeProfile({
      trial_ends_at: new Date(Date.now() - 2 * 86_400_000).toISOString(),
      credits_used: 1,
      credits_limit: 1,
    });

    const audioRes = await handleGenerateRequest(
      {
        generationId: GEN_ID,
        contentHash: VALID_HASH,
        area: "psicologia",
        wave: 1,
        inline: { mime: "audio/webm", base64: "AAAAAAAAAAAAAAAA" },
      },
      null,
      baseDeps({ hasGemini: true, hasSupabase: true, getProfile: vi.fn(async () => softWallProfile) }),
    );
    expect(audioRes.status).toBe(403);

    const limitRes = await handleGenerateRequest(
      {
        generationId: GEN_ID,
        contentHash: VALID_HASH,
        area: "psicologia",
        wave: 1,
        text: "trecho de teste",
      },
      null,
      baseDeps({ hasGemini: true, hasSupabase: true, getProfile: vi.fn(async () => softWallProfile) }),
    );
    expect(limitRes.status).toBe(402);
  });

  it("rejeita texto muito curto (PDF escaneado) sem gastar credito", async () => {
    const consumeCredit = vi.fn(async () => true);
    const res = await handleGenerateRequest(
      { generationId: GEN_ID, contentHash: VALID_HASH, area: "psicologia", wave: 1, text: "pouco texto" },
      null,
      baseDeps({ hasGemini: true, hasSupabase: true, consumeCredit }),
    );
    expect(res.status).toBe(422);
    expect(consumeCredit).not.toHaveBeenCalled();
  });

  it("envia avoidStems e texto inteiro na onda 2 para notas curtas", async () => {
    const generate = vi.fn(async () => [makeQuestion(3)]);
    const shortNote = "Nota curta sobre acomodação e assimilação em Piaget com conteúdo válido.";
    const q1 = makeQuestion(1, "Enunciado unico da onda 1?");

    await handleGenerateRequest(
      { generationId: GEN_ID, contentHash: VALID_HASH, area: "psicologia", wave: 2, text: shortNote },
      null,
      baseDeps({
        hasGemini: true,
        hasSupabase: true,
        getCached: vi.fn(async () => ({
          wave1: [q1],
          wave2: [],
          questions: [],
          isComplete: false,
        })),
        generate,
      }),
    );

    expect(generate).toHaveBeenCalledWith(
      expect.objectContaining({
        text: shortNote,
        avoidStems: [q1.stem],
      }),
    );
  });

  it("deduplica questoes por stem normalizado", () => {
    const deduped = dedupeQuestionsByStem([
      makeQuestion(1, "Qual o conceito   de Piaget?"),
      makeQuestion(2, "qual o conceito de piaget?"),
      makeQuestion(3, "Outra pergunta diferente."),
    ]);
    expect(deduped).toHaveLength(2);
  });

  it("assume area padrao 'psicologia' quando omitida no payload", async () => {
    const consumeCredit = vi.fn(async () => true);
    const generate = vi.fn(async () => [makeQuestion(1)]);

    const res = await handleGenerateRequest(
      {
        generationId: GEN_ID,
        contentHash: VALID_HASH,
        wave: 1,
        text: "Material sem campo area explicito e com mais de vinte e cinco caracteres.",
      },
      null,
      baseDeps({
        hasGemini: true,
        hasSupabase: true,
        consumeCredit,
        generate,
      }),
    );

    expect(res.status).toBe(200);
    expect(consumeCredit).toHaveBeenCalledWith(GEN_ID, VALID_HASH, "psicologia");
    expect(generate).toHaveBeenCalledWith(expect.objectContaining({ area: "psicologia" }));
  });

  it("aplica regra geral de LaTeX no prompt independente da area", () => {
    for (const area of ["psicologia", "ciencias-sociais", "humanas", "exatas"] as const) {
      const prompt = buildGenerationPrompt({
        area,
        count: 2,
        text: "Considere a formula $E = mc^2$ e calcule o resultado.",
      });
      expect(prompt).toContain("LaTeX");
      expect(prompt).toContain("$...$");
      expect(prompt).toContain("has_latex");
    }
  });

  it("aceita texto longo de PDF (50.000 chars) truncando com seguranca no servidor", async () => {
    const consumeCredit = vi.fn(async () => true);
    let sentText = "";
    const generate = vi.fn(async (input: { text?: string }) => {
      sentText = input.text ?? "";
      return [makeQuestion(1), makeQuestion(2)];
    });
    const longPdfText = "A".repeat(50_000);

    const res = await handleGenerateRequest(
      {
        generationId: GEN_ID,
        contentHash: VALID_HASH,
        area: "psicologia",
        wave: 1,
        text: longPdfText,
      },
      null,
      baseDeps({
        hasGemini: true,
        hasSupabase: true,
        consumeCredit,
        generate,
      }),
    );

    expect(res.status).toBe(200);
    expect(res.body.mode).toBe("live");
    expect(consumeCredit).toHaveBeenCalledTimes(1);
    expect(sentText.length).toBeLessThanOrEqual(40_000);
  });

  it("preserva PDF de 30k chars sem truncar em 20k, pula Turnstile na onda 2 e tolera erro de cache", async () => {
    const verifyTurnstile = vi.fn(async () => ({ ok: true }));
    const refundCredit = vi.fn(async () => true);
    let totalSent = 0;
    const generate = vi.fn(async (input: { text?: string }) => {
      totalSent += (input.text ?? "").length;
      return [makeQuestion(1), makeQuestion(2)];
    });
    const text30k = "palavra ".repeat(3750); // 30_000 chars

    const res1 = await handleGenerateRequest(
      {
        generationId: GEN_ID,
        contentHash: VALID_HASH,
        area: "psicologia",
        wave: 1,
        text: text30k,
      },
      null,
      baseDeps({
        hasGemini: true,
        hasSupabase: true,
        verifyTurnstile,
        refundCredit,
        generate,
        saveWaveCache: vi.fn(async () => {
          throw new Error("cache down");
        }),
      }),
    );

    expect(res1.status).toBe(200);
    expect(refundCredit).not.toHaveBeenCalled();
    expect(verifyTurnstile).toHaveBeenCalledTimes(1);

    const res2 = await handleGenerateRequest(
      {
        generationId: GEN_ID,
        contentHash: VALID_HASH,
        area: "psicologia",
        wave: 2,
        text: text30k,
      },
      null,
      baseDeps({
        hasGemini: true,
        hasSupabase: true,
        verifyTurnstile,
        verifyGenerationAuth: vi.fn(async () => true),
        generate,
      }),
    );

    expect(res2.status).toBe(200);
    expect(verifyTurnstile).toHaveBeenCalledTimes(1);
    expect(totalSent).toBeGreaterThan(25_000);
  });
});
