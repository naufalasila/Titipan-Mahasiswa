import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = { title: "Titipan Kampus", description: "Papan titipan antarmahasiswa." };
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#f4f6f7", viewportFit: "cover", interactiveWidget: "resizes-content" };
export default function Layout({ children }: { children: ReactNode }) {
  return <html lang="id"><body>{children}</body></html>;
}
