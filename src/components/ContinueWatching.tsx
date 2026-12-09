"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Play } from "lucide-react";

export interface HistoryItem {
  slug: string;
  origin: string;
  uid: string;
  episodeNumber: string;
  animeTitle: string;
  poster?: string;
  updatedAt: number;
}

export default function ContinueWatching() {
  const [items, setItems] = useState<HistoryItem[]>([]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem("kunai_history");
      if (raw) {
        const parsed: HistoryItem[] = JSON.parse(raw);
        setItems(parsed.slice(0, 6));
      }
    } catch {
      // ignore storage errors
    }
  }, []);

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
            className="group relative flex flex-col overflow-hidden rounded-xl border border-[#1f2a40] bg-[#0d121d] transition hover:-translate-y-1 hover:border-[#38bdf8]/70 active:scale-[0.98]"
          >
            <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#141b2b]">
              {item.poster ? (
                <img
                  src={item.poster}
                  alt={item.animeTitle}
                  className="h-full w-full object-cover transition group-hover:scale-105"
                />
              ) : null}
              <div className="absolute inset-0 bg-gradient-to-t from-[#07090f] via-black/20 to-transparent" />
              <div className="absolute bottom-2 left-2 rounded-md bg-[#38bdf8] px-1.5 py-0.5 font-mono text-[11px] font-bold text-[#050811]">
                EP {item.episodeNumber}
              </div>
              <div className="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 transition group-hover:opacity-100">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#38bdf8] text-[#050811]">
                  <Play className="h-4 w-4 fill-current ml-0.5" />
                </div>
              </div>
            </div>
            <div className="p-2.5">
              <p className="truncate text-xs font-semibold text-[#f8fafc] group-hover:text-[#38bdf8]">
                {item.animeTitle}
              </p>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
