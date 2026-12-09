"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, ListVideo, Search } from "lucide-react";
import HlsPlayer from "@/components/HlsPlayer";
import SeasonSelector from "@/components/SeasonSelector";
import type { EpisodeStreamPayload, SeasonNode } from "@/lib/anime-api";
import type { HistoryItem } from "@/components/ContinueWatching";

interface WatchClientProps {
  data: EpisodeStreamPayload;
  slug: string;
}

export default function WatchClient({ data, slug }: WatchClientProps) {
  const { episode, episodeList, animeData } = data;
  const [autoNext, setAutoNext] = useState(true);
  const [epSearch, setEpSearch] = useState("");
  const [seasonData, setSeasonData] = useState<{
    currentId: number;
    seasons: SeasonNode[];
  } | null>(null);
  const router = useRouter();

  const rawIdx = episodeList.findIndex((e) => e.uid === episode.uid);
  const currentIdx =
    rawIdx >= 0
      ? rawIdx
      : episodeList.findIndex(
          (e) => String(e.number).trim() === String(episode.number).trim()
        );
  const prevEp = currentIdx > 0 ? episodeList[currentIdx - 1] : null;
  const nextEp =
    currentIdx >= 0 && currentIdx < episodeList.length - 1
      ? episodeList[currentIdx + 1]
      : null;

  const effectiveSlug = slug || animeData?.link || "";

  const filteredEpisodes = useMemo(() => {
    const q = epSearch.trim().toLowerCase();
    if (!q) return episodeList;
    return episodeList.filter(
      (ep) =>
        ep.number.toLowerCase().includes(q) ||
        (ep.title && ep.title.toLowerCase().includes(q))
    );
  }, [episodeList, epSearch]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem("kunai_history");
      const list: HistoryItem[] = raw ? JSON.parse(raw) : [];
      const filtered = list.filter((item) => item.origin !== episode.origin);
      const entry: HistoryItem = {
        slug: effectiveSlug,
        origin: episode.origin,
        uid: episode.uid,
        episodeNumber: episode.number,
        animeTitle: animeData?.title || "Anime",
        poster: animeData?.posterImage?.large || episode.image,
        updatedAt: Date.now(),
      };
      localStorage.setItem(
        "kunai_history",
        JSON.stringify([entry, ...filtered].slice(0, 12))
      );
    } catch {
      // ignore storage errors
    }

    try {
      if (effectiveSlug.startsWith("id-")) {
        const rawSeasons = sessionStorage.getItem(`mw_seasons_${effectiveSlug}`);
        if (rawSeasons) {
          const parsed = JSON.parse(rawSeasons);
          if (parsed?.seasons?.length > 1) {
            setSeasonData({
              currentId: parsed.currentId,
              seasons: parsed.seasons,
            });
          }
        }
      }
    } catch {
      // ignore storage errors
    }
  }, [episode, animeData, effectiveSlug]);

  // Background prefetch next episode stream & route so Next Ep opens instantly
  useEffect(() => {
    if (!nextEp) return;
    const nextHref = `/watch/${encodeURIComponent(nextEp.uid)}?origin=${encodeURIComponent(episode.origin)}&slug=${encodeURIComponent(effectiveSlug)}`;
    router.prefetch(nextHref);
    const timer = setTimeout(() => {
      fetch(
        `/api/watch/${encodeURIComponent(nextEp.uid)}?origin=${encodeURIComponent(episode.origin)}`
      ).catch(() => {});
    }, 2500);
    return () => clearTimeout(timer);
  }, [nextEp, episode.origin, effectiveSlug, router]);

  const handleEnded = () => {
    if (autoNext && nextEp) {
      router.push(
        `/watch/${encodeURIComponent(nextEp.uid)}?origin=${encodeURIComponent(episode.origin)}&slug=${encodeURIComponent(effectiveSlug)}`
      );
    }
  };

  return (
    <div className="w-full px-3.5 py-4 sm:px-6 sm:py-6 lg:px-10 xl:px-14">
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-8 xl:col-span-9 min-w-0">
          <HlsPlayer
            key={episode.uid}
            streamUrl={episode.streamUrl}
            subtitles={episode.subtitles}
            poster={episode.image}
            skipData={episode.skipData}
            onEnded={handleEnded}
          />

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between rounded-2xl border border-[#1f2a40] bg-[#0d121d] p-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#38bdf8]">
                {effectiveSlug ? (
                  <Link
                    href={`/anime/${encodeURIComponent(effectiveSlug)}`}
                    className="hover:underline truncate max-w-[220px] sm:max-w-none"
                  >
                    {animeData?.title || "Back to Anime"}
                  </Link>
                ) : (
                  <span>{animeData?.title || "Anime"}</span>
                )}
                <span className="text-[#94a3b8]">·</span>
                <span className="font-mono">EP {episode.number}</span>
              </div>
              <h1 className="mt-1 truncate text-sm sm:text-lg font-semibold text-[#f8fafc]">
                {episode.title || `Episode ${episode.number}`}
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setAutoNext((v) => !v)}
                className={`rounded-full border px-3 py-1.5 sm:px-3.5 sm:py-2 text-xs font-semibold transition ${
                  autoNext
                    ? "border-[#38bdf8]/50 bg-[#38bdf8]/15 text-[#38bdf8]"
                    : "border-[#1f2a40] bg-[#141b2b] text-[#94a3b8]"
                }`}
              >
                Autoplay: {autoNext ? "On" : "Off"}
              </button>

              {prevEp && (
                <Link
                  href={`/watch/${encodeURIComponent(prevEp.uid)}?origin=${encodeURIComponent(episode.origin)}&slug=${encodeURIComponent(effectiveSlug)}`}
                  className="inline-flex items-center gap-1 rounded-full border border-[#1f2a40] bg-[#141b2b] px-3 py-1.5 sm:px-3.5 sm:py-2 text-xs font-semibold text-[#f8fafc] transition hover:border-[#38bdf8]/60"
                >
                  <ChevronLeft className="h-4 w-4" />
                  Prev
                </Link>
              )}

              {nextEp && (
                <Link
                  href={`/watch/${encodeURIComponent(nextEp.uid)}?origin=${encodeURIComponent(episode.origin)}&slug=${encodeURIComponent(effectiveSlug)}`}
                  className="inline-flex items-center gap-1 rounded-full bg-[#38bdf8] px-3.5 py-1.5 sm:px-4 sm:py-2 text-xs font-bold text-[#050811] transition hover:opacity-90"
                >
                  Next
                  <ChevronRight className="h-4 w-4" />
                </Link>
              )}
            </div>
          </div>
        </div>

        <aside className="lg:col-span-4 xl:col-span-3">
          <div className="flex h-[380px] sm:h-[460px] lg:h-[540px] flex-col overflow-hidden rounded-2xl border border-[#1f2a40] bg-[#0d121d]">
            <div className="flex items-center justify-between gap-2 border-b border-[#1f2a40] px-4 py-3">
              <div className="flex items-center gap-2 shrink-0">
                <ListVideo className="h-4 w-4 text-[#38bdf8]" />
                <h2 className="text-sm font-semibold text-[#f8fafc]">Episodes</h2>
              </div>
              <span className="font-mono text-xs text-[#94a3b8]">
                {episodeList.length}
              </span>
            </div>

            {seasonData && seasonData.seasons.length > 1 && (
              <SeasonSelector
                currentId={seasonData.currentId}
                seasons={seasonData.seasons}
                compact
              />
            )}

            {episodeList.length > 12 && (
              <div className="border-b border-[#1f2a40] p-2.5">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#94a3b8]" />
                  <input
                    type="text"
                    value={epSearch}
                    onChange={(e) => setEpSearch(e.target.value)}
                    placeholder="Filter episode..."
                    className="h-8 w-full rounded-full border border-[#1f2a40] bg-[#07090f] pl-8 pr-3 text-xs text-[#f8fafc] placeholder-[#94a3b8]/60 outline-none focus:border-[#38bdf8]"
                  />
                </div>
              </div>
            )}

            <div className="flex-1 overflow-y-auto p-2 space-y-1">
              {filteredEpisodes.map((ep) => {
                const isActive =
                  ep.uid === episode.uid ||
                  String(ep.number).trim() === String(episode.number).trim();
                return (
                  <Link
                    key={ep._id}
                    href={`/watch/${encodeURIComponent(ep.uid)}?origin=${encodeURIComponent(episode.origin)}&slug=${encodeURIComponent(effectiveSlug)}`}
                    className={`flex items-center gap-3 rounded-xl px-3 py-2 text-xs transition ${
                      isActive
                        ? "bg-[#38bdf8]/15 border border-[#38bdf8]/40 text-[#f8fafc]"
                        : "hover:bg-[#141b2b] text-[#94a3b8] hover:text-[#f8fafc]"
                    }`}
                  >
                    <span
                      className={`w-8 shrink-0 font-mono font-semibold ${
                        isActive ? "text-[#38bdf8]" : "text-[#94a3b8]/60"
                      }`}
                    >
                      {ep.number}
                    </span>
                    <span className="truncate">
                      {ep.title || `Episode ${ep.number}`}
                    </span>
                  </Link>
                );
              })}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
