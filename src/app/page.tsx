import Link from "next/link";
import { AREAS } from "@/config/areas";
import { AreaButton } from "@/ui/AreaButton";
import { ThemeToggle } from "@/ui/ThemeToggle";

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-between px-5 py-6">
      <header className="flex items-center justify-between">
        <span className="font-serif text-lg font-medium tracking-tight text-[var(--ink)]">
          Caderno Cobrador
        </span>
        <div className="flex items-center gap-2">
          <Link
            href="/painel"
            className="flex min-h-[44px] items-center rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3.5 text-xs font-medium text-[var(--ink)] hover:border-[var(--ink-soft)]"
          >
            Painel
          </Link>
          <ThemeToggle />
        </div>
      </header>

      <section className="my-8 space-y-6">
        <div className="space-y-3 text-center">
          <span className="inline-flex items-center rounded-full border border-[var(--line)] bg-[var(--surface)] px-3 py-1 text-xs font-medium text-[var(--ink-muted)]">
            Sem login · ~2 minutos
          </span>
          <h1 className="font-serif text-[32px] leading-[1.15] tracking-tight text-[var(--ink)]">
            Que matéria você vai estudar hoje?
          </h1>
          <p className="text-sm text-[var(--ink-muted)]">
            Memorização científica até a prova, em lotes curtos de 5 questões.
          </p>
        </div>

        <nav className="space-y-3" aria-label="Escolha uma área de estudo">
          {AREAS.map((area) => (
            <AreaButton
              key={area.id}
              area={area}
              href={`/estudar?area=${area.id}`}
            />
          ))}
        </nav>

        <p className="text-center text-xs text-[var(--ink-muted)]">
          Toque e responda a 1ª questão em 5 segundos.
        </p>
      </section>

      <footer className="flex items-center justify-between border-t border-[var(--line)] pt-4 text-xs text-[var(--ink-muted)]">
        <Link href="/conta" className="hover:text-[var(--ink)]">
          Conta, Anki &amp; LGPD
        </Link>
        <span>FSRS · PWA editorial</span>
      </footer>
    </main>
  );
}
