"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import { Maximize2, Pause, PictureInPicture2, Play, X } from "lucide-react";
import HlsPlayer, {
  type HlsPlayerController,
  type HlsQualityLevel,
} from "@/components/HlsPlayer";
import type { EpisodeStreamPayload } from "@/lib/anime-api";
import {
  getCachedStream,
  prefetchEpisodeStream,
  setCachedStream,
} from "@/lib/client-anime-cache";
import { recordWatchHistory, type HistoryItem } from "@/lib/supabase/history";

export type PlayerMode = "expanded" | "mini" | "closed";

interface PlayerSession {
  data: EpisodeStreamPayload;
  slug: string;
}

interface GlobalPlayerContextValue {
  session: PlayerSession | null;
  mode: PlayerMode;
  visualMode: PlayerMode;
  autoNext: boolean;
  setAutoNext: React.Dispatch<React.SetStateAction<boolean>>;
  isSwitchingEpisode: boolean;
  switchError: string | null;
  levels: HlsQualityLevel[];
  currentLevel: number;
  activeSub: string;
  pipSupported: boolean;
  pipActive: boolean;
  setQualityLevel: (levelIdx: number) => void;
  setActiveSub: (subLabel: string) => void;
  togglePictureInPicture: () => void;
  openWatchSession: (data: EpisodeStreamPayload, slug: string) => void;
  switchEpisode: (uid: string) => Promise<void>;
  minimizePlayer: () => void;
  expandPlayer: () => void;
  closePlayer: () => void;
}

const GlobalPlayerContext = createContext<GlobalPlayerContextValue | null>(null);

function computeMiniRect() {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const isMobile = vw < 640;
  const width = isMobile ? Math.min(vw - 24, 440) : 392;
  const height = isMobile ? 78 : 84;
  const left = isMobile
    ? Math.round((vw - width) / 2)
    : Math.max(16, vw - width - 20);
  const top = Math.max(64, vh - height - (isMobile ? 80 : 84));
  return { left, top, width, height };
}

