import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { Urbanist, Fraunces, Geist_Mono } from "next/font/google";
import "./globals.css";
import Navbar from "@/components/Navbar";
import NavigationProgress from "@/components/NavigationProgress";
import MiraiLogo from "@/components/MiraiLogo";
import { AuthProvider } from "@/components/AuthProvider";
import { GlobalPlayerProvider } from "@/components/GlobalPlayerProvider";
import BottomPillNav from "@/components/BottomPillNav";
import FocusModalityGuard from "@/components/FocusModalityGuard";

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
  themeColor: "#05070c",
  colorScheme: "dark",
  width: "device-width",
  initialScale: 1,
  minimumScale: 1,
  maximumScale: 1,
  userScalable: false,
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
      style={{ colorScheme: "dark", backgroundColor: "#05070c" }}
    >
      <body className="min-h-full flex flex-col bg-[#05070c] text-[#f8fafc] selection:bg-white/25 selection:text-[#f8fafc]">
        <AuthProvider>
          <GlobalPlayerProvider>
            <FocusModalityGuard />
            <Suspense fallback={null}>
              <NavigationProgress />
            </Suspense>
            <Navbar />
            <main className="flex-1 w-full">{children}</main>
            <footer className="mt-14 border-t border-white/[0.08] bg-white/[0.02] backdrop-blur-xl w-full pb-24">
              <div className="flex w-full flex-col items-center justify-between gap-4 px-4 py-7 text-xs text-[#94a3b8] sm:flex-row sm:px-6 lg:px-10 xl:px-14">
                <div className="flex flex-wrap items-center justify-center gap-2.5">
                  <MiraiLogo className="h-6 w-6 shrink-0" />
                  <span className="font-serif-brand text-base font-semibold tracking-tight">
                    <span className="text-[#f8fafc]">Mirai</span>
                    <span className="italic text-[#38bdf8]">Watch</span>
                  </span>
                </div>
                <a
                  href="https://shaik0.netlify.app"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mw-interactive inline-flex items-center gap-1 font-medium text-white/60 transition hover:text-white"
                >
                  Built with <span aria-label="love">❤️</span> by{" "}
                  <span className="font-semibold text-[#f8fafc] underline decoration-white/30 underline-offset-4 hover:decoration-white/70">
                    Ehtesham
                  </span>
                </a>
              </div>
            </footer>
            <BottomPillNav />
          </GlobalPlayerProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
