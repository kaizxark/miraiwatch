"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Play } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { fetchWatchHistory, type HistoryItem } from "@/lib/supabase/history";

export type { HistoryItem };

export default function ContinueWatching() {
  const { user, loading } = useAuth();
  const [items, setItems] = useState<HistoryItem[]>([]);

  useEffect(() => {
    if (loading) return;
    let cancelled = false;
    fetchWatchHistory(6).then((list) => {
      if (!cancelled) setItems(list);
    });
    return () => {
      cancelled = true;
    };
  }, [user, loading]);

  if (items.length === 0) return null;

  return (
    <section className="space-y-3.5">
      <div>
        <h2 className="text-base font-semibold tracking-tight text-[#f8fafc] sm:text-xl md:text-2xl">
          Continue watching
        </h2>
        <p className="mt-0.5 text-xs sm:text-sm text-[#94a3b8]">
          Pick up right where you left off.
        </p>
      </div>
      <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
        {items.map((item) => (
          <Link
            key={item.origin}
            href={`/watch/${encodeURIComponent(item.uid)}?origin=${encodeURIComponent(item.origin)}&slug=${encodeURIComponent(item.slug)}`}
            className="apple-glass group relative flex flex-col overflow-hidden rounded-2xl transition hover:-translate-y-1 hover:border-white/25 active:scale-[0.98]"
          >
            <div className="relative aspect-[16/10] w-full overflow-hidden bg-white/[0.04]">
              {item.poster ? (
                <img
                  src={item.poster}
                  alt={item.animeTitle}
                  className="h-full w-full object-cover transition group-hover:scale-105"
                />
              ) : null}
              <div className="absolute inset-0 bg-gradient-to-t from-[#05070c]/90 via-black/15 to-transparent" />
              <div className="apple-glass-pill absolute bottom-2 left-2 rounded-full px-2 py-0.5 font-mono text-[11px] font-bold text-white">
                EP {item.episodeNumber}
              </div>
              <div className="absolute inset-0 flex items-center justify-center bg-black/35 opacity-0 transition group-hover:opacity-100">
                <div className="flex h-10 w-10 items-center justify-center rounded-full border border-white/60 bg-white/90 text-[#05070c] shadow-lg backdrop-blur-xl">
                  <Play className="h-4 w-4 fill-current ml-0.5" />
                </div>
              </div>
            </div>
            <div className="p-2.5">
              <p className="truncate text-xs font-semibold text-[#f8fafc] group-hover:text-white">
                {item.animeTitle}
              </p>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
