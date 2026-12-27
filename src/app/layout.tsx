import type { Metadata, Viewport } from "next";
import { ServiceWorkerRegister } from "@/ui/ServiceWorkerRegister";
import "./globals.css";

export const metadata: Metadata = {
  title: "Caderno Cobrador — Revisão científica até a prova",
  description:
    "Memorização científica com FSRS, lotes de 5 questões em 2 minutos e revisão em turma.",
  manifest: "/manifest.webmanifest",
};

export const viewport: Viewport = {
  themeColor: "#FAF8F4",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="pt-BR">
      <body className="min-h-dvh bg-[var(--paper)] text-[var(--ink)]">
        <ServiceWorkerRegister />
        {children}
      </body>
    </html>
  );
}
