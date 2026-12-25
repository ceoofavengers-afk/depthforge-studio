import type { Metadata, Viewport } from "next";
import { Inter, Space_Grotesk, Montserrat, JetBrains_Mono } from "next/font/google";
import { PwaRegister } from "@/components/PwaRegister";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const spaceGrotesk = Space_Grotesk({ subsets: ["latin"], variable: "--font-space-grotesk" });
const montserrat = Montserrat({ subsets: ["latin"], weight: ["700", "800", "900"], variable: "--font-montserrat" });
const jetbrainsMono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-jetbrains-mono" });

export const metadata: Metadata = {
  title: "DepthForge Studio — 2.5D Animated Text-to-Video Generator",
  description:
    "Full-stack 9:16 vertical 2.5D animated video studio powered by Remotion, React Three Fiber, Kokoro/Edge-TTS, Whisper captions, BullMQ, and FFmpeg.",
  applicationName: "DepthForge Studio",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    title: "DepthForge",
    statusBarStyle: "black-translucent",
  },
  formatDetection: {
    telephone: false,
  },
  icons: {
    icon: [
      { url: "/icons/favicon-32x32.png", sizes: "32x32", type: "image/png" },
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  other: {
    "mobile-web-app-capable": "yes",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#0B0C0F" },
    { media: "(prefers-color-scheme: light)", color: "#0B0C0F" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${spaceGrotesk.variable} ${montserrat.variable} ${jetbrainsMono.variable}`}
    >
      <body className="font-sans bg-obsidian text-ink overflow-x-hidden antialiased">
        <PwaRegister />
        {children}
      </body>
    </html>
  );
}
