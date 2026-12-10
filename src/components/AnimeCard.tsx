import Link from "next/link";
import Image from "next/image";
import { Play, Star } from "lucide-react";

interface AnimeCardProps {
  title: string;
  image: string;
  href: string;
  score?: number | string | null;
  subtitle?: string;
  rank?: number;
}

export default function AnimeCard({
  title,
  image,
  href,
  score,
  subtitle,
  rank,
}: AnimeCardProps) {
  return (
    <Link
      href={href}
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
        <div className="relative aspect-[2/3] w-full overflow-hidden rounded-xl border border-[#1f2a40] bg-[#0d121d] transition-[border-color,box-shadow] duration-300 ease-out group-hover:border-[#38bdf8]/70 group-hover:shadow-[0_12px_32px_-8px_rgba(56,189,248,0.28)]">
          {image ? (
                    <Image
                      src={image}
                      alt={title}
                      fill
                      sizes="(max-width: 639px) 136px, (max-width: 1023px) 162px, 180px"
                      className="h-full w-full object-cover object-center transition-transform duration-500 ease-out group-hover:scale-[1.055]"
                    />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-xs text-[#94a3b8]/50">
              No Poster
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[#07090f]/90 via-transparent to-transparent opacity-70" />
          <div className="absolute inset-0 flex items-center justify-center bg-black/45 opacity-0 transition-opacity duration-300 group-hover:opacity-100">
            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#38bdf8] text-[#050811] shadow-lg transition-transform duration-300 group-hover:scale-110">
              <Play className="h-5 w-5 fill-current ml-0.5" />
            </div>
          </div>
          {score ? (
            <div className="absolute right-2 top-2 flex items-center gap-1 rounded-md border border-white/10 bg-[#07090f]/85 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[#38bdf8] backdrop-blur">
              <Star className="h-3 w-3 fill-[#38bdf8]" />
              {score}
            </div>
          ) : null}
        </div>
      </div>

      <div className="pt-2">
        <h3 className="h-8 sm:h-10 line-clamp-2 text-xs sm:text-sm font-semibold leading-[1.3] text-[#f8fafc] transition group-hover:text-[#38bdf8]">
          {title}
        </h3>
        <p className="mt-1.5 h-4 truncate text-[11px] font-medium text-[#94a3b8]">
          {subtitle || "\u00A0"}
        </p>
      </div>
    </Link>
  );
}
