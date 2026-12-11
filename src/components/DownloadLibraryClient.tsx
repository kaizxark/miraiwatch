"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AlertCircle, ArrowDownToLine, Download, Film, HardDriveDownload, Loader2, Trash2 } from "lucide-react";
import {
  downloadStorageUpdatedEvent,
  getStoredDownload,
  listStoredDownloads,
  removeStoredDownload,
  type StoredDownloadMetadata,
} from "@/lib/download-storage";

function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(bytes >= 10 * 1024 * 1024 ? 0 : 1)} MB`;
}

function formatDate(timestamp: number): string {
  return new Date(timestamp).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function saveBlob(blob: Blob, fileName: string) {
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = objectUrl;
  anchor.download = fileName;
  anchor.rel = "noopener";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000);
}

export default function DownloadLibraryClient() {
  const [downloads, setDownloads] = useState<StoredDownloadMetadata[]>([]);
  const [loading, setLoading] = useState(true);
  const [storageError, setStorageError] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState("");

  const refresh = useCallback(async () => {
    try {
      const items = await listStoredDownloads();
      setDownloads(items);
      setStorageError("");
    } catch (error) {
      setStorageError(
        error instanceof Error
          ? error.message
          : "The local Downloads library could not be opened."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const initialLoad = window.setTimeout(() => void refresh(), 0);
    const eventName = downloadStorageUpdatedEvent();
    window.addEventListener(eventName, refresh);
    return () => {
      window.clearTimeout(initialLoad);
      window.removeEventListener(eventName, refresh);
    };
  }, [refresh]);

  const handleSaveToDevice = async (id: string) => {
    setBusyId(id);
    setActionError("");
    try {
      const item = await getStoredDownload(id);
      if (!item) {
        await refresh();
        throw new Error("This stored file is no longer available.");
      }
      saveBlob(item.blob, item.fileName);
    } catch (error) {
      setActionError(error instanceof Error ? error.message : "Could not save this file.");
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: string) => {
    setBusyId(id);
    setActionError("");
    try {
      await removeStoredDownload(id);
      await refresh();
    } catch (error) {
      setActionError(error instanceof Error ? error.message : "Could not remove this file.");
    } finally {
      setBusyId(null);
    }
  };

  const totalBytes = downloads.reduce((total, item) => total + item.size, 0);

  return (
    <section className="mx-auto w-full max-w-6xl px-4 py-8 pb-32 sm:px-6 sm:py-10 lg:px-10">
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-[#7dd3fc]">
            <HardDriveDownload className="h-4 w-4" />
            Your library
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">Downloads</h1>
          <p className="mt-2 max-w-xl text-sm leading-6 text-white/55">
            Episodes saved by MiraiWatch on this device and in this browser.
          </p>
        </div>
        {downloads.length > 0 && (
          <div className="apple-glass-pill inline-flex w-fit items-center gap-2 rounded-full px-4 py-2 text-xs text-white/65">
            <Film className="h-4 w-4 text-[#7dd3fc]" />
            {downloads.length} {downloads.length === 1 ? "file" : "files"}
            <span aria-hidden="true" className="text-white/25">·</span>
            {formatBytes(totalBytes)} stored
          </div>
        )}
      </div>

      <div className="mb-6 rounded-2xl border border-white/[0.08] bg-white/[0.035] px-4 py-3 text-xs leading-5 text-white/50">
        These copies live in this browser’s local storage, not in your account or cloud. Browser storage can be cleared by device settings, and available space varies by device. Use “Save to device” to export a copy to your Downloads folder.
      </div>

      {actionError && (
        <p role="alert" className="mb-5 rounded-xl border border-rose-300/20 bg-rose-300/[0.06] px-4 py-3 text-sm text-rose-200">
          {actionError}
        </p>
      )}

      {loading ? (
        <div className="apple-glass flex min-h-48 items-center justify-center gap-3 rounded-3xl text-sm text-white/55">
          <Loader2 className="h-5 w-5 animate-spin text-[#7dd3fc]" />
          Loading your downloads…
        </div>
      ) : storageError ? (
        <div role="alert" className="apple-glass flex min-h-48 flex-col items-center justify-center gap-3 rounded-3xl px-6 text-center">
          <AlertCircle className="h-7 w-7 text-amber-200" />
          <p className="max-w-lg text-sm text-white/65">{storageError}</p>
          <button type="button" onClick={() => { setLoading(true); void refresh(); }} className="apple-glass-pill rounded-full px-4 py-2 text-xs font-semibold text-white/80">
            Try again
          </button>
        </div>
      ) : downloads.length === 0 ? (
        <div className="apple-glass flex min-h-72 flex-col items-center justify-center rounded-3xl px-6 py-10 text-center">
          <span className="apple-glass-pill mb-5 flex h-14 w-14 items-center justify-center rounded-2xl text-[#7dd3fc]">
            <Download className="h-6 w-6" />
          </span>
          <h2 className="text-lg font-semibold text-white">Nothing saved here yet</h2>
          <p className="mt-2 max-w-md text-sm leading-6 text-white/50">
            When you download an episode, MiraiWatch will keep a local copy here when your browser has enough storage.
          </p>
          <Link href="/search" className="apple-glass-cta mt-6 inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold">
            <ArrowDownToLine className="h-4 w-4" />
            Find an anime
          </Link>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {downloads.map((item) => (
            <article key={item.id} className="apple-glass flex min-w-0 flex-col rounded-2xl p-4">
              <div className="flex min-w-0 items-start gap-3">
                <span className="apple-glass-pill flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-[#7dd3fc]">
                  <Film className="h-5 w-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <h2 className="truncate text-sm font-semibold text-white" title={item.animeTitle}>{item.animeTitle}</h2>
                  <p className="mt-1 truncate text-xs text-white/55">Episode {item.episodeNumber}</p>
                  <p className="mt-2 break-all text-[11px] leading-4 text-white/35">{item.fileName}</p>
                </div>
              </div>
              <div className="mt-4 flex items-center justify-between gap-2 border-t border-white/[0.08] pt-3 text-[11px] text-white/40">
                <span>{formatBytes(item.size)}</span>
                <time dateTime={new Date(item.createdAt).toISOString()}>{formatDate(item.createdAt)}</time>
              </div>
              <div className="mt-3 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleSaveToDevice(item.id)}
                  disabled={busyId === item.id}
                  className="apple-glass-cta inline-flex flex-1 items-center justify-center gap-2 rounded-full px-3 py-2 text-xs font-semibold disabled:opacity-50"
                >
                  {busyId === item.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ArrowDownToLine className="h-3.5 w-3.5" />}
                  Save to device
                </button>
                <button
                  type="button"
                  onClick={() => void handleDelete(item.id)}
                  disabled={busyId === item.id}
                  aria-label={`Remove ${item.animeTitle} episode ${item.episodeNumber} from Downloads`}
                  title="Remove stored copy"
                  className="apple-glass-pill inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white/50 transition hover:text-rose-200 disabled:opacity-50"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
