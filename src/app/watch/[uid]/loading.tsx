export default function WatchLoading() {
  return (
    <div className="mw-page-enter w-full px-3.5 py-4 sm:px-6 sm:py-6 lg:px-10 xl:px-14 animate-pulse">
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-8 xl:col-span-9">
          <div className="apple-glass relative aspect-video w-full rounded-2xl flex items-center justify-center">
            <div className="flex flex-col items-center gap-3">
              <div className="h-10 w-10 rounded-full border-2 border-white/75 border-t-transparent animate-spin" />
              <span className="text-xs font-medium text-white/60">
                Loading episode stream...
              </span>
            </div>
          </div>
          <div className="h-12 w-full rounded-2xl bg-white/[0.05]" />
          <div className="h-20 w-full rounded-2xl bg-white/[0.05]" />
        </div>
        <div className="lg:col-span-4 xl:col-span-3">
          <div className="apple-glass h-[380px] sm:h-[460px] lg:h-[540px] rounded-2xl" />
        </div>
      </div>
    </div>
  );
}
