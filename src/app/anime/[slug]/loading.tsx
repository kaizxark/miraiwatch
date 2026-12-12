"use client";

import { useEffect } from "react";
import { useParams } from "next/navigation";
import { Calendar, Clock, Layers, Star } from "lucide-react";
import {
  getAnimeDetail,
  getAnimePreview,
  getCachedEpisodes,
  prefetchAnimeEpisodes,
} from "@/lib/client-anime-cache";
import ExpandableDescription from "@/components/ExpandableDescription";
import SeasonSelector from "@/components/SeasonSelector";
import EpisodeGridClient from "@/components/EpisodeGridClient";
import WatchResumeButton from "@/components/WatchResumeButton";

export default function AnimeDetailLoading() {
  const params = useParams<{ slug: string }>();
  const decoded = params?.slug ? decodeURIComponent(params.slug) : "";
  const isAniListSlug = decoded.startsWith("id-");
  const anilistId = isAniListSlug ? Number(decoded.slice(3)) : NaN;

  const detail =
    typeof window !== "undefined" && Number.isFinite(anilistId)
      ? getAnimeDetail(anilistId)
      : null;
  const preview =
    typeof window !== "undefined" && isAniListSlug
      ? getAnimePreview(decoded)
      : null;
  const cachedEps =
    typeof window !== "undefined" && decoded
      ? getCachedEpisodes(decoded)
      : null;

  useEffect(() => {
    if (!preview || cachedEps) return;
    void prefetchAnimeEpisodes({
      anilistId: preview.id,
      englishTitle: preview.title,
      romajiTitle: preview.romaji || preview.title,
      anilistSlug: decoded,
      year: preview.seasonYear,
      expectedEpisodes: preview.episodes,
      format: preview.format,
    });
  }, [preview, cachedEps, decoded]);

  if (!preview) {
    return (
      <div className="mw-page-enter w-full space-y-8 px-4 py-6 sm:px-6 sm:py-8 lg:px-10 xl:px-14 animate-pulse">
        <div className="apple-glass rounded-3xl p-5 sm:p-8">
          <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-start">
            <div className="h-60 w-40 sm:h-72 sm:w-48 shrink-0 rounded-2xl bg-white/[0.06]" />
            <div className="flex-1 w-full space-y-4">
              <div className="h-8 w-2/3 mx-auto sm:mx-0 rounded-lg bg-white/[0.06]" />
              <div className="flex justify-center sm:justify-start gap-2">
                <div className="h-6 w-16 rounded-full bg-white/[0.06]" />
                <div className="h-6 w-20 rounded-full bg-white/[0.06]" />
                <div className="h-6 w-24 rounded-full bg-white/[0.06]" />
              </div>
              <div className="space-y-2 pt-2">
                <div className="h-3.5 w-full rounded bg-white/[0.06]" />
                <div className="h-3.5 w-5/6 rounded bg-white/[0.06]" />
                <div className="h-3.5 w-2/3 rounded bg-white/[0.06]" />
              </div>
              <div className="h-11 w-full sm:w-44 rounded-full bg-white/[0.1]" />
            </div>
          </div>
        </div>

        <div className="space-y-4">
          <div className="h-6 w-36 rounded-lg bg-white/[0.06]" />
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            {Array.from({ length: 8 }).map((_, i) => (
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

  const backdrop = preview.bannerImage || preview.poster;

  return (
    <div className="mw-page-enter w-full space-y-8 sm:space-y-10 px-4 py-6 sm:px-6 sm:py-8 lg:px-10 xl:px-14">
      <section className="apple-glass relative overflow-hidden rounded-3xl p-5 sm:p-8">
        {backdrop && (
          <img
            src={backdrop}
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full scale-110 object-cover opacity-15 blur-2xl"
          />
        )}
        <div className="relative z-10 flex flex-col items-center gap-6 text-center sm:flex-row sm:items-start sm:text-left">
          <div className="shrink-0">
            {preview.poster ? (
              <img
                src={preview.poster}
                alt={preview.title}
                className="h-60 w-40 sm:h-72 sm:w-48 rounded-2xl object-cover shadow-2xl border border-white/15"
              />
            ) : (
              <div className="h-60 w-40 sm:h-72 sm:w-48 rounded-2xl bg-white/[0.06]" />
            )}
          </div>

          <div className="flex-1 min-w-0 space-y-4">
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-[#f8fafc]">
              {preview.title}
            </h1>

            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 text-xs text-[#f8fafc]">
              {preview.score && (
                <span className="apple-glass-pill inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-mono font-semibold text-white">
                  <Star className="h-3.5 w-3.5 fill-[#7dd3fc] text-[#7dd3fc]" />
                  {preview.score}
                </span>
              )}
              {preview.format && (
                <span className="apple-glass-pill inline-flex items-center gap-1.5 rounded-full px-3 py-1">
                  <Layers className="h-3.5 w-3.5 text-[#7dd3fc]" />
                  {preview.format}
                </span>
              )}
              {detail?.duration && (
                <span className="apple-glass-pill inline-flex items-center gap-1.5 rounded-full px-3 py-1">
                  <Clock className="h-3.5 w-3.5 text-[#7dd3fc]" />
                  {detail.duration} min
                </span>
              )}
              {preview.seasonYear && (
                <span className="apple-glass-pill inline-flex items-center gap-1.5 rounded-full px-3 py-1">
                  <Calendar className="h-3.5 w-3.5 text-[#7dd3fc]" />
                  {detail?.season ? `${detail.season} ` : ""}
                  {preview.seasonYear}
                </span>
              )}
            </div>

            {preview.genres && preview.genres.length > 0 && (
              <div className="flex flex-wrap justify-center sm:justify-start gap-2">
                {preview.genres.map((g) => (
                  <span
                    key={g}
                    className="rounded-full border border-white/[0.12] bg-white/[0.05] px-3 py-1 text-xs text-white/70"
                  >
                    {g}
                  </span>
                ))}
              </div>
            )}

            {preview.description && (
              <ExpandableDescription
                text={preview.description}
                className="max-w-4xl text-left text-xs leading-relaxed text-[#f8fafc]/85 sm:text-sm"
              />
            )}
          </div>
        </div>
      </section>

      {detail && (detail.seasons?.length || detail.relatedAnime?.length) ? (
        <SeasonSelector
          currentId={detail.id}
          seasons={detail.seasons || []}
          relatedAnime={detail.relatedAnime || []}
        />
      ) : null}

      {cachedEps && cachedEps.episodes.length > 0 ? (
        <div className="space-y-8">
          <div className="flex justify-center sm:justify-start">
            <WatchResumeButton
              animeId={cachedEps.origin}
              animeSlug={decoded}
              firstEpUid={cachedEps.episodes[0].uid}
              firstEpNumber={cachedEps.episodes[0].number}
            />
          </div>
          <EpisodeGridClient
            episodes={cachedEps.episodes}
            animeId={cachedEps.origin}
            animeSlug={decoded}
          />
        </div>
      ) : (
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
      )}
    </div>
  );
}
