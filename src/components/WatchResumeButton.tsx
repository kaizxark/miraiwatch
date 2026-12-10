"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Play } from "lucide-react";
import { fetchWatchHistory, type HistoryItem } from "@/lib/supabase/history";
import { useAuth } from "@/components/AuthProvider";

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
  const { user, loading } = useAuth();
  const [saved, setSaved] = useState<HistoryItem | null>(null);

  useEffect(() => {
    if (loading) return;
    let cancelled = false;
    fetchWatchHistory(24).then((list) => {
      if (cancelled) return;
      const match = list.find((h) => h.origin === animeId);
      if (match) setSaved(match);
    });
    return () => {
      cancelled = true;
    };
  }, [animeId, user, loading]);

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
