import type { Metadata, Viewport } from "next";
import "@fontsource/ibm-plex-sans/400.css";
import "@fontsource/ibm-plex-sans/500.css";
import "@fontsource/ibm-plex-sans/600.css";
import "@fontsource/ibm-plex-sans/700.css";
import "./globals.css";
import { ToastProvider } from "@/components/ui/feedback";
import { PwaRegister } from "@/components/pwa-register";

export const metadata: Metadata = {
  title: "N'ZAHIA – Mairie de Téhini",
  description: "Gestion municipale : demandes citoyennes, courrier, dossiers et documents officiels.",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "N'ZAHIA", statusBarStyle: "default" },
  icons: { icon: "/icons/icon-192.png", apple: "/icons/icon-192.png" },
};
export const viewport: Viewport = { themeColor: "#0F1F3D", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <body className="min-h-screen antialiased">
        <ToastProvider>{children}</ToastProvider>
        <PwaRegister />
      </body>
    </html>
  );
}