export function GlobalPlayerProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname() || "/";
  const router = useRouter();

  const [session, setSession] = useState<PlayerSession | null>(null);
  const [mode, setMode] = useState<PlayerMode>("closed");
  const [autoNext, setAutoNext] = useState<boolean>(true);
  const [isSwitchingEpisode, setIsSwitchingEpisode] = useState<boolean>(false);
  const [switchError, setSwitchError] = useState<string | null>(null);
  const [levels, setLevels] = useState<HlsQualityLevel[]>([]);
  const [currentLevel, setCurrentLevel] = useState<number>(-1);
  const [activeSub, setActiveSub] = useState<string>("English");
  const [pipSupported, setPipSupported] = useState<boolean>(false);
  const [pipActive, setPipActive] = useState<boolean>(false);

  const controllerRef = useRef<HlsPlayerController | null>(null);
  const switchControllerRef = useRef<AbortController | null>(null);
  const lastNonWatchUrlRef = useRef<string>("");
  const prevPathnameRef = useRef<string>(pathname);
  const minimizedFromWatchRef = useRef<boolean>(false);

  const isOnWatchPage = pathname.startsWith("/watch/");
  const visualMode: PlayerMode =
    !session || mode === "closed"
      ? "closed"
      : mode === "expanded" && isOnWatchPage
        ? "expanded"
        : "mini";

  // Track last browse URL and auto-minimize when navigating away from /watch/
  useEffect(() => {
    const prevPath = prevPathnameRef.current;
    prevPathnameRef.current = pathname;

    if (!pathname.startsWith("/watch/")) {
      const search = typeof window !== "undefined" ? window.location.search : "";
      lastNonWatchUrlRef.current = `${pathname}${search}`;
      minimizedFromWatchRef.current = false;

      if (prevPath.startsWith("/watch/") && session && mode === "expanded") {
        const timer = window.setTimeout(() => {
          setMode("mini");
        }, 0);
        return () => window.clearTimeout(timer);
      }
    }
  }, [pathname, session, mode]);

  useEffect(() => () => switchControllerRef.current?.abort(), []);

  // Persist watch history & client stream cache whenever session updates
  useEffect(() => {
    if (!session) return;
    const { episode, animeData } = session.data;
    const effectiveSlug = session.slug || animeData?.link || "";
    setCachedStream(episode.origin, episode.uid, session.data);

    const entry: HistoryItem = {
      slug: effectiveSlug,
      origin: episode.origin,
      uid: episode.uid,
      episodeNumber: episode.number,
      animeTitle: animeData?.title || "Anime",
      poster: animeData?.posterImage?.large || episode.image,
      updatedAt: Date.now(),
    };
    recordWatchHistory(entry).catch(() => {});
  }, [session]);

  // Preload next episode seamlessly in background
  useEffect(() => {
    if (!session) return;
    const { episode, episodeList, animeData } = session.data;
    const effectiveSlug = session.slug || animeData?.link || "";
    const rawIdx = episodeList.findIndex((e) => e.uid === episode.uid);
    const currentIdx =
      rawIdx >= 0
        ? rawIdx
        : episodeList.findIndex(
            (e) => String(e.number).trim() === String(episode.number).trim()
          );
    const nextEp =
      currentIdx >= 0 && currentIdx < episodeList.length - 1
        ? episodeList[currentIdx + 1]
        : null;
    if (!nextEp) return;

    const timer = window.setTimeout(() => {
      void prefetchEpisodeStream(nextEp.uid, episode.origin, {
        slug: effectiveSlug,
        epNumber: nextEp.number,
      });
    }, 2000);
    return () => window.clearTimeout(timer);
  }, [session]);

  const openWatchSession = useCallback(
    (incomingData: EpisodeStreamPayload, incomingSlug: string) => {
      const effectiveSlug = incomingSlug || incomingData.animeData?.link || "";
      setCachedStream(
        incomingData.episode.origin,
        incomingData.episode.uid,
        incomingData
      );

      setSession((prev) => {
        if (
          prev &&
          prev.data.episode.uid === incomingData.episode.uid &&
          prev.data.episode.origin === incomingData.episode.origin
        ) {
          if (effectiveSlug && prev.slug !== effectiveSlug) {
            return { data: prev.data, slug: effectiveSlug };
          }
          return prev;
        }
        minimizedFromWatchRef.current = false;
        setSwitchError(null);
        setCurrentLevel(-1);
        setActiveSub("English");
        return { data: incomingData, slug: effectiveSlug };
      });

      if (!minimizedFromWatchRef.current) {
        setMode("expanded");
      }
    },
    []
  );

  const minimizePlayer = useCallback(() => {
    if (!session) return;
    minimizedFromWatchRef.current = true;
    setMode("mini");

    if (pathname.startsWith("/watch/")) {
      const fallback = session.slug
        ? `/anime/${encodeURIComponent(session.slug)}`
        : "/";
      const target =
        lastNonWatchUrlRef.current &&
        !lastNonWatchUrlRef.current.startsWith("/watch/")
          ? lastNonWatchUrlRef.current
          : fallback;
      router.push(target);
    }
  }, [session, pathname, router]);

  const expandPlayer = useCallback(() => {
    if (!session) return;
    minimizedFromWatchRef.current = false;
    setMode("expanded");

    const { episode } = session.data;
    const effectiveSlug = session.slug || session.data.animeData?.link || "";
    const params = new URLSearchParams({ origin: episode.origin });
    if (effectiveSlug) params.set("slug", effectiveSlug);
    const watchHref = `/watch/${encodeURIComponent(episode.uid)}?${params.toString()}`;

    if (!pathname.startsWith("/watch/")) {
      router.push(watchHref);
    }
  }, [session, pathname, router]);

  const closePlayer = useCallback(() => {
    switchControllerRef.current?.abort();
    minimizedFromWatchRef.current = false;
    setIsSwitchingEpisode(false);
    setSwitchError(null);
    setMode("closed");
    setSession(null);
  }, []);

  const switchEpisode = useCallback(
    async (uid: string) => {
      if (!session) return;
      const { episode, episodeList, animeData } = session.data;
      const effectiveSlug = session.slug || animeData?.link || "";
      if (uid === episode.uid || isSwitchingEpisode) return;

      const applyEpisode = (nextData: EpisodeStreamPayload) => {
        setSwitchError(null);
        setCurrentLevel(-1);
        setActiveSub("English");
        setCachedStream(nextData.episode.origin, nextData.episode.uid, nextData);
        setSession({ data: nextData, slug: effectiveSlug });

        if (typeof window !== "undefined" && pathname.startsWith("/watch/")) {
          const nextHref = `/watch/${encodeURIComponent(nextData.episode.uid)}?origin=${encodeURIComponent(nextData.episode.origin)}&slug=${encodeURIComponent(effectiveSlug)}`;
          window.history.replaceState(null, "", nextHref);
        }
      };

      const cached = getCachedStream(episode.origin, uid);
      if (cached?.episode?.streamUrl) {
        applyEpisode(cached);
        return;
      }

      switchControllerRef.current?.abort();
      const controller = new AbortController();
      switchControllerRef.current = controller;
      setIsSwitchingEpisode(true);
      setSwitchError(null);

      try {
        const targetEp = episodeList.find((e) => e.uid === uid);
        const params = new URLSearchParams({ origin: episode.origin });
        if (effectiveSlug) params.set("slug", effectiveSlug);
        if (targetEp?.number) params.set("ep", targetEp.number);
        const response = await fetch(
          `/api/watch/${encodeURIComponent(uid)}?${params.toString()}`,
          { cache: "no-store", signal: controller.signal }
        );
        if (!response.ok) {
          throw new Error("This episode could not be loaded.");
        }
        const nextData = (await response.json()) as EpisodeStreamPayload;
        if (!nextData?.episode?.streamUrl) {
          throw new Error("This episode has no playable stream.");
        }
        if (controller.signal.aborted) return;
        applyEpisode(nextData);
      } catch (err) {
        if ((err as { name?: string })?.name !== "AbortError") {
          setSwitchError(
            "Could not load that episode. Your current stream is still available."
          );
        }
      } finally {
        if (switchControllerRef.current === controller) {
          switchControllerRef.current = null;
          setIsSwitchingEpisode(false);
        }
      }
    },
    [session, isSwitchingEpisode, pathname]
  );

  const handleEnded = useCallback(() => {
    if (!autoNext || !session) return;
    const { episode, episodeList } = session.data;
    const rawIdx = episodeList.findIndex((e) => e.uid === episode.uid);
    const currentIdx =
      rawIdx >= 0
        ? rawIdx
        : episodeList.findIndex(
            (e) => String(e.number).trim() === String(episode.number).trim()
          );
    const nextEp =
      currentIdx >= 0 && currentIdx < episodeList.length - 1
        ? episodeList[currentIdx + 1]
        : null;
    if (nextEp) {
      void switchEpisode(nextEp.uid);
    }
  }, [autoNext, session, switchEpisode]);

  const setQualityLevel = useCallback((levelIdx: number) => {
    setCurrentLevel(levelIdx);
    controllerRef.current?.setQualityLevel(levelIdx);
  }, []);

  const handleLevelsChange = useCallback(
    (nextLevels: HlsQualityLevel[], levelIdx: number) => {
      setLevels(nextLevels);
      setCurrentLevel(levelIdx);
    },
    []
  );

  const handlePipStateChange = useCallback((supported: boolean, active: boolean) => {
    setPipSupported(supported);
    setPipActive(active);
  }, []);

  const togglePictureInPicture = useCallback(() => {
    void controllerRef.current?.togglePictureInPicture();
  }, []);

  const handlePrevTrack = useCallback(() => {
    if (!session) return;
    const { episode, episodeList } = session.data;
    const rawIdx = episodeList.findIndex((e) => e.uid === episode.uid);
    const currentIdx =
      rawIdx >= 0
        ? rawIdx
        : episodeList.findIndex(
            (e) => String(e.number).trim() === String(episode.number).trim()
          );
    const prevEp = currentIdx > 0 ? episodeList[currentIdx - 1] : null;
    if (prevEp) {
      void switchEpisode(prevEp.uid);
    }
  }, [session, switchEpisode]);

  const handleNextTrack = useCallback(() => {
    if (!session) return;
    const { episode, episodeList } = session.data;
    const rawIdx = episodeList.findIndex((e) => e.uid === episode.uid);
    const currentIdx =
      rawIdx >= 0
        ? rawIdx
        : episodeList.findIndex(
            (e) => String(e.number).trim() === String(episode.number).trim()
          );
    const nextEp =
      currentIdx >= 0 && currentIdx < episodeList.length - 1
        ? episodeList[currentIdx + 1]
        : null;
    if (nextEp) {
      void switchEpisode(nextEp.uid);
    }
  }, [session, switchEpisode]);

  return (
    <GlobalPlayerContext.Provider
      value={{
        session,
        mode,
        visualMode,
        autoNext,
        setAutoNext,
        isSwitchingEpisode,
        switchError,
        levels,
        currentLevel,
        activeSub,
        pipSupported,
        pipActive,
        setQualityLevel,
        setActiveSub,
        togglePictureInPicture,
        openWatchSession,
        switchEpisode,
        minimizePlayer,
        expandPlayer,
        closePlayer,
      }}
    >
      {children}
      {session && visualMode !== "closed" && (
        <PersistentPlayerOverlay
          session={session}
          visualMode={visualMode}
          isSwitchingEpisode={isSwitchingEpisode}
          activeSub={activeSub}
          currentLevel={currentLevel}
          pipSupported={pipSupported}
          controllerRef={controllerRef}
          onEnded={handleEnded}
          onMinimize={minimizePlayer}
          onExpand={expandPlayer}
          onClose={closePlayer}
          onPrevTrack={handlePrevTrack}
          onNextTrack={handleNextTrack}
          onLevelsChange={handleLevelsChange}
          onPipStateChange={handlePipStateChange}
          onTogglePip={togglePictureInPicture}
        />
      )}
    </GlobalPlayerContext.Provider>
  );
}

