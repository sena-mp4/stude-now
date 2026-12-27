import type { StoredQuestion } from "@/domain/question";
import { newCard, serializeCard, type SerializedCard } from "@/domain/fsrs";
import type { LocalMaterial, RemoteProfileCache } from "./local-store";
import { getSupabaseBrowser } from "./supabase-browser";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function asUuidOrNull(value?: string | null): string | null {
  return value && UUID_RE.test(value) ? value : null;
}

export async function syncQuestionReview(
  question: StoredQuestion,
  card: SerializedCard,
): Promise<void> {
  const supabase = getSupabaseBrowser();
  if (!supabase || question.isDemo) return;

  try {
    const { data } = await supabase.auth.getUser();
    const userId = data.user?.id;
    if (!userId) return;

    await supabase.from("questions").upsert(
      {
        id: question.id,
        user_id: userId,
        class_id: asUuidOrNull(question.classId),
        material_id: asUuidOrNull(question.materialId),
        content_hash: question.contentHash ?? null,
        title_tag: question.title_tag,
        stem: question.stem,
        hint: question.hint,
        options: question.options,
        correct_index: question.correct_index,
        explanation: question.explanation,
        source_excerpt: question.source_excerpt,
        has_latex: question.has_latex,
        fsrs_state: card,
        due_at: card.due,
      },
      { onConflict: "id" },
    );
  } catch {
    // Offline-first: localStorage remains the source of truth
  }
}

export async function syncMaterialAndQuestions(
  material: LocalMaterial,
  questions: StoredQuestion[],
): Promise<void> {
  const supabase = getSupabaseBrowser();
  if (!supabase) return;

  try {
    const { data } = await supabase.auth.getUser();
    const userId = data.user?.id;
    if (!userId) return;

    const materialId = asUuidOrNull(material.id);
    if (!materialId) return;

    await supabase.from("materials").upsert(
      {
        id: materialId,
        user_id: userId,
        class_id: asUuidOrNull(material.classId),
        kind: material.kind,
        label: material.label,
        content_hash: material.contentHash,
        excerpt: material.excerpt ?? null,
        status: material.status,
        created_at: material.createdAt,
      },
      { onConflict: "id" },
    );

    const syncable = questions.filter((q) => !q.isDemo && UUID_RE.test(q.id));
    if (syncable.length === 0) return;

    const defaultCard = serializeCard(newCard());
    await supabase.from("questions").upsert(
      syncable.map((q) => ({
        id: q.id,
        user_id: userId,
        class_id: asUuidOrNull(q.classId ?? material.classId),
        material_id: materialId,
        content_hash: q.contentHash ?? material.contentHash,
        title_tag: q.title_tag,
        stem: q.stem,
        hint: q.hint,
        options: q.options,
        correct_index: q.correct_index,
        explanation: q.explanation,
        source_excerpt: q.source_excerpt,
        has_latex: q.has_latex,
        fsrs_state: defaultCard,
        due_at: defaultCard.due,
      })),
      { onConflict: "id" },
    );
  } catch {
    // Offline-first: localStorage remains the source of truth
  }
}

export interface RemoteStudyData {
  materials: LocalMaterial[];
  questions: StoredQuestion[];
  cards: Record<string, SerializedCard>;
  profile: RemoteProfileCache | null;
}

