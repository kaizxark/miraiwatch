import Link from "next/link";
import { Suspense } from "react";
import { getHomeTrending } from "@/lib/anime-api";
import HeroCarousel from "@/components/HeroCarousel";
import HomeCardRow from "@/components/HomeCardRow";
import ContinueWatching from "@/components/ContinueWatching";
import DeferredHomeRows from "@/components/DeferredHomeRows";
import PersonalizedForYou from "@/components/PersonalizedForYou";

export const revalidate = 1800;

const QUICK_GENRES = [
  "Action",
  "Fantasy",
  "Romance",
  "Comedy",
  "Sci-Fi",
  "Adventure",
  "Drama",
  "Mystery",
  "Slice of Life",
  "Thriller",
];

export default async function HomePage() {
  const trending = await getHomeTrending();
  const heroSlides = trending.filter((m) => Boolean(m.bannerImage)).slice(0, 5);

  return (
    <div className="mw-home-page-enter w-full space-y-8 sm:space-y-10 pb-8">
      <HeroCarousel
        slides={heroSlides.length > 0 ? heroSlides : trending.slice(0, 5)}
      />

      <div className="mw-home-stagger w-full space-y-9 sm:space-y-11 px-4 sm:px-6 lg:px-10 xl:px-14">
        <div className="no-scrollbar -mx-4 flex items-center gap-2 overflow-x-auto px-4 scroll-pl-4 pb-1 sm:-mx-6 sm:px-6 sm:scroll-pl-6 lg:-mx-10 lg:px-10 lg:scroll-pl-10 xl:-mx-14 xl:px-14 xl:scroll-pl-14">
          {QUICK_GENRES.map((genre) => (
            <Link
              key={genre}
              href={`/search?genre=${encodeURIComponent(genre)}`}
              className="mw-interactive shrink-0 rounded-full border border-[#1f2a40] bg-[#0d121d] px-3.5 py-1.5 text-xs font-semibold text-[#94a3b8] transition hover:border-[#38bdf8]/60 hover:bg-[#141b2b] hover:text-[#f8fafc]"
            >
              {genre}
            </Link>
          ))}
        </div>

        <ContinueWatching />

        <PersonalizedForYou />

        <HomeCardRow
          title="New drops"
          subtitle="Fresh anime episodes and releases, filtered your way."
          items={trending}
          filterable
        />

        <HomeCardRow
          title="Top 10 on MiraiWatch today"
          subtitle="What everyone is streaming right now."
          items={trending.slice(0, 10)}
          ranked
        />

        <Suspense
          fallback={
            <div className="space-y-3 animate-pulse" aria-label="Loading more anime">
              <div className="h-7 w-64 rounded-lg bg-[#141b2b]" />
              <div className="h-64 rounded-2xl bg-[#0d121d]" />
            </div>
          }
        >
          <DeferredHomeRows />
        </Suspense>
      </div>
    </div>
  );
}
