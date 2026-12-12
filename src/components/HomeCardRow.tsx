"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import AnimeCard from "@/components/AnimeCard";
import type { AniListMedia } from "@/lib/anime-api";
import {
  previewFromAniListMedia,
  setAnimePreviewsFromMedia,
} from "@/lib/client-anime-cache";

interface HomeCardRowProps {
  title: string;
  subtitle?: string;
  items: AniListMedia[];
  ranked?: boolean;
  filterable?: boolean;
}

export default function HomeCardRow({
  title,
  subtitle,
  items,
  ranked = false,
  filterable = false,
}: HomeCardRowProps) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [filter, setFilter] = useState<"ALL" | "TV" | "MOVIE" | "RELEASING">("ALL");

  useEffect(() => {
    if (items.length > 0) {
      setAnimePreviewsFromMedia(items);
    }
  }, [items]);

  const filtered = filterable
    ? items.filter((item) => {
        if (filter === "ALL") return true;
        if (filter === "RELEASING") return item.status === "RELEASING";
        return item.format === filter;
      })
    : items;

  const scroll = (dir: -1 | 1) => {
    if (!scrollerRef.current) return;
    scrollerRef.current.scrollBy({
      left: dir * scrollerRef.current.clientWidth * 0.78,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "auto"
        : "smooth",
    });
  };

  return (
    <section className="home-card-row space-y-3 sm:space-y-4">
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h2 className="text-base font-semibold tracking-tight text-[#f8fafc] sm:text-xl md:text-2xl">
            {title}
          </h2>
          {subtitle && (
            <p className="mt-0.5 text-xs sm:text-sm text-[#94a3b8]">
              {subtitle}
            </p>
          )}
        </div>

        <div className="flex items-center justify-between gap-2 sm:justify-end">
          {filterable && (
            <div className="apple-glass-pill flex items-center gap-1 rounded-full p-1">
              {(
                [
                  { id: "ALL", label: "All" },
                  { id: "TV", label: "TV" },
                  { id: "MOVIE", label: "Movie" },
                  { id: "RELEASING", label: "Airing" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  className={`mw-interactive rounded-full px-2.5 sm:px-3 py-1 text-[11px] sm:text-xs font-semibold transition ${
                    filter === tab.id
                      ? "apple-glass-pill-active text-white"
                      : "text-white/60 hover:text-white"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          )}

          <div className="hidden sm:flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => scroll(-1)}
              aria-label={`Scroll ${title} left`}
              className="mw-interactive apple-glass-pill flex h-8 w-8 items-center justify-center rounded-full text-white transition hover:bg-white/[0.14]"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => scroll(1)}
              aria-label={`Scroll ${title} right`}
              className="mw-interactive apple-glass-pill flex h-8 w-8 items-center justify-center rounded-full text-white transition hover:bg-white/[0.14]"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      <div
        ref={scrollerRef}
        className="mw-home-reveal-grid no-scrollbar -mx-4 -mt-2 flex snap-x snap-proximity gap-3.5 overflow-x-auto px-4 pt-2 scroll-pl-4 pb-2 scroll-smooth sm:-mx-6 sm:px-6 sm:scroll-pl-6 lg:-mx-10 lg:px-10 lg:scroll-pl-10 xl:-mx-14 xl:px-14 xl:scroll-pl-14"
      >
        {filtered.map((item, idx) => {
          const displayTitle = (item.title.english || item.title.romaji || "").trim();
          const score = item.averageScore
            ? (item.averageScore / 10).toFixed(1)
            : null;
          return (
            <div
              key={item.id}
              className={`mw-home-reveal-item ${
                ranked
                  ? "w-[162px] sm:w-[192px] md:w-[210px] shrink-0 snap-start"
                  : "w-[136px] sm:w-[162px] md:w-[180px] shrink-0 snap-start"
              }`}
            >
              <AnimeCard
                title={displayTitle}
                image={item.coverImage.extraLarge || item.coverImage.large}
                href={`/anime/id-${item.id}`}
                score={score}
                rank={ranked ? idx + 1 : undefined}
                preview={previewFromAniListMedia(item)}
                subtitle={
                  [
                    item.format,
                    item.episodes ? `${item.episodes} eps` : null,
                    item.seasonYear,
                  ]
                    .filter(Boolean)
                    .join(" · ") || undefined
                }
              />
            </div>
          );
        })}
      </div>
    </section>
  );
}
