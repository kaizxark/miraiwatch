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
  PictureInPicture2,
  RotateCcw,
} from "lucide-react";
import type { SubtitleTrack, SkipSegment } from "@/lib/anime-api";
import { buildProxyUrl, isProxiedUrl } from "@/lib/proxy-url";

type VendorVideoElement = HTMLVideoElement & {
  autoPictureInPicture?: boolean;
  webkitSupportsPresentationMode?: (mode: string) => boolean;
  webkitPresentationMode?: string;
  webkitSetPresentationMode?: (mode: string) => void;
};

type MiraiWindow = Window & {
  MiraiAndroidBridge?: {
    setPlaybackState?: (playing: boolean, width: number, height: number) => void;
    enterPictureInPicture?: () => void;
  };
};

export interface HlsQualityLevel {
  index: number;
  height: number;
}

export interface HlsPlayerController {
  togglePlay: () => void;
  setQualityLevel: (levelIdx: number) => void;
  refreshStream: () => void;
  togglePictureInPicture: () => Promise<void>;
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
  hideChrome?: boolean;
  title?: string;
  animeTitle?: string;
  activeSub?: string;
  currentLevel?: number;
  onMinimize?: () => void;
  onExpand?: () => void;
  onPrevTrack?: () => void;
  onNextTrack?: () => void;
  onLevelsChange?: (levels: HlsQualityLevel[], currentLevel: number) => void;
  onPipStateChange?: (supported: boolean, active: boolean) => void;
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
  hideChrome = false,
  title,
  animeTitle,
  activeSub = "English",
  currentLevel = -1,
  onMinimize,
  onExpand,
  onPrevTrack,
  onNextTrack,
  onLevelsChange,
  onPipStateChange,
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
  const [pipSupported, setPipSupported] = useState<boolean>(false);
  const [pipActive, setPipActive] = useState<boolean>(false);
  const [skipPrompt, setSkipPrompt] = useState<{
    label: string;
    targetTime: number;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const onEndedRef = useRef(onEnded);
  const onLevelsChangeRef = useRef(onLevelsChange);
  const onPlaybackChangeRef = useRef(onPlaybackChange);
  const onPipStateChangeRef = useRef(onPipStateChange);
  const onPrevTrackRef = useRef(onPrevTrack);
  const onNextTrackRef = useRef(onNextTrack);
  const currentLevelRef = useRef(currentLevel);

  useEffect(() => {
    onEndedRef.current = onEnded;
    onLevelsChangeRef.current = onLevelsChange;
    onPlaybackChangeRef.current = onPlaybackChange;
    onPipStateChangeRef.current = onPipStateChange;
    onPrevTrackRef.current = onPrevTrack;
    onNextTrackRef.current = onNextTrack;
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

  const enterOsPip = useCallback(async () => {
    const bridge =
      typeof window !== "undefined"
        ? (window as MiraiWindow).MiraiAndroidBridge
        : undefined;
    if (bridge?.enterPictureInPicture) {
      bridge.enterPictureInPicture();
      return;
    }
    const video = videoRef.current as VendorVideoElement | null;
    if (!video || video.readyState < 1) return;
    try {
      if (
        document.pictureInPictureElement !== video &&
        document.pictureInPictureEnabled &&
        typeof video.requestPictureInPicture === "function" &&
        !video.disablePictureInPicture
      ) {
        await video.requestPictureInPicture();
        return;
      }
      if (
        video.webkitPresentationMode !== "picture-in-picture" &&
        video.webkitSupportsPresentationMode?.("picture-in-picture") &&
        video.webkitSetPresentationMode
      ) {
        video.webkitSetPresentationMode("picture-in-picture");
      }
    } catch {
      // ignore user-gesture / OS PiP restrictions
    }
  }, []);

  const togglePictureInPicture = useCallback(async () => {
    const video = videoRef.current as VendorVideoElement | null;
    if (!video) return;
    try {
      if (document.pictureInPictureElement === video) {
        await document.exitPictureInPicture();
        return;
      }
      if (
        video.webkitPresentationMode === "picture-in-picture" &&
        video.webkitSetPresentationMode
      ) {
        video.webkitSetPresentationMode("inline");
        return;
      }
      await enterOsPip();
    } catch {
      // ignore unsupported PiP transitions
    }
  }, [enterOsPip]);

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
      togglePictureInPicture,
    }),
    [handleRefreshStream, togglePictureInPicture]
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

  // Detect OS Picture-in-Picture support, enable autoPictureInPicture, and listen for PiP events
  useEffect(() => {
    const video = videoRef.current as VendorVideoElement | null;
    if (!video) return;

    video.autoPictureInPicture = true;
    video.setAttribute("autopictureinpicture", "");
    video.setAttribute("webkit-playsinline", "true");
    const hasAndroidBridge =
      typeof window !== "undefined" &&
      Boolean((window as MiraiWindow).MiraiAndroidBridge?.enterPictureInPicture);
    const supported = Boolean(
      hasAndroidBridge ||
        (typeof document !== "undefined" &&
          document.pictureInPictureEnabled &&
          typeof video.requestPictureInPicture === "function") ||
        video.webkitSupportsPresentationMode?.("picture-in-picture")
    );

    const initTimer = window.setTimeout(() => {
      const initialActive =
        document.pictureInPictureElement === video ||
        video.webkitPresentationMode === "picture-in-picture";
      setPipSupported(supported);
      setPipActive(initialActive);
      onPipStateChangeRef.current?.(supported, initialActive);
    }, 0);

    const onEnterPip = () => {
      setPipActive(true);
      onPipStateChangeRef.current?.(supported, true);
    };
    const onLeavePip = () => {
      setPipActive(false);
      onPipStateChangeRef.current?.(supported, false);
    };
    const onWebkitMode = () => {
      const active = video.webkitPresentationMode === "picture-in-picture";
      setPipActive(active);
      onPipStateChangeRef.current?.(supported, active);
    };

    video.addEventListener("enterpictureinpicture", onEnterPip);
    video.addEventListener("leavepictureinpicture", onLeavePip);
    video.addEventListener("webkitpresentationmodechanged", onWebkitMode);

    return () => {
      window.clearTimeout(initTimer);
      video.removeEventListener("enterpictureinpicture", onEnterPip);
      video.removeEventListener("leavepictureinpicture", onLeavePip);
      video.removeEventListener("webkitpresentationmodechanged", onWebkitMode);
    };
  }, [playbackUrl]);

  // Opportunistic OS PiP when user leaves the app / switches to phone home screen
  useEffect(() => {
    const tryAutoPip = () => {
      const video = videoRef.current;
      if (!video || video.paused || video.ended || video.muted) return;
      if (document.visibilityState === "hidden") {
        void enterOsPip();
      }
    };
    const onPageHide = () => {
      const video = videoRef.current;
      if (video && !video.paused && !video.ended && !video.muted) {
        void enterOsPip();
      }
    };

    document.addEventListener("visibilitychange", tryAutoPip);
    window.addEventListener("pagehide", onPageHide);
    return () => {
      document.removeEventListener("visibilitychange", tryAutoPip);
      window.removeEventListener("pagehide", onPageHide);
    };
  }, [enterOsPip]);

  // OS MediaSession metadata, auto-PiP handler, & hardware/lockscreen controls
  useEffect(() => {
    if (typeof navigator === "undefined" || !("mediaSession" in navigator)) {
      return;
    }
    const ms = navigator.mediaSession;
    const setHandler = (
      action: MediaSessionAction,
      handler: MediaSessionActionHandler | null
    ) => {
      try {
        ms.setActionHandler(action, handler);
      } catch {
        // unsupported action in this browser
      }
    };

    try {
      ms.metadata = new MediaMetadata({
        title: title || "Episode",
        artist: animeTitle || "MiraiWatch",
        artwork: poster ? [{ src: poster }] : [],
      });
    } catch {
      // ignore unsupported metadata
    }

    setHandler("play", () => {
      void videoRef.current?.play().catch(() => {});
    });
    setHandler("pause", () => {
      videoRef.current?.pause();
    });
    setHandler("seekbackward", (details) => {
      const video = videoRef.current;
      if (!video) return;
      video.currentTime = Math.max(0, video.currentTime - (details.seekOffset || 10));
    });
    setHandler("seekforward", (details) => {
      const video = videoRef.current;
      if (!video) return;
      const limit = Number.isFinite(video.duration) ? video.duration : Infinity;
      video.currentTime = Math.min(limit, video.currentTime + (details.seekOffset || 10));
    });
    setHandler("seekto", (details) => {
      const video = videoRef.current;
      if (video && typeof details.seekTime === "number") {
        video.currentTime = details.seekTime;
      }
    });
    setHandler("enterpictureinpicture" as MediaSessionAction, () => {
      void enterOsPip();
    });
    setHandler("previoustrack", () => {
      onPrevTrackRef.current?.();
    });
    setHandler("nexttrack", () => {
      onNextTrackRef.current?.();
    });
  }, [title, animeTitle, poster, enterOsPip]);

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
    const playing = !video.paused && !video.ended;
    const currentTime = Number.isFinite(video.currentTime) ? video.currentTime : 0;
    const duration = Number.isFinite(video.duration) ? video.duration : 0;

    if (typeof navigator !== "undefined" && "mediaSession" in navigator) {
      try {
        navigator.mediaSession.playbackState = playing ? "playing" : "paused";
        if (duration > 0 && currentTime >= 0 && currentTime <= duration) {
          navigator.mediaSession.setPositionState({
            duration,
            playbackRate: video.playbackRate || 1,
            position: currentTime,
          });
        }
      } catch {
        // ignore unsupported setPositionState
      }
    }

    if (typeof window !== "undefined") {
      (window as MiraiWindow).MiraiAndroidBridge?.setPlaybackState?.(
        playing,
        video.videoWidth || 16,
        video.videoHeight || 9
      );
    }

    onPlaybackChangeRef.current?.({
      playing,
      currentTime,
      duration,
    });
  }, []);

  useEffect(() => {
    return () => {
      if (typeof window !== "undefined") {
        (window as MiraiWindow).MiraiAndroidBridge?.setPlaybackState?.(
          false,
          16,
          9
        );
      }
    };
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
        controls={!mini && !hideChrome}
        playsInline
        disablePictureInPicture={false}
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

      {!mini && !hideChrome && onPointerStartMinimizeDrag && (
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

      {!mini && !hideChrome && onMinimize && (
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

      {!mini && !hideChrome && (
        <div className="absolute right-3 top-3 z-30 flex items-center gap-1.5">
          {pipSupported && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                void togglePictureInPicture();
              }}
              aria-label={pipActive ? "Exit Picture-in-Picture" : "Pop out Picture-in-Picture"}
              title="Float video over home screen & other apps (PiP)"
              className={`mw-interactive inline-flex items-center gap-1.5 rounded-full px-2.5 sm:px-3 py-2 text-xs font-semibold text-white shadow-lg transition ${
                pipActive
                  ? "apple-glass-pill-active"
                  : "apple-glass-pill hover:bg-white/20"
              }`}
            >
              <PictureInPicture2 className="h-3.5 w-3.5 text-[#7dd3fc]" />
              <span className="hidden sm:inline">
                {pipActive ? "In PiP" : "Pop out"}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handleRefreshStream();
            }}
            aria-label="Refresh stream"
            title="Refresh stream"
            className="mw-interactive apple-glass-pill inline-flex items-center gap-1.5 rounded-full px-2.5 sm:px-3 py-2 text-xs font-semibold text-white shadow-lg transition hover:bg-white/20"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Refresh stream</span>
          </button>
        </div>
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

      {!mini && !hideChrome && skipPrompt && (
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
