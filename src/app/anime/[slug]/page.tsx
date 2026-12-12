import { notFound } from "next/navigation";
import { Calendar, Clock, Layers, Star } from "lucide-react";
import {
  getAniListById,
  getAnimeBySlug,
  cleanEnglishTitle,
  cleanSynopsis,
} from "@/lib/anime-api";
import EpisodeGridClient from "@/components/EpisodeGridClient";
import WatchResumeButton from "@/components/WatchResumeButton";
import AsyncAnimeEpisodes from "@/components/AsyncAnimeEpisodes";
import SeasonSelector from "@/components/SeasonSelector";
import ExpandableDescription from "@/components/ExpandableDescription";
import WatchlistButton from "@/components/WatchlistButton";
import AnimeDetailHydrator from "@/components/AnimeDetailHydrator";
import AnimeComments from "@/components/AnimeComments";
import { getCanonicalAnimeKey } from "@/lib/anime-key";

export const revalidate = 1800;

export default async function AnimeDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const decoded = decodeURIComponent(slug);

  if (decoded.startsWith("id-")) {
    const anilistId = Number(decoded.slice(3));
    if (!Number.isFinite(anilistId) || anilistId <= 0) {
      notFound();
    }

    const media = await getAniListById(anilistId);
    if (!media) {
      notFound();
    }

    const title = cleanEnglishTitle(media.title);
    const synopsis = cleanSynopsis(media.description);
    const poster = media.coverImage.extraLarge || media.coverImage.large;
    const backdrop = media.bannerImage || poster;
    const score = media.averageScore ? (media.averageScore / 10).toFixed(1) : null;

    return (
      <div className="mw-page-enter mw-stagger w-full space-y-8 sm:space-y-10 px-4 py-6 sm:px-6 sm:py-8 lg:px-10 xl:px-14">
        <AnimeDetailHydrator media={media} />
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
              {poster ? (
                <img
                  src={poster}
                  alt={title}
                  className="h-60 w-40 sm:h-72 sm:w-48 rounded-2xl object-cover shadow-2xl border border-white/15"
                />
              ) : (
                <div className="h-60 w-40 sm:h-72 sm:w-48 rounded-2xl bg-white/[0.06]" />
              )}
            </div>

            <div className="flex-1 min-w-0 space-y-4">
              <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-[#f8fafc]">
                {title}
              </h1>

              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 text-xs text-[#f8fafc]">
                {score && (
                  <span className="apple-glass-pill inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-mono font-semibold text-white">
                    <Star className="h-3.5 w-3.5 fill-[#7dd3fc] text-[#7dd3fc]" />
                    {score}
                  </span>
                )}
                {media.format && (
                  <span className="apple-glass-pill inline-flex items-center gap-1.5 rounded-full px-3 py-1">
                    <Layers className="h-3.5 w-3.5 text-[#7dd3fc]" />
                    {media.format}
                  </span>
                )}
                {media.duration && (
                  <span className="apple-glass-pill inline-flex items-center gap-1.5 rounded-full px-3 py-1">
                    <Clock className="h-3.5 w-3.5 text-[#7dd3fc]" />
                    {media.duration} min
                  </span>
                )}
                {media.seasonYear && (
                  <span className="apple-glass-pill inline-flex items-center gap-1.5 rounded-full px-3 py-1">
                    <Calendar className="h-3.5 w-3.5 text-[#7dd3fc]" />
                    {media.season ? `${media.season} ` : ""}
                    {media.seasonYear}
                  </span>
                )}
              </div>

              {media.genres && media.genres.length > 0 && (
                <div className="flex flex-wrap justify-center sm:justify-start gap-2">
                  {media.genres.map((g) => (
                    <span
                      key={g}
                      className="rounded-full border border-white/[0.12] bg-white/[0.05] px-3 py-1 text-xs text-white/70"
                    >
                      {g}
                    </span>
                  ))}
                </div>
              )}

              {synopsis && (
                <ExpandableDescription
                  text={synopsis}
                  className="max-w-4xl text-left text-xs leading-relaxed text-[#f8fafc]/85 sm:text-sm"
                />
              )}

              <div className="pt-1 flex justify-center sm:justify-start">
                <WatchlistButton
                  animeId={`id-${media.id}`}
                  slug={decoded}
                  title={title}
                  poster={poster}
                  score={score}
                  format={media.format}
                  episodes={media.episodes}
                />
              </div>
            </div>
          </div>
        </section>

        <SeasonSelector
          currentId={media.id}
          seasons={media.seasons || []}
          relatedAnime={media.relatedAnime || []}
        />

        <AsyncAnimeEpisodes
          anilistId={media.id}
          englishTitle={title}
          romajiTitle={media.title.romaji}
          anilistSlug={decoded}
          year={media.seasonYear}
          expectedEpisodes={media.episodes}
          format={media.format}
        />

        <AnimeComments
          animeKey={decoded}
          animeTitle={title}
        />
      </div>
    );
  }

  // Fallback for legacy slug URLs
  const { anime, episodes } = await getAnimeBySlug(decoded);
  if (!anime) {
    notFound();
  }

  const englishTitle =
    anime.alternativeTitle?.english || anime.title || "Untitled";
  const synopsis = cleanSynopsis(anime.synopsys);
  const poster =
    anime.posterImage?.original ||
    anime.posterImage?.large ||
    anime.posterImage?.medium ||
    "";
  const firstEp = episodes[0];

  return (
    <div className="mw-page-enter mw-stagger w-full space-y-8 sm:space-y-10 px-4 py-6 sm:px-6 sm:py-8 lg:px-10 xl:px-14">
      <section className="apple-glass relative overflow-hidden rounded-3xl p-5 sm:p-8">
        {poster && (
          <img
            src={poster}
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full scale-110 object-cover opacity-15 blur-2xl"
          />
        )}
        <div className="relative z-10 flex flex-col items-center gap-6 text-center sm:flex-row sm:items-start sm:text-left">
          <div className="shrink-0">
            {poster ? (
              <img
                src={poster}
                alt={englishTitle}
                className="h-60 w-40 sm:h-72 sm:w-48 rounded-2xl object-cover shadow-2xl border border-white/15"
              />
            ) : (
              <div className="h-60 w-40 sm:h-72 sm:w-48 rounded-2xl bg-white/[0.06]" />
            )}
          </div>

          <div className="flex-1 min-w-0 space-y-4">
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-[#f8fafc]">
              {englishTitle}
            </h1>

            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 text-xs text-[#f8fafc]">
              {anime.type && (
                <span className="apple-glass-pill inline-flex items-center gap-1.5 rounded-full px-3 py-1">
                  <Layers className="h-3.5 w-3.5 text-[#7dd3fc]" />
                  {anime.type}
                </span>
              )}
              {anime.duration && (
                <span className="apple-glass-pill inline-flex items-center gap-1.5 rounded-full px-3 py-1">
                  <Clock className="h-3.5 w-3.5 text-[#7dd3fc]" />
                  {anime.duration} min
                </span>
              )}
              {anime.animeSeason?.year && (
                <span className="apple-glass-pill inline-flex items-center gap-1.5 rounded-full px-3 py-1">
                  <Calendar className="h-3.5 w-3.5 text-[#7dd3fc]" />
                  {anime.animeSeason.season} {anime.animeSeason.year}
                </span>
              )}
            </div>

            {anime.genres && anime.genres.length > 0 && (
              <div className="flex flex-wrap justify-center sm:justify-start gap-2">
                {anime.genres.map((g) => (
                  <span
                    key={g}
                    className="rounded-full border border-white/[0.12] bg-white/[0.05] px-3 py-1 text-xs text-white/70"
                  >
                    {g}
                  </span>
                ))}
              </div>
            )}

            {synopsis && (
              <ExpandableDescription
                text={synopsis}
                className="max-w-4xl text-left text-xs leading-relaxed text-[#f8fafc]/85 sm:text-sm"
              />
            )}

            <div className="pt-1 flex flex-wrap items-center justify-center sm:justify-start gap-2.5">
              {firstEp && (
                <WatchResumeButton
                  animeId={anime._id}
                  animeSlug={anime.link}
                  firstEpUid={firstEp.uid}
                  firstEpNumber={firstEp.number}
                />
              )}
              <WatchlistButton
                animeId={anime._id}
                slug={decoded}
                title={englishTitle}
                poster={poster}
                format={anime.type}
                episodes={episodes.length}
              />
            </div>
          </div>
        </div>
      </section>

      <EpisodeGridClient
        episodes={episodes}
        animeId={anime._id}
        animeSlug={anime.link}
      />

      <AnimeComments
        animeKey={getCanonicalAnimeKey({
          slug: anime.link || decoded,
          anilistId: anime.mappings?.anilist,
        })}
        animeTitle={englishTitle}
      />
    </div>
  );
}
