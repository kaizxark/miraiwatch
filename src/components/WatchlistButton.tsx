"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Bookmark, Check, Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useAuth } from "@/components/AuthProvider";

interface WatchlistButtonProps {
  animeId: string;
  slug: string;
  title: string;
  poster?: string;
  score?: string | null;
  format?: string | null;
  episodes?: number | null;
}

export default function WatchlistButton({
  animeId,
  slug,
  title,
  poster,
  score,
  format,
  episodes,
}: WatchlistButtonProps) {
  const { user, watchlistIds, watchlistLoaded, setWatchlistSaved } = useAuth();
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  const isSaved = Boolean(user && watchlistIds?.[animeId]);
  const isChecked = user ? watchlistLoaded : true;

  const handleToggle = async () => {
    if (!user) {
      router.push(`/login?next=${encodeURIComponent(`/anime/${slug}`)}`);
      return;
    }

    const supabase = createClient();
    if (!supabase || busy) return;

    setBusy(true);
    try {
      if (isSaved) {
        await supabase
          .from("watchlist")
          .delete()
          .eq("user_id", user.id)
          .eq("anime_id", animeId);
        setWatchlistSaved(animeId, false);
      } else {
        await supabase.from("watchlist").upsert(
          {
            user_id: user.id,
            anime_id: animeId,
            slug,
            title,
            poster: poster ?? null,
            score: score ?? null,
            format: format ?? null,
            episodes: episodes ?? null,
            status: "plan_to_watch",
          },
          { onConflict: "user_id,anime_id" }
        );
        setWatchlistSaved(animeId, true);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handleToggle}
      disabled={busy || !isChecked}
      className={`mw-interactive inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-bold transition ${
        isSaved
          ? "apple-glass-pill-active text-white"
          : "apple-glass-pill text-white/85 hover:bg-white/[0.12] hover:text-white"
      }`}
    >
      {busy ? (
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
      ) : isSaved ? (
        <Check className="h-3.5 w-3.5" />
      ) : (
        <Bookmark className="h-3.5 w-3.5" />
      )}
      <span>{isSaved ? "In Watchlist" : "Add to Watchlist"}</span>
    </button>
  );
}
