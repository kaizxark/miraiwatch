"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, ListVideo, Search } from "lucide-react";
import HlsPlayer from "@/components/HlsPlayer";
import DownloadActions from "@/components/DownloadActions";
import SeasonSelector from "@/components/SeasonSelector";
import type { EpisodeStreamPayload, SeasonNode } from "@/lib/anime-api";
import { recordWatchHistory, type HistoryItem } from "@/lib/supabase/history";
import {
  getCachedStream,
  prefetchEpisodeStream,
  setCachedStream,
} from "@/lib/client-anime-cache";

interface WatchClientProps {
  data: EpisodeStreamPayload;
  slug: string;
}

export default function WatchClient({ data, slug }: WatchClientProps) {
  const [currentData, setCurrentData] = useState(data);
  const { episode, episodeList, animeData } = currentData;
  const [autoNext, setAutoNext] = useState(true);
  const [epSearch, setEpSearch] = useState("");
  const [isSwitchingEpisode, setIsSwitchingEpisode] = useState(false);
  const [switchError, setSwitchError] = useState<string | null>(null);
  const [seasonData, setSeasonData] = useState<{
    currentId: number;
    seasons: SeasonNode[];
  } | null>(null);
  const switchControllerRef = useRef<AbortController | null>(null);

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

  const switchEpisode = useCallback(async (uid: string) => {
    if (uid === episode.uid || isSwitchingEpisode) return;

    const cached = getCachedStream(episode.origin, uid);
    if (cached?.episode?.streamUrl) {
      setSwitchError(null);
      setCurrentData(cached);
      const nextHref = `/watch/${encodeURIComponent(uid)}?origin=${encodeURIComponent(cached.episode.origin)}&slug=${encodeURIComponent(effectiveSlug)}`;
      window.history.replaceState(null, "", nextHref);
      return;
    }

    switchControllerRef.current?.abort();
    const controller = new AbortController();
    switchControllerRef.current = controller;
    setIsSwitchingEpisode(true);
    setSwitchError(null);

    try {
      const targetEp = episodeList.find((e) => e.uid === uid);
      const params = new URLSearchParams({ origin: episode.origin });
      if (effectiveSlug) params.set("slug", effectiveSlug);
      if (targetEp?.number) params.set("ep", targetEp.number);
      const response = await fetch(
        `/api/watch/${encodeURIComponent(uid)}?${params.toString()}`,
        { cache: "no-store", signal: controller.signal }
      );
      if (!response.ok) {
        throw new Error("This episode could not be loaded.");
      }

      const nextData = (await response.json()) as EpisodeStreamPayload;
      if (!nextData?.episode?.streamUrl) {
        throw new Error("This episode has no playable stream.");
      }
      if (controller.signal.aborted) return;

      setCachedStream(nextData.episode.origin, nextData.episode.uid, nextData);
      setCurrentData(nextData);
      const nextHref = `/watch/${encodeURIComponent(uid)}?origin=${encodeURIComponent(nextData.episode.origin)}&slug=${encodeURIComponent(effectiveSlug)}`;
      window.history.replaceState(null, "", nextHref);
    } catch (error) {
      if ((error as { name?: string })?.name !== "AbortError") {
        setSwitchError("Could not load that episode. Your current stream is still available.");
      }
    } finally {
      if (switchControllerRef.current === controller) {
        switchControllerRef.current = null;
        setIsSwitchingEpisode(false);
      }
    }
  }, [episode.uid, episode.origin, episodeList, effectiveSlug, isSwitchingEpisode]);

  useEffect(() => () => switchControllerRef.current?.abort(), []);

  useEffect(() => {
    setCachedStream(episode.origin, episode.uid, currentData);
    const entry: HistoryItem = {
      slug: effectiveSlug,
      origin: episode.origin,
      uid: episode.uid,
      episodeNumber: episode.number,
      animeTitle: animeData?.title || "Anime",
      poster: animeData?.posterImage?.large || episode.image,
      updatedAt: Date.now(),
    };
    recordWatchHistory(entry).catch(() => {});

    let seasonTimer: number | undefined;

    try {
      if (effectiveSlug.startsWith("id-")) {
        const rawSeasons = sessionStorage.getItem(`mw_seasons_${effectiveSlug}`);
        if (rawSeasons) {
          const parsed = JSON.parse(rawSeasons);
          if (parsed?.seasons?.length > 1) {
            seasonTimer = window.setTimeout(() => {
              setSeasonData({
                currentId: parsed.currentId,
                seasons: parsed.seasons,
              });
            }, 0);
          }
        }
      }
    } catch {
      // ignore storage errors
    }

    return () => {
      if (seasonTimer !== undefined) window.clearTimeout(seasonTimer);
    };
  }, [episode, animeData, effectiveSlug]);

  // Warm and store the next episode payload without navigating away.
  useEffect(() => {
    if (!nextEp) return;
    const timer = setTimeout(() => {
      void prefetchEpisodeStream(nextEp.uid, episode.origin, {
        slug: effectiveSlug,
        epNumber: nextEp.number,
      });
    }, 2000);
    return () => clearTimeout(timer);
  }, [nextEp, episode.origin, effectiveSlug]);

  const handleEnded = () => {
    if (autoNext && nextEp) {
      void switchEpisode(nextEp.uid);
    }
  };

  return (
    <div className="mw-page-enter w-full px-3.5 py-4 sm:px-6 sm:py-6 lg:px-10 xl:px-14">
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-8 xl:col-span-9 min-w-0">
          <HlsPlayer
            key={episode.uid}
            streamUrl={episode.streamUrl}
            backupStreamUrl={episode.backupStreamUrl}
            subtitles={episode.subtitles}
            poster={episode.image}
            skipData={episode.skipData}
            onEnded={handleEnded}
            isSwitching={isSwitchingEpisode}
          />

          {switchError && (
            <p role="alert" className="text-xs text-rose-300">
              {switchError}
            </p>
          )}

          <div className="apple-glass flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between rounded-2xl p-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#7dd3fc]">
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
                <span className="text-white/45">·</span>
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
                className={`mw-interactive rounded-full px-3 py-1.5 sm:px-3.5 sm:py-2 text-xs font-semibold transition ${
                  autoNext
                    ? "apple-glass-pill-active text-white"
                    : "apple-glass-pill text-white/60 hover:text-white"
                }`}
              >
                Autoplay: {autoNext ? "On" : "Off"}
              </button>

              {prevEp && (
                <button
                  type="button"
                  onClick={() => void switchEpisode(prevEp.uid)}
                  disabled={isSwitchingEpisode}
                  className="mw-interactive apple-glass-pill inline-flex items-center gap-1 rounded-full px-3 py-1.5 sm:px-3.5 sm:py-2 text-xs font-semibold text-[#f8fafc] transition hover:bg-white/[0.14] disabled:cursor-wait disabled:opacity-50"
                >
                  <ChevronLeft className="h-4 w-4" />
                  Prev
                </button>
              )}

              {nextEp && (
                <button
                  type="button"
                  onClick={() => void switchEpisode(nextEp.uid)}
                  disabled={isSwitchingEpisode}
                  className="mw-interactive apple-glass-cta inline-flex items-center gap-1 rounded-full px-3.5 py-1.5 sm:px-4 sm:py-2 text-xs font-bold transition hover:opacity-95 disabled:cursor-wait disabled:opacity-50"
                >
                  Next
                  <ChevronRight className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>

          <DownloadActions
            episode={episode}
            episodeList={episodeList}
            animeTitle={animeData?.title || "Anime"}
            slug={effectiveSlug}
          />
        </div>

        <aside className="lg:col-span-4 xl:col-span-3">
          <div className="apple-glass flex h-[380px] sm:h-[460px] lg:h-[540px] flex-col overflow-hidden rounded-2xl">
            <div className="flex items-center justify-between gap-2 border-b border-white/[0.08] px-4 py-3">
              <div className="flex items-center gap-2 shrink-0">
                <ListVideo className="h-4 w-4 text-[#7dd3fc]" />
                <h2 className="text-sm font-semibold text-[#f8fafc]">Episodes</h2>
              </div>
              <span className="font-mono text-xs text-white/55">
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
              <div className="border-b border-white/[0.08] p-2.5">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 z-10 h-3.5 w-3.5 -translate-y-1/2 text-white/50" />
                  <input
                    type="text"
                    value={epSearch}
                    onChange={(e) => setEpSearch(e.target.value)}
                    placeholder="Filter episode..."
                    className="apple-glass-input h-8 w-full rounded-full pl-8 pr-3 text-xs text-[#f8fafc] placeholder-white/40"
                  />
                </div>
              </div>
            )}

            <div className="mw-reveal-grid flex-1 overflow-y-auto p-2 space-y-1">
              {filteredEpisodes.map((ep) => {
                const isActive =
                  ep.uid === episode.uid ||
                  String(ep.number).trim() === String(episode.number).trim();
                return (
                  <button
                    key={ep._id}
                    type="button"
                    onMouseEnter={() => {
                      if (ep.uid !== episode.uid) {
                        void prefetchEpisodeStream(ep.uid, episode.origin, {
                          slug: effectiveSlug,
                          epNumber: ep.number,
                        });
                      }
                    }}
                    onClick={() => void switchEpisode(ep.uid)}
                    disabled={isSwitchingEpisode}
                    aria-pressed={isActive}
                    className={`mw-reveal-item mw-interactive flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-xs transition disabled:cursor-wait ${
                      isActive
                        ? "apple-glass-pill-active text-white"
                        : "hover:bg-white/[0.08] text-white/60 hover:text-white"
                    }`}
                  >
                    <span
                      className={`w-8 shrink-0 font-mono font-semibold ${
                        isActive ? "text-[#7dd3fc]" : "text-white/40"
                      }`}
                    >
                      {ep.number}
                    </span>
                    <span className="truncate">
                      {ep.title || `Episode ${ep.number}`}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
