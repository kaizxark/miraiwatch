import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, AlertCircle } from "lucide-react";
import { getEpisodeStream } from "@/lib/anime-api";
import WatchClient from "@/components/WatchClient";

export const dynamic = "force-dynamic";

export default async function WatchPage({
  params,
  searchParams,
}: {
  params: Promise<{ uid: string }>;
  searchParams: Promise<{ origin?: string; slug?: string }>;
}) {
  const { uid } = await params;
  const { origin = "", slug = "" } = await searchParams;

  if (!origin) {
    notFound();
  }

  const data = await getEpisodeStream(decodeURIComponent(uid), origin, {
    slug,
  });
  if (!data) {
    notFound();
  }

  if (!data.episode.streamUrl) {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-lg flex-col items-center justify-center px-4 text-center space-y-5">
        <div className="inline-flex h-14 w-14 items-center justify-center rounded-2xl border border-[#1f2a40] bg-[#0d121d] text-[#38bdf8]">
          <AlertCircle className="h-7 w-7" />
        </div>
        <div className="space-y-2">
          <h1 className="text-xl font-bold text-[#f8fafc]">
            Stream temporarily unavailable
          </h1>
          <p className="text-sm text-[#94a3b8]">
            Episode {data.episode.number} didn&apos;t return a playable HLS source.
            Please go back and try another episode.
          </p>
        </div>
        <Link
          href={slug ? `/anime/${encodeURIComponent(slug)}` : "/"}
          className="hero-cta"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Episodes
        </Link>
      </div>
    );
  }

  return <WatchClient key={data.episode.uid} data={data} slug={slug} />;
}
