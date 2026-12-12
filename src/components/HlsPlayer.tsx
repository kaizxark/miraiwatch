"use client";

import {
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type RefObject,
} from "react";
import Hls from "hls.js";
import {
  ChevronDown,
  FastForward,
  Loader2,
  RotateCcw,
} from "lucide-react";
import type { SubtitleTrack, SkipSegment } from "@/lib/anime-api";
import { buildProxyUrl, isProxiedUrl } from "@/lib/proxy-url";

export interface HlsQualityLevel {
  index: number;
  height: number;
}

export interface HlsPlayerController {
  togglePlay: () => void;
  setQualityLevel: (levelIdx: number) => void;
  refreshStream: () => void;
}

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
  mini?: boolean;
  title?: string;
  animeTitle?: string;
  activeSub?: string;
  currentLevel?: number;
  onMinimize?: () => void;
  onExpand?: () => void;
  onLevelsChange?: (levels: HlsQualityLevel[], currentLevel: number) => void;
  onPlaybackChange?: (state: {
    playing: boolean;
    currentTime: number;
    duration: number;
  }) => void;
  onPointerStartMinimizeDrag?: (clientX: number, clientY: number) => void;
  controllerRef?: RefObject<HlsPlayerController | null>;
}

export default function HlsPlayer({
  streamUrl,
  backupStreamUrl,
  subtitles = [],
  poster,
  skipData,
  onEnded,
  isSwitching = false,
  mini = false,
  title,
  animeTitle,
  activeSub = "English",
  currentLevel = -1,
  onMinimize,
  onExpand,
  onLevelsChange,
  onPlaybackChange,
  onPointerStartMinimizeDrag,
  controllerRef,
}: HlsPlayerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const hlsRef = useRef<Hls | null>(null);
  const recoveryAttemptsRef = useRef(0);
  const [buffering, setBuffering] = useState<boolean>(true);
  const [useProxyFallback, setUseProxyFallback] = useState<boolean>(false);
  const [useBackupStream, setUseBackupStream] = useState<boolean>(false);
  const [reloadKey, setReloadKey] = useState<number>(0);
  const [skipPrompt, setSkipPrompt] = useState<{
    label: string;
    targetTime: number;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const onEndedRef = useRef(onEnded);
  const onLevelsChangeRef = useRef(onLevelsChange);
  const onPlaybackChangeRef = useRef(onPlaybackChange);
  const currentLevelRef = useRef(currentLevel);

  useEffect(() => {
    onEndedRef.current = onEnded;
    onLevelsChangeRef.current = onLevelsChange;
    onPlaybackChangeRef.current = onPlaybackChange;
    currentLevelRef.current = currentLevel;
  });

  const activeSource =
    useBackupStream && backupStreamUrl ? backupStreamUrl : streamUrl;
  const isAlreadyProxied = isProxiedUrl(activeSource);
  const isDirectCors =
    activeSource.startsWith("https://stream.animeparadise.moe/") &&
    !useProxyFallback;

  const playbackUrl = activeSource
    ? isAlreadyProxied || isDirectCors
      ? activeSource
      : buildProxyUrl(activeSource)
    : "";

  const handleRefreshStream = useCallback(() => {
    setError(null);
    setBuffering(true);
    setSkipPrompt(null);
    setReloadKey((key) => key + 1);
  }, []);

  useImperativeHandle(
    controllerRef,
    () => ({
      togglePlay: () => {
        const video = videoRef.current;
        if (!video) return;
        if (video.paused) {
          void video.play().catch(() => {});
        } else {
          video.pause();
        }
      },
      setQualityLevel: (levelIdx: number) => {
        if (hlsRef.current) {
          hlsRef.current.currentLevel = levelIdx;
        }
      },
      refreshStream: handleRefreshStream,
    }),
    [handleRefreshStream]
  );

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !playbackUrl) return;

    recoveryAttemptsRef.current = 0;
    const resetTimer = window.setTimeout(() => {
      setError(null);
      setBuffering(true);
      onLevelsChangeRef.current?.([], -1);
    }, 0);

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
        const desired = currentLevelRef.current;
        onLevelsChangeRef.current?.(parsedLevels, desired);
        if (desired >= 0 && desired < parsedLevels.length) {
          hls.currentLevel = desired;
        }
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
        window.clearTimeout(resetTimer);
        hls.destroy();
        hlsRef.current = null;
      };
    }

    if (video.canPlayType("application/vnd.apple.mpegurl")) {
      video.src = playbackUrl;
      video.load();
      video.play().catch(() => {});
      return () => window.clearTimeout(resetTimer);
    }

    const errTimer = window.setTimeout(() => {
      setBuffering(false);
      setError("HLS playback is not supported in this browser.");
    }, 0);
    return () => {
      window.clearTimeout(resetTimer);
      window.clearTimeout(errTimer);
    };
  }, [
    playbackUrl,
    isDirectCors,
    useProxyFallback,
    backupStreamUrl,
    useBackupStream,
    reloadKey,
  ]);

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

  // OS MediaSession metadata & play/pause integration
  useEffect(() => {
    if (typeof navigator === "undefined" || !("mediaSession" in navigator)) {
      return;
    }
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: title || "Episode",
        artist: animeTitle || "MiraiWatch",
        artwork: poster ? [{ src: poster }] : [],
      });
      navigator.mediaSession.setActionHandler("play", () => {
        void videoRef.current?.play().catch(() => {});
      });
      navigator.mediaSession.setActionHandler("pause", () => {
        videoRef.current?.pause();
      });
    } catch {
      // ignore unsupported MediaSession environments
    }
  }, [title, animeTitle, poster]);

  const handleSkip = useCallback(() => {
    if (videoRef.current && skipPrompt) {
      videoRef.current.currentTime = skipPrompt.targetTime;
      setSkipPrompt(null);
    }
  }, [skipPrompt]);

  useEffect(() => {
    if (!skipPrompt || mini) return;
    const onKey = (e: KeyboardEvent) => {
      const tag = document.activeElement?.tagName;
      if (
        e.key.toLowerCase() === "s" &&
        tag !== "INPUT" &&
        tag !== "TEXTAREA"
      ) {
        e.preventDefault();
        handleSkip();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [skipPrompt, handleSkip, mini]);

  const reportPlayback = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    onPlaybackChangeRef.current?.({
      playing: !video.paused && !video.ended,
      currentTime: Number.isFinite(video.currentTime) ? video.currentTime : 0,
      duration: Number.isFinite(video.duration) ? video.duration : 0,
    });
  }, []);

  const handleTimeUpdate = () => {
    reportPlayback();
    const video = videoRef.current;
    if (!video || !skipData || mini) return;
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

  return (
    <div
      className={`relative overflow-hidden bg-black ${
        mini
          ? "h-full w-[136px] sm:w-[152px] shrink-0 cursor-pointer select-none"
          : "h-full w-full rounded-2xl border border-white/[0.14] shadow-2xl"
      }`}
      onClick={mini && onExpand ? onExpand : undefined}
    >
      <video
        ref={videoRef}
        controls={!mini}
        playsInline
        crossOrigin="anonymous"
        poster={poster}
        onTimeUpdate={handleTimeUpdate}
        onPlay={reportPlayback}
        onPause={reportPlayback}
        onLoadedMetadata={reportPlayback}
        onWaiting={() => setBuffering(true)}
        onPlaying={() => {
          setBuffering(false);
          reportPlayback();
        }}
        onCanPlay={() => setBuffering(false)}
        onEnded={() => {
          reportPlayback();
          onEndedRef.current?.();
        }}
        className={`h-full w-full ${
          mini ? "pointer-events-none object-cover" : "object-contain"
        }`}
      >
        {subtitles.map((sub, i) => (
          <track
            key={`${sub.label}-${i}`}
            kind="subtitles"
            label={sub.label}
            src={isProxiedUrl(sub.src) ? sub.src : buildProxyUrl(sub.src)}
            default={sub.label === "English"}
          />
        ))}
      </video>

      {!mini && onPointerStartMinimizeDrag && (
        <div
          onPointerDown={(e) => {
            if (e.button === 0 && (e.target as HTMLElement).closest("button") === null) {
              onPointerStartMinimizeDrag(e.clientX, e.clientY);
            }
          }}
          className="absolute inset-x-0 top-0 z-20 flex h-11 cursor-grab touch-none items-start justify-center bg-gradient-to-b from-black/55 to-transparent pt-2 active:cursor-grabbing pointer-events-auto"
        >
          <span
            aria-hidden="true"
            className="h-1 w-9 rounded-full bg-white/45 transition hover:bg-white/75"
          />
        </div>
      )}

      {!mini && onMinimize && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onMinimize();
          }}
          aria-label="Minimize to miniplayer"
          title="Minimize player"
          className="mw-interactive apple-glass-pill absolute left-3 top-3 z-30 inline-flex items-center gap-1 rounded-full px-2.5 py-2 text-xs font-semibold text-white shadow-lg transition hover:bg-white/20"
        >
          <ChevronDown className="h-4 w-4" />
          <span className="hidden sm:inline">Mini</span>
        </button>
      )}

      {!mini && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            handleRefreshStream();
          }}
          aria-label="Refresh stream"
          title="Refresh stream"
          className="mw-interactive apple-glass-pill absolute right-3 top-3 z-30 inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-xs font-semibold text-white shadow-lg transition hover:bg-white/20"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>Refresh stream</span>
        </button>
      )}

      {isSwitching && (
        <div className="mw-player-feedback pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-black/60">
          <div className="apple-glass-pill flex items-center gap-2 rounded-full px-3 py-1.5 text-[11px] font-semibold text-[#f8fafc]">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-[#7dd3fc]" />
            {!mini && <span>Loading episode...</span>}
          </div>
        </div>
      )}

      {buffering && !error && !isSwitching && (
        <div className="mw-player-feedback pointer-events-none absolute inset-0 flex items-center justify-center bg-black/40 backdrop-blur-[2px]">
          <div className="apple-glass-pill flex items-center gap-2 rounded-full px-3 py-1.5 text-[11px] font-semibold text-[#f8fafc] shadow-xl">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-[#7dd3fc]" />
            {!mini && <span>Loading stream...</span>}
          </div>
        </div>
      )}

      {!mini && skipPrompt && (
        <button
          type="button"
          onClick={handleSkip}
          className="mw-interactive mw-pop-in apple-glass-cta absolute bottom-16 right-4 z-30 flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold shadow-lg transition hover:opacity-95"
        >
          <FastForward className="h-3.5 w-3.5" />
          {skipPrompt.label}
        </button>
      )}

      {error && (
        <div className="mw-player-feedback absolute inset-0 z-30 flex flex-col items-center justify-center gap-2 bg-black/85 p-3 text-center text-xs text-[#f8fafc]">
          {!mini && <p className="text-[#94a3b8]">{error}</p>}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handleRefreshStream();
            }}
            className="mw-interactive inline-flex items-center gap-1.5 rounded-full bg-[#38bdf8] px-3 py-1.5 text-[11px] font-bold text-[#050811] transition hover:opacity-90"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Retry</span>
          </button>
        </div>
      )}
    </div>
  );
}
