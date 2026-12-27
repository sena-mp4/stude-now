import type { StoredQuestion } from "@/domain/question";
import type { SerializedCard } from "@/domain/fsrs";
import { getSupabaseBrowser } from "./supabase-browser";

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
        class_id: question.classId ?? null,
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
