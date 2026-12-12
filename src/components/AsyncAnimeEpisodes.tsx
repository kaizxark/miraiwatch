"use client";

import { useEffect, useState } from "react";
import EpisodeGridClient from "@/components/EpisodeGridClient";
import WatchResumeButton from "@/components/WatchResumeButton";
import type { AnimeEpisode } from "@/lib/anime-api";
import {
  getCachedEpisodes,
  prefetchAnimeEpisodes,
  type CachedEpisodesPayload,
} from "@/lib/client-anime-cache";

interface AsyncAnimeEpisodesProps {
  anilistId: number;
  englishTitle: string;
  romajiTitle: string;
  anilistSlug: string;
  year?: number | null;
  expectedEpisodes?: number | null;
  format?: string | null;
}

export default function AsyncAnimeEpisodes({
  anilistId,
  englishTitle,
  romajiTitle,
  anilistSlug,
  year,
  expectedEpisodes,
  format,
}: AsyncAnimeEpisodesProps) {
  const [data, setData] = useState<CachedEpisodesPayload | null>(() =>
    typeof window !== "undefined" ? getCachedEpisodes(anilistSlug) : null
  );
  const [loading, setLoading] = useState<boolean>(() =>
    typeof window !== "undefined" ? !getCachedEpisodes(anilistSlug) : true
  );

  useEffect(() => {
    const cached = getCachedEpisodes(anilistSlug);
    if (cached && cached.episodes.length > 0) {
      const t = window.setTimeout(() => {
        setData(cached);
        setLoading(false);
      }, 0);
      return () => window.clearTimeout(t);
    }

    let cancelled = false;
    const t = window.setTimeout(() => {
      if (!cancelled) setLoading(true);
    }, 0);

    prefetchAnimeEpisodes({
      anilistId,
      englishTitle,
      romajiTitle,
      anilistSlug,
      year,
      expectedEpisodes,
      format,
    })
      .then((res) => {
        if (cancelled) return;
        setData(res || { origin: "", slug: "", episodes: [] });
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
      window.clearTimeout(t);
    };
  }, [
    anilistId,
    englishTitle,
    romajiTitle,
    anilistSlug,
    year,
    expectedEpisodes,
    format,
  ]);

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-11 w-full sm:w-48 rounded-full bg-white/[0.1]" />
        <div className="space-y-4">
          <div className="h-6 w-36 rounded-lg bg-white/[0.06]" />
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {Array.from({ length: 10 }).map((_, i) => (
              <div
                key={i}
                className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.04] p-2.5"
              >
                <div className="h-16 w-28 shrink-0 rounded-xl bg-white/[0.06]" />
                <div className="flex-1 space-y-2">
                  <div className="h-3 w-12 rounded bg-white/[0.06]" />
                  <div className="h-3.5 w-4/5 rounded bg-white/[0.06]" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  const episodes: AnimeEpisode[] = data?.episodes || [];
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
        <div className="apple-glass rounded-2xl p-8 text-center text-sm text-white/60">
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
