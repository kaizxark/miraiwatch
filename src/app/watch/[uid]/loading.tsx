"use client";

import { useParams, useSearchParams } from "next/navigation";
import { ListVideo, Loader2 } from "lucide-react";
import {
  getAnimePreview,
  getCachedEpisodes,
} from "@/lib/client-anime-cache";
import { useGlobalPlayer } from "@/components/GlobalPlayerProvider";

export default function WatchLoading() {
  const params = useParams<{ uid: string }>();
  const searchParams = useSearchParams();
  const { session } = useGlobalPlayer();
  const uid = params?.uid ? decodeURIComponent(params.uid) : "";
  const slug = searchParams.get("slug") || "";
  const isAlreadyPlayingThis = Boolean(
    session?.data?.episode?.uid && session.data.episode.uid === uid
  );

  const preview =
    typeof window !== "undefined" && slug ? getAnimePreview(slug) : null;
  const cachedEps =
    typeof window !== "undefined" && slug ? getCachedEpisodes(slug) : null;
  const episodes = cachedEps?.episodes || [];
  const activeEp = episodes.find((e) => e.uid === uid) || null;
  const poster = activeEp?.image || preview?.bannerImage || preview?.poster;

  return (
    <div className="mw-page-enter w-full px-3.5 py-4 sm:px-6 sm:py-6 lg:px-10 xl:px-14">
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-8 xl:col-span-9 min-w-0">
          <div
            id="mw-watch-player-slot"
            className="mw-watch-slot apple-glass relative aspect-video w-full overflow-hidden rounded-2xl flex items-center justify-center bg-black"
          >
            {!isAlreadyPlayingThis && (
              <>
                {poster && (
                  <img
                    src={poster}
                    alt=""
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-25 blur-md"
                  />
                )}
                <div className="relative z-10 flex flex-col items-center gap-3">
                  <Loader2 className="h-9 w-9 animate-spin text-[#7dd3fc]" />
                  <span className="text-xs font-medium text-white/75">
                    {activeEp
                      ? `Loading Episode ${activeEp.number}...`
                      : "Loading episode stream..."}
                  </span>
                </div>
              </>
            )}
          </div>

          <div className="apple-glass rounded-2xl p-4">
            {preview ? (
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#7dd3fc]">
                  <span className="truncate">{preview.title}</span>
                  {activeEp && (
                    <>
                      <span className="text-white/45">·</span>
                      <span className="font-mono">EP {activeEp.number}</span>
                    </>
                  )}
                </div>
                <p className="mt-1 truncate text-sm sm:text-lg font-semibold text-[#f8fafc]">
                  {activeEp?.title ||
                    (activeEp ? `Episode ${activeEp.number}` : "Preparing playback...")}
                </p>
              </div>
            ) : (
              <div className="h-10 w-2/3 animate-pulse rounded-xl bg-white/[0.06]" />
            )}
          </div>
        </div>

        <aside className="lg:col-span-4 xl:col-span-3">
          {episodes.length > 0 ? (
            <div className="apple-glass flex h-[380px] sm:h-[460px] lg:h-[540px] flex-col overflow-hidden rounded-2xl">
              <div className="flex items-center justify-between gap-2 border-b border-white/[0.08] px-4 py-3">
                <div className="flex items-center gap-2 shrink-0">
                  <ListVideo className="h-4 w-4 text-[#7dd3fc]" />
                  <h2 className="text-sm font-semibold text-[#f8fafc]">
                    Episodes
                  </h2>
                </div>
                <span className="font-mono text-xs text-white/55">
                  {episodes.length}
                </span>
              </div>
              <div className="flex-1 overflow-y-auto p-2 space-y-1">
                {episodes.slice(0, 40).map((ep) => {
                  const isActive = ep.uid === uid;
                  return (
                    <div
                      key={ep._id}
                      className={`flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-xs ${
                        isActive
                          ? "apple-glass-pill-active text-white"
                          : "text-white/55"
                      }`}
                    >
                      <span
                        className={`w-8 shrink-0 font-mono font-semibold ${
                          isActive ? "text-[#7dd3fc]" : "text-white/40"
                        }`}
                      >
                        {ep.number}
                      </span>
                      <span className="truncate">
                        {ep.title || `Episode ${ep.number}`}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="apple-glass h-[380px] sm:h-[460px] lg:h-[540px] rounded-2xl animate-pulse" />
          )}
        </aside>
      </div>
    </div>
  );
}
