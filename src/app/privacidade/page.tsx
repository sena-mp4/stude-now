import type { Metadata } from "next";
import { AppShell } from "@/ui/AppShell";
import { LegalPageView } from "@/ui/LegalPageView";

export const metadata: Metadata = {
  title: "Política de Privacidade — stude.now",
  description:
    "Política de Privacidade do stude.now: conformidade LGPD, Marco Civil da Internet e Política de Uso Limitado do Google OAuth.",
};

export default function PrivacidadePage() {
  return (
    <AppShell>
      <LegalPageView doc="privacy" />
    </AppShell>
  );
}
