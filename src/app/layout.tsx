import type { Metadata, Viewport } from "next";
import { SessionProvider } from "@/components/SessionProvider";
import { withBase } from "@/lib/paths";
import "./globals.css";

export const metadata: Metadata = {
  title: "Gastos de la Casa",
  description: "Los gastos compartidos de la casa, sin discusiones.",
  manifest: withBase("/manifest.json"),
  applicationName: "Gastos",
  appleWebApp: {
    capable: true,
    title: "Gastos",
    statusBarStyle: "default",
  },
  icons: {
    icon: [
      { url: withBase("/icon-192.png"), sizes: "192x192", type: "image/png" },
      { url: withBase("/icon-512.png"), sizes: "512x512", type: "image/png" },
    ],
    apple: [
      { url: withBase("/apple-touch-icon.png"), sizes: "180x180" },
    ],
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f6f6f7" },
    { media: "(prefers-color-scheme: dark)", color: "#0b0c10" },
  ],
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es">
      <body className="antialiased">
        <SessionProvider>{children}</SessionProvider>
      </body>
    </html>
  );
}
