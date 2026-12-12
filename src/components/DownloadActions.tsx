"use client";

import { useRef, useState } from "react";
import { Download, Layers, Loader2, X } from "lucide-react";
import type { AnimeEpisode, EpisodeStreamPayload } from "@/lib/anime-api";
import { storeDownload } from "@/lib/download-storage";
import {
  buildProxyUrl,
  isProxiedUrl,
  unwrapProxiedTarget,
} from "@/lib/proxy-url";

type CurrentEpisode = EpisodeStreamPayload["episode"];
type DownloadSource = { streamUrl: string; backupStreamUrl?: string };
type DownloadProgress = (done: number, total: number) => void;

const MAX_SEGMENTS = 6000;
const MAX_EPISODE_BYTES = 700 * 1024 * 1024;

function isDirectCorsUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw, window.location.href);
    return parsed.origin === "https://stream.animeparadise.moe";
  } catch {
    return false;
  }
}

function requestUrl(raw: string, forceProxy = false): string {
  const resolved = new URL(raw, window.location.href).toString();
  if (isProxiedUrl(resolved)) {
    const parsed = new URL(resolved);
    if (parsed.origin === window.location.origin) {
      return `${parsed.pathname}${parsed.search}`;
    }
    return resolved;
  }
  if (!forceProxy && isDirectCorsUrl(resolved)) {
    return resolved;
  }
  return buildProxyUrl(resolved);
}

function looksLikePlaylist(raw: string): boolean {
  try {
    const unwrapped = unwrapProxiedTarget(raw);
    const url = new URL(unwrapped, window.location.href);
    return (
      url.pathname.toLowerCase().endsWith(".m3u8") || url.pathname === "/m3u8"
    );
  } catch {
    return false;
  }
}

function resolveUri(uri: string, baseUrl: string): string {
  return new URL(uri.trim(), baseUrl).toString();
}

async function fetchWithTimeoutAndRetry(
  rawUrl: string,
  signal: AbortSignal,
  attempts = 3
): Promise<Response> {
  let useProxy = false;
  let lastError: unknown;

  for (let attempt = 0; attempt < attempts; attempt++) {
    if (signal.aborted) {
      throw new DOMException("Download canceled", "AbortError");
    }

    const timeoutController = new AbortController();
    const onOuterAbort = () => timeoutController.abort();
    signal.addEventListener("abort", onOuterAbort, { once: true });
    const timer = window.setTimeout(() => timeoutController.abort(), 20_000);

    try {
      const target = requestUrl(rawUrl, useProxy);
      const response = await fetch(target, {
        signal: timeoutController.signal,
        cache: "no-store",
      });
      if (response.ok) {
        return response;
      }
      if (response.status === 403 || response.status === 404) {
        if (!useProxy && isDirectCorsUrl(rawUrl)) {
          useProxy = true;
          continue;
        }
        throw new Error(`The media source returned HTTP ${response.status}.`);
      }
      lastError = new Error(`The media source returned HTTP ${response.status}.`);
    } catch (err) {
      if (signal.aborted) {
        throw new DOMException("Download canceled", "AbortError");
      }
      if (!useProxy && isDirectCorsUrl(rawUrl)) {
        useProxy = true;
      }
      lastError = err;
    } finally {
      window.clearTimeout(timer);
      signal.removeEventListener("abort", onOuterAbort);
    }

    if (attempt < attempts - 1) {
      await wait(250 * (attempt + 1), signal);
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error("Failed to download segment.");
}

function selectVariant(lines: string[], manifestUrl: string): string | null {
  const variants: { url: string; height: number; bandwidth: number }[] = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!line.startsWith("#EXT-X-STREAM-INF:")) continue;
    const uri = lines
      .slice(i + 1)
      .find((candidate) => candidate && !candidate.startsWith("#"));
    if (!uri) continue;
    const height = Number(line.match(/RESOLUTION=\d+x(\d+)/i)?.[1] || 0);
    const bandwidth = Number(
      line.match(/(?:AVERAGE-)?BANDWIDTH=(\d+)/i)?.[1] || 0
    );
    variants.push({ url: resolveUri(uri, manifestUrl), height, bandwidth });
  }
  if (variants.length === 0) return null;
  variants.sort((a, b) => b.height - a.height || b.bandwidth - a.bandwidth);
  return variants[0].url;
}

