"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Play, Search } from "lucide-react";
import type { AnimeEpisode } from "@/lib/anime-api";
import { fetchWatchHistory } from "@/lib/supabase/history";
import { useAuth } from "@/components/AuthProvider";

const CHUNK_SIZE = 50;

export default function EpisodeGridClient({
  episodes,
  animeId,
  animeSlug,
}: {
  episodes: AnimeEpisode[];
  animeId: string;
  animeSlug: string;
}) {
  const { user, loading } = useAuth();
  const [rangeIdx, setRangeIdx] = useState(0);
  const [epFilter, setEpFilter] = useState("");
  const [watchedUid, setWatchedUid] = useState<string | null>(null);

  useEffect(() => {
    if (loading) return;
    let cancelled = false;
    fetchWatchHistory(24).then((list) => {
      if (cancelled) return;
      const match = list.find((h) => h.origin === animeId);
      if (match) setWatchedUid(match.uid);
    });
    return () => {
      cancelled = true;
    };
  }, [animeId, user, loading]);

  const ranges = useMemo(() => {
    if (episodes.length <= CHUNK_SIZE) return [];
    const out: { label: string; start: number; end: number }[] = [];
    for (let i = 0; i < episodes.length; i += CHUNK_SIZE) {
      const start = i;
      const end = Math.min(i + CHUNK_SIZE, episodes.length);
      out.push({ label: `${start + 1}–${end}`, start, end });
    }
    return out;
  }, [episodes.length]);

  const visible = useMemo(() => {
    const q = epFilter.trim().toLowerCase();
    if (q) {
      return episodes.filter(
        (ep) =>
          ep.number.toLowerCase().includes(q) ||
          (ep.title && ep.title.toLowerCase().includes(q))
      );
    }
    if (ranges.length === 0) return episodes;
    const r = ranges[rangeIdx] || ranges[0];
    return episodes.slice(r.start, r.end);
  }, [episodes, epFilter, ranges, rangeIdx]);

  return (
    <section className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="text-lg font-medium tracking-tight text-[#f8fafc] sm:text-xl">
          Episodes{" "}
          <span className="font-mono text-sm text-[#94a3b8]">
            ({episodes.length})
          </span>
        </h2>

        {episodes.length > 12 && (
          <div className="relative w-full sm:w-56">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#94a3b8]" />
            <input
              type="text"
              value={epFilter}
              onChange={(e) => setEpFilter(e.target.value)}
              placeholder="Jump to episode # or title..."
              className="h-9 w-full rounded-full border border-[#1f2a40] bg-[#0d121d] pl-8 pr-3 text-xs text-[#f8fafc] placeholder-[#94a3b8]/60 outline-none focus:border-[#38bdf8]"
            />
          </div>
        )}
      </div>

      {!epFilter && ranges.length > 0 && (
        <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
          {ranges.map((r, i) => (
            <button
              key={r.label}
              type="button"
              onClick={() => setRangeIdx(i)}
              className={`shrink-0 rounded-full border px-3 py-1 font-mono text-xs font-semibold transition ${
                i === rangeIdx
                  ? "border-[#38bdf8] bg-[#38bdf8] text-[#050811]"
                  : "border-[#1f2a40] bg-[#0d121d] text-[#94a3b8] hover:text-[#f8fafc]"
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>
      )}

      {visible.length === 0 ? (
        <div className="rounded-2xl border border-[#1f2a40] bg-[#0d121d] p-8 text-center text-sm text-[#94a3b8]">
          No episodes match &ldquo;{epFilter}&rdquo;.
        </div>
      ) : (
        <div className="mw-reveal-grid grid grid-cols-1 gap-2.5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {visible.map((ep) => {
            const isWatched = ep.uid === watchedUid;
            return (
              <Link
                key={ep._id}
                href={`/watch/${encodeURIComponent(ep.uid)}?origin=${encodeURIComponent(animeId)}&slug=${encodeURIComponent(animeSlug)}`}
                className={`mw-reveal-item mw-interactive group flex items-center gap-3 overflow-hidden rounded-xl border p-2.5 transition active:scale-[0.99] ${
                  isWatched
                    ? "border-[#38bdf8]/60 bg-[#141b2b]"
                    : "border-[#1f2a40] bg-[#0d121d] hover:border-[#38bdf8]/60 hover:bg-[#141b2b]"
                }`}
              >
                <div className="relative h-16 w-28 shrink-0 overflow-hidden rounded-lg bg-[#141b2b]">
                  {ep.image ? (
                    <img
                      src={ep.image}
                      alt={`Episode ${ep.number}`}
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
                    />
                  ) : null}
                  <div className="absolute inset-0 flex items-center justify-center bg-black/45 opacity-0 transition-opacity duration-300 group-hover:opacity-100">
                    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#38bdf8] text-[#050811] transition-transform duration-300 group-hover:scale-110">
                      <Play className="h-3.5 w-3.5 fill-current ml-0.5" />
                    </div>
                  </div>
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <p className="font-mono text-xs font-semibold text-[#38bdf8]">
                      EP {ep.number}
                    </p>
                    {isWatched && (
                      <span className="rounded bg-[#38bdf8]/20 px-1.5 py-0.5 text-[10px] font-semibold text-[#38bdf8]">
                        Last watched
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 line-clamp-2 text-xs font-medium text-[#f8fafc]">
                    {ep.title || `Episode ${ep.number}`}
                  </p>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </section>
  );
}
