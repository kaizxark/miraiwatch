"use client";

import { useEffect } from "react";
import Link from "next/link";
import { Layers } from "lucide-react";
import type { SeasonNode } from "@/lib/anime-api";
import { setAnimePreview } from "@/lib/client-anime-cache";

interface SeasonSelectorProps {
  currentId: number;
  seasons: SeasonNode[];
  relatedAnime?: SeasonNode[];
  compact?: boolean;
}

export default function SeasonSelector({
  currentId,
  seasons,
  relatedAnime = [],
  compact = false,
}: SeasonSelectorProps) {
  useEffect(() => {
    try {
      sessionStorage.setItem(
        `mw_seasons_id-${currentId}`,
        JSON.stringify({ currentId, seasons, relatedAnime })
      );
    } catch {
      // ignore storage errors
    }
    for (const node of [...seasons, ...relatedAnime]) {
      if (!node?.id) continue;
      setAnimePreview({
        id: node.id,
        title: node.title,
        romaji: node.romaji,
        poster: node.coverImage,
        format: node.format,
        episodes: node.episodes,
        seasonYear: node.seasonYear,
      });
    }
  }, [currentId, seasons, relatedAnime]);

  const hasSeasons = seasons.length > 1;
  const hasRelated = relatedAnime.length > 0;
  if (!hasSeasons && !hasRelated) return null;

  if (compact) {
    return (
      <div className="space-y-2 border-b border-white/[0.08] p-3">
        <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-white/55">
          <Layers className="h-3.5 w-3.5 text-[#7dd3fc]" />
          <span>Seasons</span>
        </div>
        <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5">
          {seasons.map((s, idx) => {
            const active = s.id === currentId;
            return (
              <Link
                key={s.id}
                href={`/anime/id-${s.id}`}
                title={s.title}
                className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                  active
                    ? "apple-glass-pill-active text-white"
                    : "apple-glass-pill text-white/60 hover:text-white"
                }`}
              >
                {s.format === "MOVIE" ? "Movie" : `S${idx + 1}`}
              </Link>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <section className="space-y-4">
      {hasSeasons && (
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <Layers className="h-4 w-4 text-[#38bdf8]" />
            <h2 className="text-lg font-medium tracking-tight text-[#f8fafc] sm:text-xl">
              Seasons{" "}
              <span className="font-mono text-sm text-[#94a3b8]">
                ({seasons.length})
              </span>
            </h2>
          </div>

          <div className="no-scrollbar -mx-4 -mt-1 flex snap-x snap-proximity gap-3 overflow-x-auto px-4 pt-1 scroll-pl-4 pb-1 sm:mx-0 sm:px-0 sm:flex-wrap">
            {seasons.map((s, idx) => {
              const active = s.id === currentId;
              const badge =
                s.format === "MOVIE" ? "Movie" : `Season ${idx + 1}`;
              return (
                <Link
                  key={s.id}
                  href={`/anime/id-${s.id}`}
                  className={`group flex w-64 sm:w-auto sm:min-w-[220px] sm:max-w-[280px] shrink-0 snap-start items-center gap-3 rounded-2xl p-2.5 transition active:scale-[0.98] ${
                    active
                      ? "apple-glass-pill-active"
                      : "apple-glass hover:border-white/25"
                  }`}
                >
                  {s.coverImage ? (
                    <img
                      src={s.coverImage}
                      alt={s.title}
                      className="h-14 w-10 shrink-0 rounded-xl object-cover border border-white/15"
                    />
                  ) : (
                    <div className="h-14 w-10 shrink-0 rounded-xl bg-white/[0.06]" />
                  )}
                  <div className="min-w-0 flex-1">
                    <span
                      className={`inline-block rounded-md px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase ${
                        active
                          ? "bg-white text-[#05070c]"
                          : "bg-white/10 text-[#7dd3fc]"
                      }`}
                    >
                      {badge}
                    </span>
                    <p className="mt-1 truncate text-xs font-semibold text-[#f8fafc] group-hover:text-[#38bdf8]">
                      {s.title}
                    </p>
                    <p className="truncate text-[11px] text-[#94a3b8]">
                      {[
                        s.episodes ? `${s.episodes} eps` : null,
                        s.seasonYear,
                      ]
                        .filter(Boolean)
                        .join(" · ") || s.format || "Anime"}
                    </p>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      )}

      {hasRelated && (
        <div className="space-y-2.5">
          <h3 className="text-sm font-semibold text-[#94a3b8]">
            Related Movies &amp; Spin-Offs
          </h3>
          <div className="no-scrollbar -mx-4 flex gap-2.5 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
            {relatedAnime.map((r) => (
              <Link
                key={r.id}
                href={`/anime/id-${r.id}`}
                className="apple-glass flex items-center gap-2.5 shrink-0 rounded-2xl px-3 py-2 text-xs transition hover:border-white/25"
              >
                {r.coverImage && (
                  <img
                    src={r.coverImage}
                    alt={r.title}
                    className="h-10 w-7 rounded object-cover"
                  />
                )}
                <div className="max-w-[200px]">
                  <p className="truncate font-semibold text-[#f8fafc]">
                    {r.title}
                  </p>
                  <p className="truncate text-[11px] text-[#94a3b8]">
                    {r.relationLabel || r.format}
                    {r.seasonYear ? ` · ${r.seasonYear}` : ""}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
