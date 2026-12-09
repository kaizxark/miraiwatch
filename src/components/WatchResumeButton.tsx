"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Play } from "lucide-react";
import type { HistoryItem } from "@/components/ContinueWatching";

interface WatchResumeButtonProps {
  animeId: string;
  animeSlug: string;
  firstEpUid: string;
  firstEpNumber: string;
}

export default function WatchResumeButton({
  animeId,
  animeSlug,
  firstEpUid,
  firstEpNumber,
}: WatchResumeButtonProps) {
  const [saved, setSaved] = useState<HistoryItem | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem("kunai_history");
      if (!raw) return;
      const list: HistoryItem[] = JSON.parse(raw);
      const match = list.find((h) => h.origin === animeId);
      if (match) setSaved(match);
    } catch {
      // ignore storage errors
    }
  }, [animeId]);

  const targetUid = saved?.uid || firstEpUid;
  const targetEp = saved?.episodeNumber || firstEpNumber;
  const label = saved ? `Continue Episode ${targetEp}` : `Watch Episode ${targetEp}`;

  return (
    <Link
      href={`/watch/${encodeURIComponent(targetUid)}?origin=${encodeURIComponent(animeId)}&slug=${encodeURIComponent(animeSlug)}`}
      className="hero-cta w-full sm:w-auto"
    >
      <Play className="h-4 w-4 fill-current" />
      {label}
    </Link>
  );
}