function fileExtension(rawUrl: string, contentType: string): string | null {
  const mime = contentType.split(";")[0].trim().toLowerCase();
  if (mime === "video/mp4") return ".mp4";
  if (mime === "video/webm") return ".webm";
  if (mime === "video/mp2t") return ".ts";

  try {
    const unwrapped = unwrapProxiedTarget(rawUrl);
    const url = new URL(unwrapped, window.location.href);
    const match = url.pathname.match(/\.(mp4|m4v|mov|webm|mkv|ts)$/i);
    return match ? `.${match[1].toLowerCase()}` : null;
  } catch {
    return null;
  }
}

class DirectFileReady extends Error {
  blob: Blob;
  extension: string;

  constructor(blob: Blob, extension: string) {
    super("Direct downloadable file");
    this.blob = blob;
    this.extension = extension;
  }
}

async function fetchPlaylist(
  rawUrl: string,
  signal: AbortSignal,
  depth = 0
): Promise<{ lines: string[]; manifestUrl: string }> {
  if (depth > 3) {
    throw new Error("The media source has too many playlist levels.");
  }
  const response = await fetchWithTimeoutAndRetry(rawUrl, signal, 2);
  const manifestUrl = response.url || requestUrl(rawUrl);

  const contentType = response.headers.get("content-type") || "";
  if (
    !contentType.toLowerCase().includes("mpegurl") &&
    !looksLikePlaylist(rawUrl)
  ) {
    const extension = fileExtension(rawUrl, contentType);
    if (!extension) {
      throw new Error("This source did not provide a downloadable video file.");
    }
    const blob = await response.blob();
    if (blob.size > MAX_EPISODE_BYTES) {
      throw new Error("This episode is too large for an in-browser download.");
    }
    throw new DirectFileReady(blob, extension);
  }

  const text = await response.text();
  if (!text.trimStart().startsWith("#EXTM3U")) {
    throw new Error("The media source did not return a valid HLS playlist.");
  }
  const lines = text
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .map((line) => line.trim());

  if (
    lines.some(
      (line) =>
        line.startsWith("#EXT-X-KEY:") && !/METHOD=NONE/i.test(line)
    )
  ) {
    throw new Error(
      "This stream is encrypted, so MiraiWatch will not export it."
    );
  }
  if (lines.some((line) => line.startsWith("#EXT-X-SESSION-KEY:"))) {
    throw new Error(
      "This stream uses a protected key, so it cannot be exported."
    );
  }

  const variant = selectVariant(lines, manifestUrl);
  if (variant) {
    if (lines.some((line) => line.startsWith("#EXT-X-MEDIA:TYPE=AUDIO"))) {
      throw new Error(
        "This playlist uses a separate audio track that is not supported for downloads."
      );
    }
    return fetchPlaylist(variant, signal, depth + 1);
  }

  const isVodPlaylist = lines.some((line) =>
    /^#EXT-X-PLAYLIST-TYPE:VOD\s*$/i.test(line)
  );
  if (!lines.includes("#EXT-X-ENDLIST") && !isVodPlaylist) {
    throw new Error("Only completed episode playlists can be downloaded.");
  }
  if (
    lines.some(
      (line) =>
        line.startsWith("#EXT-X-BYTERANGE") || line.startsWith("#EXT-X-PART:")
    )
  ) {
    throw new Error("This playlist format is not supported for downloads.");
  }

  return { lines, manifestUrl };
}

