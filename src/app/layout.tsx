import type { Metadata, Viewport } from "next";
import { KitchenProvider } from "@/context/KitchenContext";
import "./globals.css";

export const metadata: Metadata = {
  title: "Ctrl + Kitchen — Smart AI Pantry & Expiry Tracker",
  description:
    "Mobile-first smart kitchen assistant with Hybrid Barcode + Gemini Vision scanning, proactive expiry alerts, and zero-waste AI Chef recipes.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fafafa" },
    { media: "(prefers-color-scheme: dark)", color: "#09090b" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="antialiased">
        <KitchenProvider>{children}</KitchenProvider>
      </body>
    </html>
  );
}
