import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { Urbanist, Fraunces, Geist_Mono } from "next/font/google";
import "./globals.css";
import Navbar from "@/components/Navbar";
import NavigationProgress from "@/components/NavigationProgress";
import MiraiLogo from "@/components/MiraiLogo";
import InstallPrompt from "@/components/InstallPrompt";

const urbanist = Urbanist({
  variable: "--font-urbanist",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
});

const fraunces = Fraunces({
  variable: "--font-fraunces",
  subsets: ["latin"],
  style: ["normal", "italic"],
  weight: ["600", "700"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const viewport: Viewport = {
  themeColor: "#07090f",
  colorScheme: "dark",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export const metadata: Metadata = {
  title: "MiraiWatch — Watch English Subbed & Dubbed Anime",
  description:
    "Fast cinema-grade anime streaming in 1080p HLS with English subtitles, connected seasons, and intro skip.",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "MiraiWatch",
  },
  icons: {
    icon: [
      { url: "/icon.svg", type: "image/svg+xml" },
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: "/apple-icon.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${urbanist.variable} ${fraunces.variable} ${geistMono.variable} dark h-full antialiased`}
      style={{ colorScheme: "dark", backgroundColor: "#07090f" }}
    >
      <body className="min-h-full flex flex-col bg-[#07090f] text-[#f8fafc] selection:bg-[#38bdf8]/30 selection:text-[#f8fafc]">
        <Suspense fallback={null}>
          <NavigationProgress />
        </Suspense>
        <Navbar />
        <main className="flex-1 w-full">{children}</main>
        <footer className="mt-14 border-t border-[#1f2a40] bg-[#07090f] w-full">
          <div className="flex w-full flex-col items-center justify-between gap-4 px-4 py-7 text-xs text-[#94a3b8] sm:flex-row sm:px-6 lg:px-10 xl:px-14">
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <MiraiLogo className="h-6 w-6 shrink-0" />
              <span className="font-serif-brand text-base font-semibold tracking-tight">
                <span className="text-[#f8fafc]">Mirai</span>
                <span className="italic text-[#38bdf8]">Watch</span>
              </span>
              <span className="text-[#1f2a40]">|</span>
              <a
                href="https://github.com/kaizxark/miraiwatch/releases/latest/download/MiraiWatch.apk"
                target="_blank"
                rel="noopener noreferrer"
                className="mw-interactive rounded-full border border-[#1f2a40] bg-[#0d121d] px-2.5 py-1 text-[11px] font-semibold text-[#38bdf8] transition hover:border-[#38bdf8]/60 hover:bg-[#141b2b]"
              >
                Download Android APK
              </a>
              <InstallPrompt />
            </div>
            <a
              href="https://shaik0.netlify.app"
              target="_blank"
              rel="noopener noreferrer"
              className="mw-interactive inline-flex items-center gap-1 font-medium text-[#94a3b8] transition hover:text-[#38bdf8]"
            >
              Built with <span aria-label="love">❤️</span> by{" "}
              <span className="font-semibold text-[#f8fafc] underline decoration-[#38bdf8]/50 underline-offset-4 hover:text-[#38bdf8]">
                Ehtesham
              </span>
            </a>
          </div>
        </footer>
      </body>
    </html>
  );
}
