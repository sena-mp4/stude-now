import type { Metadata } from "next";
import { AppShell } from "@/ui/AppShell";
import { LegalPageView } from "@/ui/LegalPageView";

export const metadata: Metadata = {
  title: "Termos de Uso — stude.now",
  description:
    "Termos de Uso do stude.now: uso educacional de IA, planos pré-pagos sem renovação automática e garantia de 7 dias.",
};

export default function TermosPage() {
  return (
    <AppShell>
      <LegalPageView doc="terms" />
    </AppShell>
  );
}
