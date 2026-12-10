import Link from "next/link";
import { ArrowLeft, Compass } from "lucide-react";

export default function NotFound() {
  return (
    <div className="mw-page-enter mx-auto flex min-h-[60vh] max-w-lg flex-col items-center justify-center px-4 text-center space-y-5">
      <div className="inline-flex h-14 w-14 items-center justify-center rounded-2xl border border-[#1f2a40] bg-[#0d121d] text-[#38bdf8]">
        <Compass className="h-7 w-7" />
      </div>
      <div className="space-y-2">
        <h1 className="text-2xl font-bold text-[#f8fafc]">Page not found</h1>
        <p className="text-sm text-[#94a3b8]">
          That title or episode couldn&apos;t be loaded right now. Try searching
          or heading back to Discover.
        </p>
      </div>
      <Link href="/" className="mw-interactive hero-cta">
        <ArrowLeft className="h-4 w-4" />
        Back to Home
      </Link>
    </div>
  );
}
