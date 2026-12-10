"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import Image from "next/image";
import { Play, ChevronLeft, ChevronRight, Info, Sparkles } from "lucide-react";
import type { AniListMedia } from "@/lib/anime-api";

function cleanDesc(text: string | null) {
  if (!text) return "";
  return text
    .replace(/<[^>]+>/g, "")
    .replace(/\(Source:[^)]+\)/gi, "")
    .replace(/\s+/g, " ")
    .trim();
}

export default function HeroCarousel({ slides }: { slides: AniListMedia[] }) {
  const [idx, setIdx] = useState(0);
  const [expandedDescriptionId, setExpandedDescriptionId] = useState<number | null>(null);
  const touchStartX = useRef<number | null>(null);

  useEffect(() => {
    if (
      slides.length <= 1 ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) return;
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") {
        setIdx((prev) => (prev + 1) % slides.length);
      }
    }, 7000);
    return () => clearInterval(timer);
  }, [slides.length]);

  if (slides.length === 0) return null;
  const current = slides[idx];
  const descriptionExpanded = expandedDescriptionId === current.id;
  const title = (current.title.english || current.title.romaji || "").trim();
  const score = current.averageScore ? (current.averageScore / 10).toFixed(1) : null;
  const desktopArt = current.bannerImage || current.coverImage.extraLarge;
  const mobileArt = current.coverImage.extraLarge || current.coverImage.large;
  const description = cleanDesc(current.description);
  const hasLongDescription = description.length > 220;
  const metaParts = [
    current.seasonYear,
    current.format || "Anime",
    score ? `★ ${score}` : null,
    ...current.genres.slice(0, 2),
  ].filter(Boolean);

  return (
    <section
      className="group/hero relative w-full overflow-hidden select-none bg-[#07090f]"
      onTouchStart={(e) => {
        touchStartX.current = e.touches[0].clientX;
      }}
      onTouchEnd={(e) => {
        if (touchStartX.current === null || slides.length <= 1) return;
        const dx = e.changedTouches[0].clientX - touchStartX.current;
        if (Math.abs(dx) > 45) {
          setIdx((prev) =>
            dx < 0 ? (prev + 1) % slides.length : (prev - 1 + slides.length) % slides.length
          );
        }
        touchStartX.current = null;
      }}
    >
      <div className="hero-slide relative w-full">
        {desktopArt && (
          <div className="hero-art hero-art-desktop">
            <Image
              key={current.id}
              src={desktopArt}
              alt={title}
              fill
              priority={idx === 0}
              sizes="100vw"
              className="mw-hero-image h-full w-full object-cover object-center"
            />
          </div>
        )}

        {mobileArt && (
          <div className="hero-art hero-art-mobile">
            <Image
              key={`mobile-${current.id}`}
              src={mobileArt}
              alt={title}
              fill
              priority={idx === 0}
              sizes="(max-width: 767px) 100vw, 0px"
              className="mw-hero-image h-full w-full object-cover object-[50%_18%]"
            />
          </div>
        )}

        <div className="hero-shade absolute inset-0 pointer-events-none" />

        <div key={`hero-copy-${current.id}`} className="mw-hero-copy relative z-10 flex h-full w-full items-end px-4 pb-10 sm:px-6 sm:pb-12 lg:px-10 xl:px-14">
          <div className="w-full max-w-2xl space-y-2.5 sm:space-y-3.5">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-[#38bdf8]/40 bg-[#38bdf8]/15 px-2.5 py-1 text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider text-[#38bdf8] backdrop-blur-md">
              <Sparkles className="h-3 w-3" />
              Trending #{idx + 1} · 1080p English Sub
            </div>

            <h1 className="line-clamp-2 text-[1.75rem] leading-[1.08] font-bold tracking-tight text-white sm:text-[2.5rem] lg:text-[3.25rem]">
              {title}
            </h1>

            <p className="text-xs sm:text-sm font-medium text-[#94a3b8]">
              {metaParts.join(" · ")}
            </p>

            <div className="hero-description-slot text-xs sm:text-sm leading-relaxed text-[#f8fafc]/80">
              <p className={descriptionExpanded ? "hero-description is-expanded" : "hero-description"}>
                {description || "No description available for this title."}
              </p>
              {hasLongDescription && (
                <button
                  type="button"
                  onClick={() =>
                    setExpandedDescriptionId(descriptionExpanded ? null : current.id)
                  }
                  aria-expanded={descriptionExpanded}
                  className="hero-description-toggle"
                >
                  {descriptionExpanded ? "Show less" : "Show more"}
                </button>
              )}
            </div>

            <div className="flex items-center gap-2.5 sm:gap-3 pt-1">
              <Link
                href={`/anime/id-${current.id}`}
                className="mw-interactive hero-cta flex-1 sm:flex-none"
              >
                <Play className="h-4 w-4 fill-current" />
                Watch Now
              </Link>
              <Link
                href={`/anime/id-${current.id}`}
                className="mw-interactive hero-dl flex-1 sm:flex-none"
              >
                <Info className="h-4 w-4" />
                Episodes
              </Link>
            </div>
          </div>
        </div>

        {slides.length > 1 && (
          <>
            <button
              type="button"
              onClick={() => setIdx((prev) => (prev - 1 + slides.length) % slides.length)}
              aria-label="Previous slide"
              className="mw-interactive absolute left-3 top-1/2 z-20 -translate-y-1/2 hidden md:flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-black/45 text-white opacity-0 backdrop-blur-md transition group-hover/hero:opacity-100 hover:border-[#38bdf8]/60 hover:bg-black/75"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => setIdx((prev) => (prev + 1) % slides.length)}
              aria-label="Next slide"
              className="mw-interactive absolute right-3 top-1/2 z-20 -translate-y-1/2 hidden md:flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-black/45 text-white opacity-0 backdrop-blur-md transition group-hover/hero:opacity-100 hover:border-[#38bdf8]/60 hover:bg-black/75"
            >
              <ChevronRight className="h-5 w-5" />
            </button>

            <div className="absolute bottom-3 left-1/2 -translate-x-1/2 sm:left-auto sm:translate-x-0 sm:bottom-4 sm:right-6 z-20 flex items-center gap-1.5 lg:right-10 xl:right-14">
              {slides.map((s, i) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setIdx(i)}
                  aria-label={`Go to slide ${i + 1}`}
                  className={`h-1.5 rounded-full transition-all ${
                    i === idx
                      ? "w-6 bg-[#38bdf8]"
                      : "w-1.5 bg-white/30 hover:bg-white/60"
                  }`}
                />
              ))}
            </div>
          </>
        )}
      </div>
    </section>
  );
}
