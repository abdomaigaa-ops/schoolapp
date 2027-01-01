import type { Metadata, Viewport } from "next";
import { getBrand } from "@/lib/brand";
import "./globals.css";
import "./messagerie-fixes.css";
import "./notes-cellules.css";

// Couleur fixe de U-connect : jamais remplacée par la configuration externe.
// La marque consommée couvre seulement les noms, le logo et les textes.
const UCONNECT_THEME_COLOR = "#1b4b82";

export async function generateMetadata(): Promise<Metadata> {
  const brand = await getBrand();
  return {
    title: {
      default: `${brand.appName} — ${brand.schoolName}`,
      template: `%s — ${brand.appName}`,
    },
    description: `Portail académique de ${brand.schoolName} : notes, cours, emploi du temps et documents.`,
    manifest: "/manifest.webmanifest",
  };
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
  themeColor: UCONNECT_THEME_COLOR,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" suppressHydrationWarning>
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}