export async function fetchRemoteStudyData(): Promise<RemoteStudyData | null> {
  const supabase = getSupabaseBrowser();
  if (!supabase) return null;

  try {
    const { data: userData } = await supabase.auth.getUser();
    const userId = userData.user?.id;
    if (!userId) return null;

    const [materialsRes, questionsRes, profileRes] = await Promise.all([
      supabase
        .from("materials")
        .select("id, class_id, kind, label, content_hash, excerpt, status, created_at")
        .order("created_at", { ascending: false }),
      supabase
        .from("questions")
        .select(
          "id, class_id, material_id, content_hash, title_tag, stem, hint, options, correct_index, explanation, source_excerpt, has_latex, fsrs_state, due_at, created_at",
        )
        .order("created_at", { ascending: false }),
      supabase
        .from("profiles")
        .select("plan, trial_ends_at, plan_ends_at, credits_used")
        .eq("id", userId)
        .maybeSingle(),
    ]);

    const questionIdsByMaterial = new Map<string, string[]>();
    const labelByMaterial = new Map<string, string>();

    const rawMaterials = Array.isArray(materialsRes.data) ? materialsRes.data : [];
    for (const row of rawMaterials) {
      if (row && typeof row.id === "string" && typeof row.label === "string") {
        labelByMaterial.set(row.id, row.label);
      }
    }

    const cards: Record<string, SerializedCard> = {};
    const questions: StoredQuestion[] = [];
    const rawQuestions = Array.isArray(questionsRes.data) ? questionsRes.data : [];

    for (const row of rawQuestions) {
      if (!row || typeof row.id !== "string") continue;
      const matId = typeof row.material_id === "string" ? row.material_id : undefined;
      if (matId) {
        const list = questionIdsByMaterial.get(matId) ?? [];
        list.push(row.id);
        questionIdsByMaterial.set(matId, list);
      }

      const opts = Array.isArray(row.options) ? row.options.map(String) : [];
      if (opts.length !== 5) continue;

      questions.push({
        id: row.id,
        area: "psicologia",
        classId: typeof row.class_id === "string" ? row.class_id : undefined,
        materialId: matId,
        contentHash: typeof row.content_hash === "string" ? row.content_hash : undefined,
        sourceLabel: matId ? labelByMaterial.get(matId) : undefined,
        title_tag: String(row.title_tag ?? "Conceito"),
        stem: String(row.stem ?? ""),
        hint: String(row.hint ?? ""),
        options: opts,
        correct_index: Number(row.correct_index ?? 0),
        explanation: String(row.explanation ?? ""),
        source_excerpt: String(row.source_excerpt ?? ""),
        has_latex: Boolean(row.has_latex),
      });

      const fsrs = row.fsrs_state as Partial<SerializedCard> | null;
      if (fsrs && typeof fsrs === "object" && typeof fsrs.due === "string") {
        cards[row.id] = {
          cardId: fsrs.cardId ?? row.id,
          state: (fsrs.state ?? 0) as 0 | 1 | 2 | 3,
          scheduleStatus: fsrs.scheduleStatus ?? "new",
          due: fsrs.due,
          lastReviewAt: fsrs.lastReviewAt ?? null,
          stability: fsrs.stability ?? 0,
          stabilityFast: fsrs.stabilityFast ?? 0,
          difficulty: fsrs.difficulty ?? 0,
          reps: fsrs.reps ?? 0,
          lapses: fsrs.lapses ?? 0,
          scheduledDays: fsrs.scheduledDays ?? 0,
          learningStep: fsrs.learningStep ?? 0,
        };
      }
    }

    const materials: LocalMaterial[] = rawMaterials.map((row) => ({
      id: String(row.id),
      classId: typeof row.class_id === "string" ? row.class_id : undefined,
      kind:
        row.kind === "pdf" || row.kind === "foto" || row.kind === "audio"
          ? row.kind
          : "nota",
      label: String(row.label ?? "Material enviado"),
      contentHash: String(row.content_hash ?? ""),
      excerpt: typeof row.excerpt === "string" ? row.excerpt : undefined,
      questionIds: questionIdsByMaterial.get(String(row.id)) ?? [],
      status:
        row.status === "partial" || row.status === "pending" ? row.status : "ready",
      createdAt: String(row.created_at ?? new Date().toISOString()),
    }));

    const p = profileRes.data;
    const profile: RemoteProfileCache | null = p
      ? {
          plan: String(p.plan ?? "trial"),
          trialEndsAt: String(p.trial_ends_at ?? new Date().toISOString()),
          planEndsAt: p.plan_ends_at ? String(p.plan_ends_at) : null,
          creditsUsed: Number(p.credits_used ?? 0),
        }
      : null;

    return { materials, questions, cards, profile };
  } catch {
    return null;
  }
}
