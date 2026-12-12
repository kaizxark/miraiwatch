"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowDownToLine,
  Compass,
  Film,
  HardDriveDownload,
  Loader2,
  Trash2,
} from "lucide-react";
import {
  downloadStorageUpdatedEvent,
  getStoredDownload,
  listStoredDownloads,
  removeStoredDownload,
  type StoredDownloadMetadata,
} from "@/lib/download-storage";

function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(
    bytes >= 10 * 1024 * 1024 ? 0 : 1
  )} MB`;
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
      setActionError(
        error instanceof Error ? error.message : "Could not save this file."
      );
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
      setActionError(
        error instanceof Error ? error.message : "Could not remove this file."
      );
    } finally {
      setBusyId(null);
    }
  };

  const totalBytes = downloads.reduce((total, item) => total + item.size, 0);

  return (
    <section className="mw-page-enter mx-auto w-full max-w-6xl px-4 py-8 pb-32 sm:px-6 sm:py-10 lg:px-10">
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-[#7dd3fc]">
            <HardDriveDownload className="h-4 w-4" />
            Your library
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
            Downloads
          </h1>
          <p className="mt-2 max-w-xl text-sm leading-6 text-white/55">
            Episodes saved by MiraiWatch on this device and in this browser.
          </p>
        </div>

        {downloads.length > 0 && (
          <div className="apple-glass-pill inline-flex w-fit items-center gap-2 rounded-full px-4 py-2 text-xs text-white/65">
            <Film className="h-4 w-4 text-[#7dd3fc]" />
            {downloads.length} {downloads.length === 1 ? "file" : "files"}
            <span aria-hidden="true" className="text-white/25">
              ·
            </span>
            {formatBytes(totalBytes)}
          </div>
        )}
      </div>

      {actionError && (
        <div
          role="alert"
          className="mb-5 flex items-center gap-2 rounded-2xl border border-amber-400/25 bg-amber-400/10 px-4 py-3 text-xs text-amber-200"
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{actionError}</span>
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 animate-pulse">
          {[0, 1, 2].map((i) => (
            <div key={i} className="apple-glass h-28 rounded-2xl" />
          ))}
        </div>
      ) : storageError ? (
        <div className="apple-glass rounded-2xl p-6 text-sm text-amber-200">
          {storageError}
        </div>
      ) : downloads.length === 0 ? (
        <div className="apple-glass rounded-3xl p-8 sm:p-10 text-center space-y-4">
          <p className="text-sm text-white/60">
            No downloaded episodes saved in this browser yet. Open any anime
            episode and tap <strong className="text-white">Download episode</strong>.
          </p>
          <Link
            href="/"
            className="mw-interactive apple-glass-cta inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-bold"
          >
            <Compass className="h-4 w-4" />
            Explore Anime
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {downloads.map((item) => {
            const isBusy = busyId === item.id;
            return (
              <div
                key={item.id}
                className="apple-glass flex min-w-0 flex-col justify-between gap-4 rounded-2xl p-4"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-semibold text-[#7dd3fc]">
                      EP {item.episodeNumber}
                    </span>
                    <span className="font-mono text-[11px] text-white/45">
                      {formatBytes(item.size)} · {formatDate(item.createdAt)}
                    </span>
                  </div>
                  <h2 className="truncate text-sm font-semibold text-white">
                    {item.animeTitle}
                  </h2>
                  <p className="truncate text-[11px] text-white/45">
                    {item.fileName}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void handleSaveToDevice(item.id)}
                    className="mw-interactive apple-glass-pill inline-flex flex-1 items-center justify-center gap-1.5 rounded-full px-3 py-2 text-xs font-semibold text-white transition hover:bg-white/[0.14] disabled:opacity-50"
                  >
                    {isBusy ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <ArrowDownToLine className="h-3.5 w-3.5 text-[#7dd3fc]" />
                    )}
                    Save to device
                  </button>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void handleDelete(item.id)}
                    aria-label={`Delete ${item.fileName}`}
                    className="mw-interactive apple-glass-pill inline-flex items-center justify-center rounded-full p-2 text-white/60 transition hover:border-red-400/40 hover:bg-red-500/15 hover:text-red-200 disabled:opacity-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
