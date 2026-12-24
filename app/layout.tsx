import "@fontsource-variable/schibsted-grotesk";
import "./globals.css";
import type { Metadata, Viewport } from "next";
import { PRENOM } from "@/lib/config";

export const metadata: Metadata = { title: `Agenda de ${PRENOM}`, robots: { index: false, follow: false } };
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#ffffff" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="fr"><body>{children}</body></html>;
}
