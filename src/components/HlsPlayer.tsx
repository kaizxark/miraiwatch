"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Hls from "hls.js";
import {
  FastForward,
  Subtitles,
  SlidersHorizontal,
  Loader2,
  RotateCcw,
} from "lucide-react";
import type { SubtitleTrack, SkipSegment } from "@/lib/anime-api";

interface HlsPlayerProps {
  streamUrl: string;
  backupStreamUrl?: string;
  subtitles?: SubtitleTrack[];
  poster?: string;
  skipData?: {
    op?: SkipSegment;
    ed?: SkipSegment;
    intro?: SkipSegment;
    outro?: SkipSegment;
  };
  onEnded?: () => void;
  isSwitching?: boolean;
}

export default function HlsPlayer({
  streamUrl,
  backupStreamUrl,
  subtitles = [],
  poster,
  skipData,
  onEnded,
  isSwitching = false,
}: HlsPlayerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const hlsRef = useRef<Hls | null>(null);
  const recoveryAttemptsRef = useRef(0);
  const [levels, setLevels] = useState<{ index: number; height: number }[]>([]);
  const [currentLevel, setCurrentLevel] = useState<number>(-1);
  const [activeSub, setActiveSub] = useState<string>("English");
  const [buffering, setBuffering] = useState<boolean>(true);
  const [useProxyFallback, setUseProxyFallback] = useState<boolean>(false);
  const [useBackupStream, setUseBackupStream] = useState<boolean>(false);
  const [reloadKey, setReloadKey] = useState<number>(0);
  const [skipPrompt, setSkipPrompt] = useState<{
    label: string;
    targetTime: number;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const activeSource =
    useBackupStream && backupStreamUrl ? backupStreamUrl : streamUrl;
  const isAlreadyProxied = activeSource.startsWith("/api/proxy");
  const isDirectCors =
    activeSource.startsWith("https://stream.animeparadise.moe/") &&
    !useProxyFallback;

  const playbackUrl = activeSource
    ? isAlreadyProxied || isDirectCors
      ? activeSource
      : `/api/proxy?url=${encodeURIComponent(activeSource)}`
    : "";

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !playbackUrl) return;

    recoveryAttemptsRef.current = 0;
    setError(null);
    setBuffering(true);
    setLevels([]);
    setCurrentLevel(-1);

    if (hlsRef.current) {
      hlsRef.current.destroy();
      hlsRef.current = null;
    }

    if (Hls.isSupported()) {
      const hls = new Hls({
        enableWorker: true,
        lowLatencyMode: false,
        maxBufferLength: 30,
        maxMaxBufferLength: 60,
        startFragPrefetch: true,
        manifestLoadingMaxRetry: 3,
        levelLoadingMaxRetry: 3,
        fragLoadingMaxRetry: 4,
      });
      hlsRef.current = hls;
      hls.loadSource(playbackUrl);
      hls.attachMedia(video);

      hls.on(Hls.Events.MANIFEST_PARSED, (_e, data) => {
        const parsedLevels = data.levels.map((lvl, idx) => ({
          index: idx,
          height: lvl.height || 0,
        }));
        setLevels(parsedLevels);
        video.play().catch(() => {});
      });

      hls.on(Hls.Events.ERROR, (_e, data) => {
        if (data.fatal) {
          if (isDirectCors && !useProxyFallback) {
            setUseProxyFallback(true);
          } else if (recoveryAttemptsRef.current < 3) {
            recoveryAttemptsRef.current += 1;
            if (data.type === Hls.ErrorTypes.MEDIA_ERROR) {
              hls.recoverMediaError();
            } else {
              hls.startLoad();
            }
          } else if (backupStreamUrl && !useBackupStream) {
            setUseProxyFallback(false);
            setUseBackupStream(true);
          } else {
            setBuffering(false);
            setError("Stream playback error. Tap Retry or try another episode.");
          }
        }
      });

      return () => {
        hls.destroy();
        hlsRef.current = null;
      };
    } else if (video.canPlayType("application/vnd.apple.mpegurl")) {
      video.src = playbackUrl;
      video.load();
      video.play().catch(() => {});
    } else {
      setBuffering(false);
      setError("HLS playback is not supported in this browser.");
    }
  }, [playbackUrl, isDirectCors, useProxyFallback, backupStreamUrl, useBackupStream, reloadKey]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const syncTracks = () => {
      for (let i = 0; i < video.textTracks.length; i++) {
        const track = video.textTracks[i];
        track.mode =
          activeSub !== "Off" && track.label === activeSub
            ? "showing"
            : "disabled";
      }
    };

    syncTracks();
    const timer = setTimeout(syncTracks, 400);
    return () => clearTimeout(timer);
  }, [activeSub, subtitles, playbackUrl]);

  const handleSkip = useCallback(() => {
    if (videoRef.current && skipPrompt) {
      videoRef.current.currentTime = skipPrompt.targetTime;
      setSkipPrompt(null);
    }
  }, [skipPrompt]);

  useEffect(() => {
    if (!skipPrompt) return;
    const onKey = (e: KeyboardEvent) => {
      if (
        e.key.toLowerCase() === "s" &&
        document.activeElement?.tagName !== "INPUT"
      ) {
        e.preventDefault();
        handleSkip();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [skipPrompt, handleSkip]);

  const handleTimeUpdate = () => {
    const video = videoRef.current;
    if (!video || !skipData) return;
    const t = video.currentTime;

    const intro = skipData.op || skipData.intro;
    const outro = skipData.ed || skipData.outro;

    if (
      intro?.startTime !== undefined &&
      intro?.endTime !== undefined &&
      t >= intro.startTime &&
      t < intro.endTime - 1
    ) {
      setSkipPrompt({ label: "Skip Intro", targetTime: intro.endTime });
      return;
    }

    if (
      outro?.startTime !== undefined &&
      outro?.endTime !== undefined &&
      t >= outro.startTime &&
      t < outro.endTime - 1
    ) {
      setSkipPrompt({ label: "Skip Outro", targetTime: outro.endTime });
      return;
    }

    setSkipPrompt(null);
  };

  const handleQualityChange = (levelIdx: number) => {
    setCurrentLevel(levelIdx);
    if (hlsRef.current) {
      hlsRef.current.currentLevel = levelIdx;
    }
  };

  const handleRefreshStream = () => {
    setError(null);
    setBuffering(true);
    setSkipPrompt(null);
    setReloadKey((key) => key + 1);
  };

  return (
    <div className="space-y-3">
        <div className="relative aspect-video w-full overflow-hidden rounded-2xl border border-[#1f2a40] bg-black shadow-2xl">
        <video
          ref={videoRef}
          controls
          playsInline
          crossOrigin="anonymous"
          poster={poster}
          onTimeUpdate={handleTimeUpdate}
          onWaiting={() => setBuffering(true)}
          onPlaying={() => setBuffering(false)}
          onCanPlay={() => setBuffering(false)}
          onEnded={onEnded}
          className="h-full w-full"
        >
          {subtitles.map((sub, i) => (
            <track
              key={`${sub.label}-${i}`}
              kind="subtitles"
              label={sub.label}
              src={
                sub.src.startsWith("/api/proxy")
                  ? sub.src
                  : `/api/proxy?url=${encodeURIComponent(sub.src)}`
              }
              default={sub.label === "English"}
            />
          ))}
        </video>

        {isSwitching && (
          <div className="mw-player-feedback pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-black/60">
            <div className="flex items-center gap-2 rounded-full border border-[#1f2a40] bg-[#07090f]/90 px-4 py-2 text-xs font-semibold text-[#f8fafc]">
              <Loader2 className="h-4 w-4 animate-spin text-[#38bdf8]" />
              <span>Loading episode...</span>
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={handleRefreshStream}
          aria-label="Refresh stream"
          title="Refresh stream"
          className="mw-interactive absolute right-3 top-3 z-20 inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-black/65 px-3 py-2 text-xs font-semibold text-white shadow-lg backdrop-blur transition hover:border-[#38bdf8]/70 hover:bg-black/85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38bdf8]"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>Refresh stream</span>
        </button>

        {buffering && !error && (
          <div className="mw-player-feedback pointer-events-none absolute inset-0 flex items-center justify-center bg-black/40 backdrop-blur-[2px]">
            <div className="flex items-center gap-2.5 rounded-full border border-[#1f2a40] bg-[#07090f]/85 px-4 py-2 text-xs font-semibold text-[#f8fafc] shadow-xl">
              <Loader2 className="h-4 w-4 animate-spin text-[#38bdf8]" />
              <span>Loading stream...</span>
            </div>
          </div>
        )}

        {skipPrompt && (
          <button
            type="button"
            onClick={handleSkip}
            className="mw-interactive mw-pop-in absolute bottom-16 right-4 flex items-center gap-1.5 rounded-full border border-[#38bdf8]/50 bg-[#07090f]/90 px-4 py-2 text-xs font-bold text-[#f8fafc] shadow-lg backdrop-blur transition hover:bg-[#38bdf8] hover:text-[#050811]"
          >
            <FastForward className="h-3.5 w-3.5" />
            {skipPrompt.label}
          </button>
        )}

        {error && (
          <div className="mw-player-feedback absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/85 p-6 text-center text-sm text-[#f8fafc]">
            <p className="text-[#94a3b8]">{error}</p>
            <button
              type="button"
              onClick={() => {
                setError(null);
                setBuffering(true);
                setReloadKey((k) => k + 1);
              }}
              className="mw-interactive inline-flex items-center gap-1.5 rounded-full bg-[#38bdf8] px-4 py-2 text-xs font-bold text-[#050811] transition hover:opacity-90"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Retry Stream
            </button>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#1f2a40] bg-[#0d121d] px-4 py-2.5 text-xs text-[#f8fafc]">
        <div className="flex items-center gap-2">
          <SlidersHorizontal className="h-3.5 w-3.5 text-[#38bdf8]" />
          <span className="text-[#94a3b8]">Quality:</span>
          <select
            value={currentLevel}
            onChange={(e) => handleQualityChange(Number(e.target.value))}
            className="rounded-lg border border-[#1f2a40] bg-[#07090f] px-2.5 py-1 text-xs text-[#f8fafc] outline-none focus:border-[#38bdf8]"
          >
            <option value={-1}>Auto</option>
            {levels.map((lvl) => (
              <option key={lvl.index} value={lvl.index}>
                {lvl.height ? `${lvl.height}p` : `Level ${lvl.index + 1}`}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2">
          <Subtitles className="h-3.5 w-3.5 text-[#38bdf8]" />
          <span className="text-[#94a3b8]">Subtitles:</span>
          <select
            value={activeSub}
            onChange={(e) => setActiveSub(e.target.value)}
            className="rounded-lg border border-[#1f2a40] bg-[#07090f] px-2.5 py-1 text-xs text-[#f8fafc] outline-none focus:border-[#38bdf8]"
          >
            <option value="Off">Off</option>
            {subtitles.map((sub, idx) => (
              <option key={`${sub.label}-${idx}`} value={sub.label}>
                {sub.label}
              </option>
            ))}
          </select>
        </div>
      </div>
    </div>
  );
}
