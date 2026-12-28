import type { Metadata, Viewport } from "next";
import { I18nProvider } from "@/i18n/context";
import { ServiceWorkerRegister } from "@/ui/ServiceWorkerRegister";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_APP_URL || "https://stude-now.estudo-sistema.workers.dev",
  ),
  title: "stude.now — Estude com seu material",
  description:
    "Transforme PDFs, fotos, áudios e anotações em questões curtas e receba sua nota na hora.",
  manifest: "/manifest.webmanifest",
  icons: { icon: "/icon.svg", apple: "/icon.svg" },
  openGraph: {
    type: "website",
    siteName: "stude.now",
    title: "stude.now — Estude com seu material",
    description:
      "Transforme PDFs, fotos, áudios e anotações em questões curtas e revise com FSRS.",
  },
  twitter: {
    card: "summary",
    title: "stude.now — Estude com seu material",
    description:
      "Transforme PDFs, fotos, áudios e anotações em questões curtas e revise com FSRS.",
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F7F4EE" },
    { media: "(prefers-color-scheme: dark)", color: "#151412" },
  ],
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
