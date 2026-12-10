export default function HomeLoading() {
  return (
    <div className="mw-home-page-enter space-y-8 sm:space-y-10 pb-8 animate-pulse">
      <div className="hero-slide w-full bg-white/[0.04]" />
      <div className="w-full space-y-8 px-4 sm:px-6 lg:px-10 xl:px-14">
        <div className="flex gap-2 overflow-hidden">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-7 w-20 shrink-0 rounded-full bg-white/[0.06]" />
          ))}
        </div>
        {[0, 1].map((row) => (
          <div key={row} className="space-y-3">
            <div className="h-6 w-48 rounded-lg bg-white/[0.06]" />
            <div className="flex gap-3 overflow-hidden">
              {Array.from({ length: 7 }).map((_, i) => (
                <div
                  key={i}
                  className="w-[130px] sm:w-[158px] md:w-[172px] shrink-0 space-y-2"
                >
                  <div className="aspect-[2/3] w-full rounded-2xl bg-white/[0.05]" />
                  <div className="h-3.5 w-3/4 rounded bg-white/[0.05]" />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
