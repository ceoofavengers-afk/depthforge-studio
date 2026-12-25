import type { Metadata } from "next";
import { Inter, Space_Grotesk, Montserrat, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const spaceGrotesk = Space_Grotesk({ subsets: ["latin"], variable: "--font-space-grotesk" });
const montserrat = Montserrat({ subsets: ["latin"], weight: ["700", "800", "900"], variable: "--font-montserrat" });
const jetbrainsMono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-jetbrains-mono" });

export const metadata: Metadata = {
  title: "DepthForge Studio — 2.5D Animated Text-to-Video Generator",
  description:
    "Full-stack 9:16 vertical 2.5D animated video studio powered by Remotion, React Three Fiber, Kokoro/Edge-TTS, Whisper captions, BullMQ, and FFmpeg.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${spaceGrotesk.variable} ${montserrat.variable} ${jetbrainsMono.variable}`}
    >
      <body className="font-sans bg-obsidian text-ink overflow-x-hidden">{children}</body>
    </html>
  );
}
