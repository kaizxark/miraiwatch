import Link from "next/link";
import { getHomeCatalog } from "@/lib/anime-api";
import HeroCarousel from "@/components/HeroCarousel";
import HomeCardRow from "@/components/HomeCardRow";
import ContinueWatching from "@/components/ContinueWatching";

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
  const { trending, popular, topRated } = await getHomeCatalog();
  const heroSlides = trending.filter((m) => Boolean(m.bannerImage)).slice(0, 5);

  return (
    <div className="w-full space-y-8 sm:space-y-10 pb-8">
      <HeroCarousel
        slides={heroSlides.length > 0 ? heroSlides : trending.slice(0, 5)}
      />

      <div className="w-full space-y-9 sm:space-y-11 px-4 sm:px-6 lg:px-10 xl:px-14">
        <div className="no-scrollbar -mx-4 flex items-center gap-2 overflow-x-auto px-4 scroll-pl-4 pb-1 sm:-mx-6 sm:px-6 sm:scroll-pl-6 lg:-mx-10 lg:px-10 lg:scroll-pl-10 xl:-mx-14 xl:px-14 xl:scroll-pl-14">
          {QUICK_GENRES.map((genre) => (
            <Link
              key={genre}
              href={`/search?genre=${encodeURIComponent(genre)}`}
              className="shrink-0 rounded-full border border-[#1f2a40] bg-[#0d121d] px-3.5 py-1.5 text-xs font-semibold text-[#94a3b8] transition hover:border-[#38bdf8]/60 hover:bg-[#141b2b] hover:text-[#f8fafc]"
            >
              {genre}
            </Link>
          ))}
        </div>

        <ContinueWatching />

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

        <HomeCardRow
          title="The anime everyone's watching this week"
          subtitle="Most popular series and fan favorites."
          items={popular}
        />

        <HomeCardRow
          title="Our most acclaimed anime"
          subtitle="Highest-rated classics and modern masterpieces."
          items={topRated}
        />
      </div>
    </div>
  );
}
