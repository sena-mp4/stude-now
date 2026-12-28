import { NextResponse } from "next/server";
import { getEnvFlags } from "@/config/env";
import type { GeneratedQuestion } from "@/domain/question";
import { generateQuestions } from "@/services/gemini";
import { handleGenerateRequest } from "@/services/generate-handler";
import { getSupabaseAdmin, getSupabaseServer } from "@/services/supabase-server";
import { verifyTurnstile } from "@/services/turnstile";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "JSON inválido." }, { status: 400 });
  }

  const flags = getEnvFlags();
  const rawIp = request.headers.get("cf-connecting-ip") ?? request.headers.get("x-forwarded-for");
  const remoteIp = rawIp ? rawIp.split(",")[0]?.trim() || null : null;
  let cachedUserId: string | null | undefined;
  let cachedSupabase: Awaited<ReturnType<typeof getSupabaseServer>> | undefined;

  async function resolveSupabase() {
    if (cachedSupabase === undefined) {
      cachedSupabase = await getSupabaseServer();
    }
    return cachedSupabase;
  }

  async function resolveUserId(): Promise<string | null> {
    if (cachedUserId !== undefined) return cachedUserId;
    const supabase = await resolveSupabase();
    if (!supabase) {
      cachedUserId = null;
      return null;
    }
    const { data } = await supabase.auth.getUser();
    cachedUserId = data.user?.id ?? null;
    return cachedUserId;
  }

  let result;
  try {
    result = await handleGenerateRequest(body, remoteIp, {
    hasGemini: flags.hasGemini,
    hasSupabase: flags.hasSupabase && flags.hasSupabaseAdmin,
    verifyTurnstile,
    getUserId: resolveUserId,
    async getProfile() {
      const userId = await resolveUserId();
      const supabase = await resolveSupabase();
      if (!userId || !supabase) return null;
      const { data } = await supabase
        .from("profiles")
        .select("plan, trial_ends_at, plan_ends_at, credits_used, credits_limit, credits_period_start")
        .eq("id", userId)
        .maybeSingle();
      return data ?? null;
    },
    async getCached(contentHash, area) {
      const admin = getSupabaseAdmin();
      if (!admin) return null;
      const { data } = await admin
        .from("question_caches")
        .select("wave1_json, wave2_json, questions_json, is_complete")
        .eq("content_hash", contentHash)
        .eq("area_profile", area)
        .maybeSingle();
      if (!data) return null;
      return {
        wave1: (data.wave1_json as GeneratedQuestion[] | undefined) ?? [],
        wave2: (data.wave2_json as GeneratedQuestion[] | undefined) ?? [],
        questions: (data.questions_json as GeneratedQuestion[] | undefined) ?? [],
        isComplete: Boolean(data.is_complete),
      };
    },
    async consumeCredit(generationId, contentHash, area) {
      const userId = await resolveUserId();
      const admin = getSupabaseAdmin();
      if (!userId || !admin) return false;
      const { data, error } = await admin.rpc("consume_credit", {
        p_user_id: userId,
        p_generation_id: generationId,
        p_content_hash: contentHash,
        p_area_profile: area,
      });
      if (error) return false;
      return Boolean(data);
    },
    async verifyGenerationAuth(generationId, contentHash, area) {
      const userId = await resolveUserId();
      const admin = getSupabaseAdmin();
      if (!userId || !admin) return false;
      const { data, error } = await admin.rpc("verify_generation_auth", {
        p_user_id: userId,
        p_generation_id: generationId,
        p_content_hash: contentHash,
        p_area_profile: area,
      });
      if (error) return false;
      return Boolean(data);
    },
    async refundCredit(generationId) {
      const userId = await resolveUserId();
      const admin = getSupabaseAdmin();
      if (!userId || !admin) return false;
      const { data, error } = await admin.rpc("refund_credit", {
        p_user_id: userId,
        p_generation_id: generationId,
      });
      if (error) return false;
      return Boolean(data);
    },
    generate: generateQuestions,
    async saveWaveCache({ contentHash, area, wave, wave1, items, merged, isComplete }) {
      const admin = getSupabaseAdmin();
      if (!admin) return;
      if (wave === 1) {
        const { error: cacheError } = await admin.from("question_caches").upsert(
          {
            content_hash: contentHash,
            area_profile: area,
            wave1_json: items,
            questions_json: [],
            is_complete: false,
          },
          { onConflict: "content_hash,area_profile" },
        );
        if (cacheError) {
          console.warn("[generate] Falha ao gravar cache onda 1:", cacheError.message);
        }
      } else {
        const { error: cacheError } = await admin.from("question_caches").upsert(
          {
            content_hash: contentHash,
            area_profile: area,
            wave1_json: wave1 ?? [],
            wave2_json: items,
            questions_json: merged,
            is_complete: isComplete,
          },
          { onConflict: "content_hash,area_profile" },
        );
        if (cacheError) {
          console.warn("[generate] Falha ao gravar cache onda 2:", cacheError.message);
        }
      }
    },
  });
  } catch (err) {
    console.error("[generate] Falha interna:", err instanceof Error ? err.message : err);
    return NextResponse.json({ error: "Falha interna ao gerar questões." }, { status: 500 });
  }

  return NextResponse.json(result.body, { status: result.status });
}
