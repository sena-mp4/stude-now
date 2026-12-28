import type { Metadata, Viewport } from "next";
import { I18nProvider } from "@/i18n/context";
import { ServiceWorkerRegister } from "@/ui/ServiceWorkerRegister";
import "./globals.css";

export const metadata: Metadata = {
  title: "stude.now — Estude com seu material",
  description:
    "Transforme PDFs, fotos, áudios e anotações em questões curtas e receba sua nota na hora.",
  manifest: "/manifest.webmanifest",
};

export const viewport: Viewport = {
  themeColor: "#FBF8F1",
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
        <I18nProvider>{children}</I18nProvider>
      </body>
    </html>
  );
}