async function createDownloadBlob(
  streamUrl: string,
  signal: AbortSignal,
  onProgress: DownloadProgress
): Promise<{ blob: Blob; extension: string }> {
  try {
    const { lines, manifestUrl } = await fetchPlaylist(streamUrl, signal);
    const mapLines = lines.filter((line) => line.startsWith("#EXT-X-MAP:"));
    if (mapLines.length > 1) {
      throw new Error(
        "This playlist changes initialization segments and is not supported for downloads."
      );
    }

    let initSegment: Blob | null = null;
    if (mapLines.length === 1) {
      const uri = mapLines[0].match(/URI="([^"]+)"/i)?.[1];
      if (!uri) {
        throw new Error("The playlist initialization segment is invalid.");
      }
      const initResponse = await fetchWithTimeoutAndRetry(
        resolveUri(uri, manifestUrl),
        signal,
        3
      );
      initSegment = await initResponse.blob();
    }

    const segments = lines
      .filter((line) => line && !line.startsWith("#"))
      .map((line) => resolveUri(line, manifestUrl));
    if (segments.length === 0) {
      throw new Error("No video segments were found in the playlist.");
    }
    if (segments.length > MAX_SEGMENTS) {
      throw new Error("This playlist contains too many segments.");
    }

    const segmentBlobs = new Array<Blob>(segments.length);
    let nextIndex = 0;
    let completed = 0;
    let downloadedBytes = initSegment?.size || 0;
    const worker = async () => {
      while (true) {
        const index = nextIndex++;
        if (index >= segments.length) return;
        const response = await fetchWithTimeoutAndRetry(
          segments[index],
          signal,
          3
        );
        const blob = await response.blob();
        downloadedBytes += blob.size;
        if (downloadedBytes > MAX_EPISODE_BYTES) {
          throw new Error(
            "This episode is too large for an in-browser download."
          );
        }
        segmentBlobs[index] = blob;
        completed++;
        onProgress(completed, segments.length);
      }
    };
    await Promise.all(
      Array.from({ length: Math.min(4, segments.length) }, worker)
    );

    const isFragmentedMp4 =
      Boolean(initSegment) ||
      segments.some((segment) => /\.m4s(?:\?|$)/i.test(segment));
    if (isFragmentedMp4 && !initSegment) {
      throw new Error(
        "The playlist is missing its MP4 initialization segment."
      );
    }
    const parts: BlobPart[] = [];
    if (initSegment) parts.push(initSegment);
    parts.push(...segmentBlobs);
    return {
      blob: new Blob(parts, {
        type: isFragmentedMp4 ? "video/mp4" : "video/mp2t",
      }),
      extension: isFragmentedMp4 ? ".mp4" : ".ts",
    };
  } catch (error) {
    if (error instanceof DirectFileReady) {
      return { blob: error.blob, extension: error.extension };
    }
    throw error;
  }
}

function safeFilePart(value: string): string {
  return (
    value
      .replace(/[\\/:*?"<>|\u0000-\u001f]/g, "-")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 100) || "Anime"
  );
}

function saveBlob(blob: Blob, filename: string) {
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = objectUrl;
  anchor.download = filename;
  anchor.rel = "noopener";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000);
}

function wait(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(resolve, ms);
    signal.addEventListener(
      "abort",
      () => {
        window.clearTimeout(timer);
        reject(new DOMException("Download canceled", "AbortError"));
      },
      { once: true }
    );
  });
}

