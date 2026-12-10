export default function SearchLoading() {
  return (
    <div className="mw-page-enter w-full space-y-6 px-4 py-6 sm:px-6 sm:py-8 lg:px-10 xl:px-14 animate-pulse">
      <div className="h-7 w-52 rounded-lg bg-[#141b2b]" />
      <div className="flex gap-2 overflow-hidden">
        {Array.from({ length: 7 }).map((_, i) => (
          <div key={i} className="h-7 w-20 shrink-0 rounded-full bg-[#141b2b]" />
        ))}
      </div>
      <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
        {Array.from({ length: 12 }).map((_, i) => (
          <div key={i} className="space-y-2">
            <div className="aspect-[2/3] w-full rounded-xl bg-[#141b2b]" />
            <div className="h-3.5 w-3/4 rounded bg-[#141b2b]" />
          </div>
        ))}
      </div>
    </div>
  );
}
