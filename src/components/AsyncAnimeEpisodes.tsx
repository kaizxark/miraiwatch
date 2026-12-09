"use client";

import { useEffect, useState } from "react";
import EpisodeGridClient from "@/components/EpisodeGridClient";
import WatchResumeButton from "@/components/WatchResumeButton";
import type { AnimeEpisode } from "@/lib/anime-api";

interface AsyncAnimeEpisodesProps {
  englishTitle: string;
  romajiTitle: string;
  anilistSlug: string;
}

interface EpisodesPayload {
  origin: string;
  slug: string;
  episodes: AnimeEpisode[];
}

export default function AsyncAnimeEpisodes({
  englishTitle,
  romajiTitle,
  anilistSlug,
}: AsyncAnimeEpisodesProps) {
  const [data, setData] = useState<EpisodesPayload | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const cacheKey = `mw_eps_${anilistSlug}`;
    try {
      const cached = sessionStorage.getItem(cacheKey);
      if (cached) {
        const parsed: EpisodesPayload = JSON.parse(cached);
        if (parsed?.episodes?.length > 0) {
          setData(parsed);
          setLoading(false);
          return;
        }
      }
    } catch {
      // ignore storage errors
    }

    const controller = new AbortController();
    setLoading(true);

    fetch(
      `/api/episodes?title=${encodeURIComponent(englishTitle)}&romaji=${encodeURIComponent(romajiTitle)}`,
      { signal: controller.signal }
    )
      .then((res) => res.json())
      .then((json: EpisodesPayload) => {
        if (json?.episodes?.length > 0) {
          try {
            sessionStorage.setItem(cacheKey, JSON.stringify(json));
          } catch {
            // ignore quota errors
          }
        }
        setData(json);
      })
      .catch((err) => {
        if ((err as Error).name !== "AbortError") {
          setData({ origin: "", slug: "", episodes: [] });
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [englishTitle, romajiTitle, anilistSlug]);

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-11 w-full sm:w-48 rounded-full bg-[#38bdf8]/25" />
        <div className="space-y-4">
          <div className="h-6 w-36 rounded-lg bg-[#141b2b]" />
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {Array.from({ length: 10 }).map((_, i) => (
              <div
                key={i}
                className="flex items-center gap-3 rounded-xl border border-[#1f2a40] bg-[#0d121d] p-2.5"
              >
                <div className="h-16 w-28 shrink-0 rounded-lg bg-[#141b2b]" />
                <div className="flex-1 space-y-2">
                  <div className="h-3 w-12 rounded bg-[#141b2b]" />
                  <div className="h-3.5 w-4/5 rounded bg-[#141b2b]" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  const episodes = data?.episodes || [];
  const origin = data?.origin || "";
  const firstEp = episodes[0];

  return (
    <div className="space-y-8">
      {firstEp && origin && (
        <div className="flex justify-center sm:justify-start">
          <WatchResumeButton
            animeId={origin}
            animeSlug={anilistSlug}
            firstEpUid={firstEp.uid}
            firstEpNumber={firstEp.number}
          />
        </div>
      )}

      {episodes.length === 0 ? (
        <div className="rounded-2xl border border-[#1f2a40] bg-[#0d121d] p-8 text-center text-sm text-[#94a3b8]">
          No playable episodes were found for &ldquo;{englishTitle}&rdquo; yet.
        </div>
      ) : (
        <EpisodeGridClient
          episodes={episodes}
          animeId={origin}
          animeSlug={anilistSlug}
        />
      )}
    </div>
  );
}
