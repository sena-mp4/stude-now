import { AREAS } from "@/config/areas";
import { AppShell } from "@/ui/AppShell";
import { AreaButton } from "@/ui/AreaButton";

export default function HomePage() {
  return (
    <AppShell>
      <div className="mx-auto grid w-full max-w-5xl gap-8 lg:min-h-[calc(100dvh-6rem)] lg:grid-cols-12 lg:items-center lg:gap-12">
        <section className="space-y-5 lg:col-span-6">
          <h1 className="font-serif text-[34px] leading-[1.12] tracking-tight text-[var(--ink)] sm:text-[42px]">
            Que matéria você vai estudar hoje?
          </h1>

          <p className="max-w-md text-[15px] leading-relaxed text-[var(--ink-soft)]">
            Transforme PDFs, fotos do caderno e anotações em lotes curtos de 5 questões
            com memorização científica FSRS até o dia da prova.
          </p>

          <p className="text-xs text-[var(--ink-muted)]">
            Sem login para testar · 5 questões (~2 min) · Revisão FSRS-7
          </p>
        </section>

        <section
          aria-label="Escolha uma área de estudo"
          className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5 shadow-[var(--shadow-card)] sm:p-6 lg:col-span-6"
        >
          <p className="mb-3 text-xs font-medium text-[var(--ink-muted)]">
            Escolha a área para abrir a 1ª questão
          </p>

          <nav className="space-y-2.5" aria-label="Áreas de estudo">
            {AREAS.map((area) => (
              <AreaButton
                key={area.id}
                area={area}
                href={`/estudar?area=${area.id}`}
              />
            ))}
          </nav>

          <p className="mt-4 text-center text-xs text-[var(--ink-muted)]">
            Toque e responda a 1ª questão em 5 segundos.
          </p>
        </section>
      </div>
    </AppShell>
  );
}
