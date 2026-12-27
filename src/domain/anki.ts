import type { GeneratedQuestion } from "./question";
import { slugify } from "./sanitize";

const LETTERS = ["A", "B", "C", "D", "E"] as const;

function escapeCsvCell(value: string): string {
  const escaped = value.replace(/"/g, '""');
  return `"${escaped}"`;
}

export function toAnkiCsv(questions: readonly GeneratedQuestion[]): string {
  const lines: string[] = [];

  for (const q of questions) {
    const optionsBlock = q.options
      .map((opt, idx) => `${LETTERS[idx]}) ${opt}`)
      .join("\n");
    const front = `${q.stem}\n\n${optionsBlock}`;
    const correctLetter = LETTERS[q.correct_index] ?? "A";
    const correctText = q.options[q.correct_index] ?? "";
    const back = `${correctLetter}) ${correctText}\n\n${q.explanation}\n\nFonte: ${q.source_excerpt}`;
    const tag = slugify(q.title_tag) || "estudo";

    lines.push([escapeCsvCell(front), escapeCsvCell(back), escapeCsvCell(tag)].join(","));
  }

  return `\uFEFF${lines.join("\n")}`;
}
