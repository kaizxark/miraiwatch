export default function AnimeDetailLoading() {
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
