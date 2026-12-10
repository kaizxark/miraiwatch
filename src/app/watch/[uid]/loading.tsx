export default function WatchLoading() {
  return (
    <div className="mw-page-enter w-full px-3.5 py-4 sm:px-6 sm:py-6 lg:px-10 xl:px-14 animate-pulse">
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-8 xl:col-span-9">
          <div className="relative aspect-video w-full rounded-2xl border border-[#1f2a40] bg-[#0d121d] flex items-center justify-center">
            <div className="flex flex-col items-center gap-3">
              <div className="h-10 w-10 rounded-full border-2 border-[#38bdf8] border-t-transparent animate-spin" />
              <span className="text-xs font-medium text-[#94a3b8]">
                Loading episode stream...
              </span>
            </div>
          </div>
          <div className="h-12 w-full rounded-xl bg-[#0d121d]" />
          <div className="h-20 w-full rounded-2xl bg-[#0d121d]" />
        </div>
        <div className="lg:col-span-4 xl:col-span-3">
          <div className="h-[380px] sm:h-[460px] lg:h-[540px] rounded-2xl border border-[#1f2a40] bg-[#0d121d]" />
        </div>
      </div>
    </div>
  );
}