export default function DownloadActions({
  episode,
  episodeList,
  animeTitle,
  slug,
}: {
  episode: CurrentEpisode;
  episodeList: AnimeEpisode[];
  animeTitle: string;
  slug: string;
}) {
  const controllerRef = useRef<AbortController | null>(null);
  const resumeAfterSaveRef = useRef<(() => void) | null>(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [readyFile, setReadyFile] = useState<{
    blob: Blob;
    filename: string;
    episodeNumber: string;
  } | null>(null);

  function waitForDeviceSave(
    file: { blob: Blob; filename: string; episodeNumber: string },
    signal: AbortSignal
  ): Promise<void> {
    setReadyFile(file);
    setStatus(
      `Episode ${file.episodeNumber} is ready. Tap Save to device to continue.`
    );
    return new Promise((resolve, reject) => {
      const onAbort = () => {
        resumeAfterSaveRef.current = null;
        setReadyFile(null);
        reject(new DOMException("Download canceled", "AbortError"));
      };
      resumeAfterSaveRef.current = () => {
        signal.removeEventListener("abort", onAbort);
        resolve();
      };
      signal.addEventListener("abort", onAbort, { once: true });
    });
  }

  function saveReadyFile() {
    if (!readyFile) return;
    try {
      saveBlob(readyFile.blob, readyFile.filename);
      const epNum = readyFile.episodeNumber;
      setReadyFile(null);
      setStatus(`Saving episode ${epNum} to your device…`);
      const resume = resumeAfterSaveRef.current;
      resumeAfterSaveRef.current = null;
      resume?.();
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : "Could not start the device download."
      );
    }
  }

  async function resolveStream(
    ep: AnimeEpisode,
    signal: AbortSignal,
    opts?: { fresh?: boolean; preferZoko?: boolean }
  ): Promise<DownloadSource> {
    if (ep.uid === episode.uid && !opts?.fresh && !opts?.preferZoko) {
      return {
        streamUrl: episode.streamUrl,
        backupStreamUrl: episode.backupStreamUrl,
      };
    }
    const params = new URLSearchParams({ origin: ep.origin || episode.origin });
    if (slug) params.set("slug", slug);
    if (ep.number) params.set("ep", ep.number);
    if (opts?.fresh) params.set("fresh", "1");
    if (opts?.preferZoko) params.set("preferZoko", "1");

    const response = await fetch(
      `/api/watch/${encodeURIComponent(ep.uid)}?${params.toString()}`,
      { cache: "no-store", signal }
    );
    if (!response.ok) {
      throw new Error(`Episode ${ep.number} could not be resolved.`);
    }
    const payload = (await response.json()) as EpisodeStreamPayload;
    if (!payload?.episode?.streamUrl) {
      throw new Error(`Episode ${ep.number} has no downloadable source.`);
    }
    return {
      streamUrl: payload.episode.streamUrl,
      backupStreamUrl: payload.episode.backupStreamUrl,
    };
  }

  async function downloadWithFallback(
    item: AnimeEpisode,
    signal: AbortSignal,
    onProgress: DownloadProgress
  ): Promise<{ blob: Blob; extension: string }> {
    const initial = await resolveStream(item, signal, {
      fresh: item.uid !== episode.uid,
    });

    const candidates: string[] = [initial.streamUrl];
    if (initial.backupStreamUrl) candidates.push(initial.backupStreamUrl);

    let lastErr: unknown;
    for (const url of candidates) {
      try {
        return await createDownloadBlob(url, signal, onProgress);
      } catch (err) {
        if ((err as { name?: string })?.name === "AbortError") throw err;
        lastErr = err;
      }
    }

    // Retry once with a fresh stream token (AnimeParadise tokens expire quickly)
    if (item.uid === episode.uid) {
      try {
        const refreshed = await resolveStream(item, signal, { fresh: true });
        if (!candidates.includes(refreshed.streamUrl)) {
          return await createDownloadBlob(
            refreshed.streamUrl,
            signal,
            onProgress
          );
        }
      } catch (err) {
        if ((err as { name?: string })?.name === "AbortError") throw err;
        lastErr = err;
      }
    }

    // Final fallback to Zoko mirror if primary AnimeParadise stream failed
    if (!(item.origin || episode.origin).startsWith("zoko:")) {
      try {
        const zoko = await resolveStream(item, signal, {
          fresh: true,
          preferZoko: true,
        });
        return await createDownloadBlob(zoko.streamUrl, signal, onProgress);
      } catch (err) {
        if ((err as { name?: string })?.name === "AbortError") throw err;
        lastErr = err;
      }
    }

    throw lastErr instanceof Error
      ? lastErr
      : new Error("Download failed for this episode.");
  }

  async function startDownload(season: boolean) {
    if (busy) return;
    const controller = new AbortController();
    controllerRef.current = controller;
    setBusy(true);
    setError("");
    setReadyFile(null);
    setStatus(
      season ? "Preparing season download…" : "Preparing episode download…"
    );
    const queue = season ? episodeList : [episode];
    const failed: { number: string; reason: string }[] = [];
    const librarySaveFailed: string[] = [];

    try {
      for (let index = 0; index < queue.length; index++) {
        if (controller.signal.aborted) {
          throw new DOMException("Download canceled", "AbortError");
        }
        const item = queue[index];
        const epNum = String(item.number || index + 1);
        try {
          setStatus(
            season
              ? `Episode ${index + 1}/${queue.length} · resolving stream…`
              : "Resolving stream…"
          );
          const result = await downloadWithFallback(
            item,
            controller.signal,
            (done, total) => {
              setStatus(
                season
                  ? `Episode ${index + 1}/${queue.length} · downloading segments ${done}/${total}`
                  : `Downloading segments ${done}/${total}`
              );
            }
          );
          const label = safeFilePart(animeTitle);
          const number = safeFilePart(epNum);
          const fileName = `${label} - Episode ${number}${result.extension}`;
          try {
            await storeDownload(
              {
                id: `${item.origin || episode.origin}:${item.uid}`,
                animeTitle,
                episodeNumber: epNum,
                fileName,
                mimeType: result.blob.type || "application/octet-stream",
                size: result.blob.size,
                createdAt: Date.now(),
              },
              result.blob
            );
          } catch {
            librarySaveFailed.push(epNum);
          }

          if (season) {
            await waitForDeviceSave(
              {
                blob: result.blob,
                filename: fileName,
                episodeNumber: epNum,
              },
              controller.signal
            );
            if (index < queue.length - 1) await wait(300, controller.signal);
          } else {
            // Auto-trigger download for single episodes AND expose fallback Save button
            // in case Safari/iOS blocked async download after user-activation expiry.
            try {
              saveBlob(result.blob, fileName);
            } catch {
              // fallback button remains ready below
            }
            setReadyFile({
              blob: result.blob,
              filename: fileName,
              episodeNumber: epNum,
            });
          }
        } catch (episodeError) {
          if ((episodeError as { name?: string })?.name === "AbortError") {
            throw episodeError;
          }
          failed.push({
            number: epNum,
            reason:
              episodeError instanceof Error
                ? episodeError.message
                : "Unknown download error",
          });
        }
      }

      if (failed.length > 0) {
        setError(
          `Could not download episode${failed.length === 1 ? "" : "s"} ${failed
            .map((item) => `${item.number} (${item.reason})`)
            .join("; ")}.`
        );
      }
      const completed = queue.length - failed.length;
      const summary = season
        ? `Season queue finished: ${completed}/${queue.length} files saved to your device.`
        : failed.length
          ? "Episode download did not finish."
          : "Episode saved to your device.";
      const storageMessage = librarySaveFailed.length
        ? ` Browser storage was unavailable for episode${librarySaveFailed.length === 1 ? "" : "s"} ${librarySaveFailed.join(", ")}; those files were still sent to your device.`
        : completed > 0
          ? " Saved copies are available in Downloads."
          : "";
      setStatus(`${summary}${storageMessage}`);
    } catch (downloadError) {
      if ((downloadError as { name?: string })?.name === "AbortError") {
        setStatus("Download canceled.");
      } else {
        setError(
          downloadError instanceof Error
            ? downloadError.message
            : "Download failed."
        );
      }
      setReadyFile(null);
    } finally {
      resumeAfterSaveRef.current = null;
      if (controllerRef.current === controller) controllerRef.current = null;
      setBusy(false);
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => void startDownload(false)}
          disabled={busy}
          className="mw-interactive apple-glass-pill inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-xs font-semibold text-white/80 transition hover:text-white disabled:cursor-wait disabled:opacity-50"
        >
          <Download className="h-3.5 w-3.5 text-[#7dd3fc]" />
          Download episode
        </button>
        <button
          type="button"
          onClick={() => void startDownload(true)}
          disabled={busy || episodeList.length === 0}
          className="mw-interactive apple-glass-pill inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-xs font-semibold text-white/80 transition hover:text-white disabled:cursor-wait disabled:opacity-50"
        >
          <Layers className="h-3.5 w-3.5 text-[#7dd3fc]" />
          Download season ({episodeList.length})
        </button>
        {busy && (
          <button
            type="button"
            onClick={() => controllerRef.current?.abort()}
            className="mw-interactive apple-glass-pill inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-xs font-semibold text-rose-200"
          >
            <X className="h-3.5 w-3.5" />
            Cancel
          </button>
        )}
      </div>
      {readyFile && (
        <button
          type="button"
          onClick={saveReadyFile}
          className="mw-interactive apple-glass-cta inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-bold transition hover:opacity-95"
        >
          <Download className="h-3.5 w-3.5" />
          Save episode {readyFile.episodeNumber} to device
        </button>
      )}
      {busy && (
        <p role="status" className="flex items-center gap-2 text-xs text-white/55">
          <Loader2 className="h-3.5 w-3.5 animate-spin text-[#7dd3fc]" />
          {status}
        </p>
      )}
      {!busy && status && (
        <p role="status" className="text-xs text-white/55">
          {status}
        </p>
      )}
      {!busy && episodeList.length > 1 && (
        <p className="text-[11px] text-white/45">
          The season queue saves one file per episode. Allow multiple downloads if your browser prompts.
        </p>
      )}
      {error && (
        <p role="alert" className="text-xs text-amber-200">
          {error}
        </p>
      )}
    </div>
  );
}
