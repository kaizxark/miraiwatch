"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Play, Star } from "lucide-react";
import {
  prefetchAnimeEpisodes,
  setAnimePreview,
  type CachedAnimePreview,
} from "@/lib/client-anime-cache";

interface AnimeCardProps {
  title: string;
  image: string;
  href: string;
  score?: number | string | null;
  subtitle?: string;
  rank?: number;
  preview?: CachedAnimePreview;
}

export default function AnimeCard({
  title,
  image,
  href,
  score,
  subtitle,
  rank,
  preview,
}: AnimeCardProps) {
  const router = useRouter();

  const warmNavigation = () => {
    if (preview) {
      setAnimePreview(preview);
      if (href.startsWith("/anime/id-")) {
        void prefetchAnimeEpisodes({
          anilistId: preview.id,
          englishTitle: preview.title,
          romajiTitle: preview.romaji || preview.title,
          anilistSlug: `id-${preview.id}`,
          year: preview.seasonYear,
          expectedEpisodes: preview.episodes,
          format: preview.format,
        });
      }
    }
    router.prefetch(href);
  };

  return (
    <Link
      href={href}
      prefetch={false}
      onMouseEnter={warmNavigation}
      onTouchStart={warmNavigation}
      onClick={() => {
        if (preview) setAnimePreview(preview);
      }}
      className={`mw-card mw-reveal-item group relative flex flex-col w-full shrink-0 active:scale-[0.98] ${
        rank !== undefined ? "pl-5 sm:pl-6" : ""
      }`}
    >
      <div className="relative w-full">
        {rank !== undefined && (
          <span
            aria-hidden="true"
            className="rank-numeral pointer-events-none absolute -left-5 sm:-left-6 bottom-0 z-20 select-none"
          >
            {rank}
          </span>
        )}
        <div className="relative aspect-[2/3] w-full overflow-hidden rounded-2xl border border-white/[0.12] bg-white/[0.04] shadow-[inset_0_1px_0_rgba(255,255,255,0.16)] transition-[border-color,box-shadow] duration-300 ease-out group-hover:border-white/30 group-hover:shadow-[0_18px_38px_-12px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(255,255,255,0.28)]">
          {image ? (
            <img
              src={image}
              alt={title}
              loading="lazy"
              decoding="async"
              className="h-full w-full object-cover object-center transition-transform duration-500 ease-out group-hover:scale-[1.055]"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-xs text-white/40">
              No Poster
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[#05070c]/85 via-transparent to-transparent opacity-70" />
          <div className="absolute inset-0 flex items-center justify-center bg-black/35 opacity-0 transition-opacity duration-300 group-hover:opacity-100">
            <div className="flex h-11 w-11 items-center justify-center rounded-full border border-white/60 bg-white/90 text-[#05070c] shadow-[0_8px_24px_rgba(0,0,0,0.65)] backdrop-blur-xl transition-transform duration-300 group-hover:scale-110">
              <Play className="h-5 w-5 fill-current ml-0.5" />
            </div>
          </div>
          {score ? (
            <div className="absolute right-2 top-2 flex items-center gap-1 rounded-full border border-white/20 bg-black/50 px-2 py-0.5 font-mono text-[11px] font-semibold text-white backdrop-blur-xl shadow-[inset_0_1px_0_rgba(255,255,255,0.22)]">
              <Star className="h-3 w-3 fill-[#7dd3fc] text-[#7dd3fc]" />
              {score}
            </div>
          ) : null}
        </div>
      </div>

      <div className="pt-2">
        <h3 className="h-8 sm:h-10 line-clamp-2 text-xs sm:text-sm font-semibold leading-[1.3] text-[#f8fafc] transition group-hover:text-white">
          {title}
        </h3>
        <p className="mt-1.5 h-4 truncate text-[11px] font-medium text-white/55">
          {subtitle || "\u00A0"}
        </p>
      </div>
    </Link>
  );
}