export function useGlobalPlayer() {
  const ctx = useContext(GlobalPlayerContext);
  if (!ctx) {
    throw new Error("useGlobalPlayer must be used within GlobalPlayerProvider");
  }
  return ctx;
}

interface OverlayProps {
  session: PlayerSession;
  visualMode: "expanded" | "mini";
  isSwitchingEpisode: boolean;
  activeSub: string;
  currentLevel: number;
  pipSupported: boolean;
  controllerRef: React.RefObject<HlsPlayerController | null>;
  onEnded: () => void;
  onMinimize: () => void;
  onExpand: () => void;
  onClose: () => void;
  onPrevTrack: () => void;
  onNextTrack: () => void;
  onLevelsChange: (levels: HlsQualityLevel[], levelIdx: number) => void;
  onPipStateChange: (supported: boolean, active: boolean) => void;
  onTogglePip: () => void;
}

function PersistentPlayerOverlay({
  session,
  visualMode,
  isSwitchingEpisode,
  activeSub,
  currentLevel,
  pipSupported,
  controllerRef,
  onEnded,
  onMinimize,
  onExpand,
  onClose,
  onPrevTrack,
  onNextTrack,
  onLevelsChange,
  onPipStateChange,
  onTogglePip,
}: OverlayProps) {
  const [playback, setPlayback] = useState<{
    playing: boolean;
    currentTime: number;
    duration: number;
  }>({ playing: false, currentTime: 0, duration: 0 });
  const [nativeAndroidPip, setNativeAndroidPip] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef(false);
  const suppressMiniClickRef = useRef(false);
  const animateTimerRef = useRef<number | null>(null);
  const prevVisualModeRef = useRef<string>(visualMode);

  useEffect(() => {
    const win = window as Window & {
      __mwSetNativePip?: (active: boolean) => void;
    };
    win.__mwSetNativePip = (active: boolean) => {
      const next = Boolean(active);
      setNativeAndroidPip(next);
      document.documentElement.classList.toggle("mw-native-pip", next);
    };
    return () => {
      delete win.__mwSetNativePip;
      document.documentElement.classList.remove("mw-native-pip");
    };
  }, []);

  const applyBoxGeometry = useCallback(
    (rect: { left: number; top: number; width: number; height: number }) => {
      const box = boxRef.current;
      if (!box) return;
      box.style.left = `${Math.round(rect.left)}px`;
      box.style.top = `${Math.round(rect.top)}px`;
      box.style.width = `${Math.round(rect.width)}px`;
      box.style.height = `${Math.round(rect.height)}px`;
      box.style.visibility = "visible";
    },
    []
  );

  // Sync box position with #mw-watch-player-slot (expanded) or miniplayer corner
  useLayoutEffect(() => {
    const modeChanged = prevVisualModeRef.current !== visualMode;
    prevVisualModeRef.current = visualMode;

    const box = boxRef.current;
    if (!box) return;

    if (nativeAndroidPip) {
      box.style.transition = "none";
      box.style.transform = "";
      applyBoxGeometry({
        left: 0,
        top: 0,
        width: window.innerWidth,
        height: window.innerHeight,
      });
      const onPipResize = () => {
        applyBoxGeometry({
          left: 0,
          top: 0,
          width: window.innerWidth,
          height: window.innerHeight,
        });
      };
      window.addEventListener("resize", onPipResize);
      return () => window.removeEventListener("resize", onPipResize);
    }

    if (modeChanged) {
      box.style.transition =
        "left 280ms cubic-bezier(0.22,1,0.36,1), top 280ms cubic-bezier(0.22,1,0.36,1), width 280ms cubic-bezier(0.22,1,0.36,1), height 280ms cubic-bezier(0.22,1,0.36,1), transform 280ms cubic-bezier(0.22,1,0.36,1), opacity 220ms ease, border-radius 280ms ease";
      if (animateTimerRef.current !== null) {
        window.clearTimeout(animateTimerRef.current);
      }
      animateTimerRef.current = window.setTimeout(() => {
        if (boxRef.current && !draggingRef.current) {
          boxRef.current.style.transition = "none";
        }
      }, 300);
    }

    if (visualMode === "mini") {
      const syncMini = () => {
        if (!draggingRef.current) {
          applyBoxGeometry(computeMiniRect());
        }
      };
      syncMini();
      window.addEventListener("resize", syncMini);
      window.visualViewport?.addEventListener("resize", syncMini);
      return () => {
        window.removeEventListener("resize", syncMini);
        window.visualViewport?.removeEventListener("resize", syncMini);
      };
    }

    let ro: ResizeObserver | null = null;
    let mo: MutationObserver | null = null;
    let rafId: number | null = null;

    const syncExpanded = () => {
      if (draggingRef.current) return;
      const slot = document.getElementById("mw-watch-player-slot");
      if (!slot) {
        applyBoxGeometry(computeMiniRect());
        return;
      }
      const rect = slot.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        applyBoxGeometry(rect);
      }
    };

    const attachSlot = () => {
      const slot = document.getElementById("mw-watch-player-slot");
      if (!slot) return false;
      syncExpanded();
      ro?.disconnect();
      ro = new ResizeObserver(syncExpanded);
      ro.observe(slot);
      return true;
    };

    if (!attachSlot()) {
      syncExpanded();
      mo = new MutationObserver(() => {
        if (attachSlot()) {
          mo?.disconnect();
          mo = null;
        }
      });
      mo.observe(document.body, { childList: true, subtree: true });
      rafId = window.requestAnimationFrame(syncExpanded);
    }

    window.addEventListener("scroll", syncExpanded, { passive: true });
    window.addEventListener("resize", syncExpanded);
    window.visualViewport?.addEventListener("resize", syncExpanded);

    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      ro?.disconnect();
      mo?.disconnect();
      window.removeEventListener("scroll", syncExpanded);
      window.removeEventListener("resize", syncExpanded);
      window.visualViewport?.removeEventListener("resize", syncExpanded);
    };
  }, [visualMode, nativeAndroidPip, applyBoxGeometry, session.data.episode.uid]);

  // Expanded mode swipe-down touch gesture (slides video smoothly down to miniplayer)
  useEffect(() => {
    const box = boxRef.current;
    if (!box || visualMode !== "expanded") return;

    let startX = 0;
    let startY = 0;
    let localY = 0;
    let startTime = 0;
    let active = false;
    let locked = false;

    const resetTransform = (animate = true) => {
      draggingRef.current = false;
      if (!box) return;
      box.style.transition = animate
        ? "transform 220ms cubic-bezier(0.22,1,0.36,1), border-radius 220ms ease"
        : "none";
      box.style.transform = "";
      box.style.borderRadius = "";
      if (animate) {
        window.setTimeout(() => {
          if (boxRef.current && !draggingRef.current) {
            boxRef.current.style.transition = "none";
          }
        }, 230);
      }
    };

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) return;
      const t = e.touches[0];
      const rect = box.getBoundingClientRect();
      // Keep bottom native <video> controls untagged for scrubbing/fullscreen
      if (t.clientY > rect.bottom - 56) return;
      startX = t.clientX;
      startY = t.clientY;
      localY = t.clientY - rect.top;
      startTime = Date.now();
      active = true;
      locked = false;
    };

    const onTouchMove = (e: TouchEvent) => {
      if (!active || e.touches.length !== 1) return;
      const t = e.touches[0];
      const dx = t.clientX - startX;
      const dy = t.clientY - startY;

      if (!locked) {
        if (Math.hypot(dx, dy) < 10) return;
        const canDragFromHere = localY <= 72 || window.scrollY <= 8;
        if (dy > 0 && dy > Math.abs(dx) * 1.15 && canDragFromHere) {
          locked = true;
          draggingRef.current = true;
          box.style.transition = "none";
          box.style.transformOrigin = "center top";
        } else {
          active = false;
          return;
        }
      }

      if (locked) {
        e.preventDefault();
        const progress = Math.min(1, Math.max(0, dy / 220));
        const scale = 1 - progress * 0.42;
        box.style.transform = `translate3d(${Math.round(dx * 0.14)}px, ${Math.round(dy)}px, 0) scale(${scale.toFixed(3)})`;
        box.style.borderRadius = `${Math.round(16 + progress * 8)}px`;
      }
    };

    const onTouchEnd = (e: TouchEvent) => {
      if (!active) return;
      active = false;
      if (!locked) return;
      locked = false;
      const t = e.changedTouches[0];
      const dy = t ? t.clientY - startY : 0;
      const vy = dy / Math.max(1, Date.now() - startTime);

      if (dy > 75 || vy > 0.42) {
        resetTransform(false);
        onMinimize();
      } else {
        resetTransform(true);
      }
    };

    box.addEventListener("touchstart", onTouchStart, { passive: true });
    box.addEventListener("touchmove", onTouchMove, { passive: false });
    box.addEventListener("touchend", onTouchEnd, { passive: true });
    box.addEventListener("touchcancel", onTouchEnd, { passive: true });
    return () => {
      box.removeEventListener("touchstart", onTouchStart);
      box.removeEventListener("touchmove", onTouchMove);
      box.removeEventListener("touchend", onTouchEnd);
      box.removeEventListener("touchcancel", onTouchEnd);
    };
  }, [visualMode, onMinimize]);

  // Desktop pointer drag on top handle strip
  const handlePointerStartMinimizeDrag = useCallback(
    (startX: number, startY: number) => {
      const box = boxRef.current;
      if (!box || visualMode !== "expanded") return;

      const startTime = Date.now();
      let locked = false;

      const onMove = (ev: PointerEvent) => {
        const dx = ev.clientX - startX;
        const dy = ev.clientY - startY;
        if (!locked) {
          if (Math.hypot(dx, dy) < 6) return;
          if (dy > 0) {
            locked = true;
            draggingRef.current = true;
            box.style.transition = "none";
            box.style.transformOrigin = "center top";
          } else {
            return;
          }
        }
        const progress = Math.min(1, Math.max(0, dy / 220));
        const scale = 1 - progress * 0.42;
        box.style.transform = `translate3d(${Math.round(dx * 0.14)}px, ${Math.round(dy)}px, 0) scale(${scale.toFixed(3)})`;
      };

      const onUp = (ev: PointerEvent) => {
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
        window.removeEventListener("pointercancel", onUp);
        draggingRef.current = false;
        const dy = ev.clientY - startY;
        const vy = dy / Math.max(1, Date.now() - startTime);
        if (locked && (dy > 75 || vy > 0.42)) {
          box.style.transition = "none";
          box.style.transform = "";
          onMinimize();
        } else if (locked) {
          box.style.transition = "transform 220ms cubic-bezier(0.22,1,0.36,1)";
          box.style.transform = "";
          window.setTimeout(() => {
            if (boxRef.current && !draggingRef.current) {
              boxRef.current.style.transition = "none";
            }
          }, 230);
        }
      };

      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
      window.addEventListener("pointercancel", onUp);
    },
    [visualMode, onMinimize]
  );

  // Miniplayer swipe-up (expand) or swipe-down/sideways (dismiss)
  useEffect(() => {
    const box = boxRef.current;
    if (!box || visualMode !== "mini") return;

    let startX = 0;
    let startY = 0;
    let startTime = 0;
    let active = false;
    let moved = false;

    const resetMiniStyle = (animate = true) => {
      draggingRef.current = false;
      box.style.transition = animate
        ? "transform 200ms cubic-bezier(0.22,1,0.36,1), opacity 200ms ease"
        : "none";
      box.style.transform = "";
      box.style.opacity = "";
      if (animate) {
        window.setTimeout(() => {
          if (boxRef.current && !draggingRef.current) {
            boxRef.current.style.transition = "none";
          }
        }, 210);
      }
    };

    const onStart = (clientX: number, clientY: number, target: EventTarget | null) => {
      if ((target as HTMLElement | null)?.closest("button")) return;
      startX = clientX;
      startY = clientY;
      startTime = Date.now();
      active = true;
      moved = false;
      suppressMiniClickRef.current = false;
    };

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) return;
      onStart(e.touches[0].clientX, e.touches[0].clientY, e.target);
    };

    const onTouchMove = (e: TouchEvent) => {
      if (!active || e.touches.length !== 1) return;
      const t = e.touches[0];
      const dx = t.clientX - startX;
      const dy = t.clientY - startY;
      if (!moved && Math.hypot(dx, dy) > 8) {
        moved = true;
        suppressMiniClickRef.current = true;
        draggingRef.current = true;
        box.style.transition = "none";
      }
      if (!moved) return;
      e.preventDefault();
      box.style.transform = `translate3d(${Math.round(dx)}px, ${Math.round(dy)}px, 0)`;
      if (dy > 0 || Math.abs(dx) > Math.abs(dy)) {
        const dismissDist = Math.max(Math.abs(dx), dy);
        box.style.opacity = String(Math.max(0.35, 1 - dismissDist / 240));
      } else {
        box.style.opacity = "1";
      }
    };

    const onTouchEnd = (e: TouchEvent) => {
      if (!active) return;
      active = false;
      if (!moved) return;
      const t = e.changedTouches[0];
      const dx = t ? t.clientX - startX : 0;
      const dy = t ? t.clientY - startY : 0;
      const elapsed = Math.max(1, Date.now() - startTime);
      const vx = dx / elapsed;
      const vy = dy / elapsed;

      if (dy < -42 || vy < -0.45) {
        resetMiniStyle(false);
        onExpand();
      } else if (dy > 42 || Math.abs(dx) > 90 || vy > 0.45 || Math.abs(vx) > 0.55) {
        resetMiniStyle(false);
        onClose();
      } else {
        resetMiniStyle(true);
      }
      window.setTimeout(() => {
        suppressMiniClickRef.current = false;
      }, 60);
    };

    box.addEventListener("touchstart", onTouchStart, { passive: true });
    box.addEventListener("touchmove", onTouchMove, { passive: false });
    box.addEventListener("touchend", onTouchEnd, { passive: true });
    box.addEventListener("touchcancel", onTouchEnd, { passive: true });
    return () => {
      box.removeEventListener("touchstart", onTouchStart);
      box.removeEventListener("touchmove", onTouchMove);
      box.removeEventListener("touchend", onTouchEnd);
      box.removeEventListener("touchcancel", onTouchEnd);
    };
  }, [visualMode, onExpand, onClose]);

  const { episode, animeData } = session.data;
  const animeTitle = animeData?.title || "MiraiWatch";
  const progressPct =
    playback.duration > 0
      ? Math.min(100, Math.max(0, (playback.currentTime / playback.duration) * 100))
      : 0;
  const isMini = visualMode === "mini" && !nativeAndroidPip;

  const handleMiniExpandClick = () => {
    if (suppressMiniClickRef.current) return;
    onExpand();
  };

  return (
    <div
      ref={boxRef}
      role={isMini ? "region" : undefined}
      aria-label={isMini ? "Miniplayer" : undefined}
      style={{ visibility: "hidden" }}
      className={`fixed overflow-hidden ${
        nativeAndroidPip
          ? "z-[9999] bg-black rounded-none"
          : isMini
            ? "z-40 apple-glass-elevated rounded-2xl shadow-[0_22px_55px_rgba(0,0,0,0.72)] ring-1 ring-white/15"
            : "z-40 rounded-2xl"
      }`}
    >
      <div className="relative flex h-full w-full items-stretch">
        <HlsPlayer
          key={episode.uid}
          streamUrl={episode.streamUrl}
          backupStreamUrl={episode.backupStreamUrl}
          subtitles={episode.subtitles}
          poster={episode.image}
          skipData={episode.skipData}
          onEnded={onEnded}
          isSwitching={isSwitchingEpisode}
          mini={isMini}
          hideChrome={nativeAndroidPip}
          title={`EP ${episode.number}${episode.title ? ` · ${episode.title}` : ""}`}
          animeTitle={animeTitle}
          activeSub={activeSub}
          currentLevel={currentLevel}
          onMinimize={onMinimize}
          onExpand={handleMiniExpandClick}
          onPrevTrack={onPrevTrack}
          onNextTrack={onNextTrack}
          onLevelsChange={onLevelsChange}
          onPipStateChange={onPipStateChange}
          onPlaybackChange={setPlayback}
          onPointerStartMinimizeDrag={handlePointerStartMinimizeDrag}
          controllerRef={controllerRef}
        />

        {isMini && (
          <div className="flex flex-1 min-w-0 items-center justify-between gap-2 px-3 py-2">
            <button
              type="button"
              onClick={handleMiniExpandClick}
              className="flex-1 min-w-0 text-left focus:outline-none"
              aria-label={`Expand ${animeTitle} Episode ${episode.number}`}
            >
              <p className="truncate text-xs font-semibold text-[#f8fafc]">
                {animeTitle}
              </p>
              <p className="mt-0.5 truncate text-[11px] text-white/60">
                <span className="font-mono text-[#7dd3fc]">
                  EP {episode.number}
                </span>
                {episode.title ? ` · ${episode.title}` : ""}
              </p>
            </button>

            <div className="flex items-center gap-0.5 shrink-0">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  controllerRef.current?.togglePlay();
                }}
                aria-label={playback.playing ? "Pause video" : "Play video"}
                className="mw-interactive flex h-9 w-9 items-center justify-center rounded-full text-white/90 transition hover:bg-white/[0.14]"
              >
                {playback.playing ? (
                  <Pause className="h-4 w-4 fill-current" />
                ) : (
                  <Play className="h-4 w-4 fill-current translate-x-[1px]" />
                )}
              </button>

              {pipSupported && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onTogglePip();
                  }}
                  aria-label="Float over home screen (PiP)"
                  title="Float video over home screen & other apps"
                  className="mw-interactive flex h-9 w-9 items-center justify-center rounded-full text-[#7dd3fc] transition hover:bg-white/[0.14]"
                >
                  <PictureInPicture2 className="h-4 w-4" />
                </button>
              )}

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleMiniExpandClick();
                }}
                aria-label="Expand miniplayer"
                className="mw-interactive hidden sm:flex h-8 w-8 items-center justify-center rounded-full text-white/70 transition hover:bg-white/[0.12] hover:text-white"
              >
                <Maximize2 className="h-3.5 w-3.5" />
              </button>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onClose();
                }}
                aria-label="Close miniplayer"
                className="mw-interactive flex h-9 w-9 items-center justify-center rounded-full text-white/70 transition hover:bg-white/[0.14] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {isMini && (
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[2.5px] bg-white/10">
            <div
              className="h-full bg-[#38bdf8] transition-[width] duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        )}
      </div>
    </div>
  );
}
