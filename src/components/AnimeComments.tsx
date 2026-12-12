"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ChevronDown,
  ChevronUp,
  Loader2,
  LogIn,
  MessageSquare,
  Reply,
  Send,
  ThumbsUp,
  Trash2,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";

export interface PublicComment {
  id: string;
  anime_key: string;
  anime_title: string | null;
  episode_number: string;
  parent_id: string | null;
  user_id: string;
  author_name: string;
  author_avatar: string | null;
  body: string;
  likes_count: number;
  replies_count: number;
  created_at: number;
  viewerLiked?: boolean;
  replies?: PublicComment[];
}

interface AnimeCommentsProps {
  animeKey: string;
  animeTitle: string;
  episodeNumber?: string;
}

function formatRelativeTime(ts: number): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 45) return "Just now";
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  if (diffSec < 604800) return `${Math.floor(diffSec / 86400)}d ago`;
  return new Date(ts).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function UserAvatar({
  name,
  avatar,
  size = "md",
}: {
  name: string;
  avatar: string | null;
  size?: "sm" | "md";
}) {
  const dim = size === "sm" ? "h-7 w-7 text-[11px]" : "h-9 w-9 text-xs";
  const initial = (name || "A").trim().charAt(0).toUpperCase() || "A";

  if (avatar) {
    return (
      <img
        src={avatar}
        alt={name}
        className={`${dim} shrink-0 rounded-full object-cover ring-1 ring-white/20`}
      />
    );
  }
  return (
    <span
      className={`${dim} flex shrink-0 items-center justify-center rounded-full bg-white/[0.12] font-bold text-[#7dd3fc] ring-1 ring-white/15`}
    >
      {initial}
    </span>
  );
}

export default function AnimeComments({
  animeKey,
  animeTitle,
  episodeNumber = "",
}: AnimeCommentsProps) {
  const { user, profile } = useAuth();
  const pathname = usePathname();
  const [loginNextUrl, setLoginNextUrl] = useState(pathname || "/");

  useEffect(() => {
    const syncTimer = window.setTimeout(() => {
      const search = typeof window !== "undefined" ? window.location.search : "";
      setLoginNextUrl(`${pathname || "/"}${search}`);
    }, 0);
    return () => window.clearTimeout(syncTimer);
  }, [pathname]);

  const hasEpisode = Boolean(episodeNumber && episodeNumber.trim());
  const [scope, setScope] = useState<"episode" | "all">(
    hasEpisode ? "episode" : "all"
  );
  const [sort, setSort] = useState<"newest" | "top">("newest");
  const [comments, setComments] = useState<PublicComment[]>([]);
  const [counts, setCounts] = useState<{ episode: number; all: number }>({
    episode: 0,
    all: 0,
  });
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [draft, setDraft] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [replyTarget, setReplyTarget] = useState<PublicComment | null>(null);
  const [replyDraft, setReplyDraft] = useState("");
  const [replySubmitting, setReplySubmitting] = useState(false);
  const [expandedThreads, setExpandedThreads] = useState<Record<string, boolean>>({});
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const loginHref = `/login?next=${encodeURIComponent(loginNextUrl)}`;

  const viewerName =
    profile?.display_name ||
    (profile?.username ? `@${profile.username}` : null) ||
    (user?.user_metadata?.full_name as string | undefined) ||
    (user?.user_metadata?.name as string | undefined) ||
    user?.email?.split("@")[0] ||
    "Anime Fan";

  const viewerAvatar =
    profile?.avatar_url ||
    (user?.user_metadata?.avatar_url as string | undefined) ||
    (user?.user_metadata?.picture as string | undefined) ||
    null;

  const effectiveScope = hasEpisode ? scope : "all";

  const loadComments = useCallback(
    async (offset = 0, append = false) => {
      if (!animeKey) return;
      if (append) {
        setLoadingMore(true);
      } else {
        setLoading(true);
      }
      setError(null);

      try {
        const params = new URLSearchParams({
          animeKey,
          scope: effectiveScope,
          sort,
          limit: "25",
          offset: String(offset),
        });
        if (hasEpisode) {
          params.set("episode", episodeNumber.trim());
        }

        const res = await fetch(`/api/comments?${params.toString()}`, {
          cache: "no-store",
        });
        const json = await res.json();
        if (!res.ok) {
          throw new Error(json?.error || "Could not load comments");
        }

        const list = Array.isArray(json.comments)
          ? (json.comments as PublicComment[])
          : [];
        setComments((prev) => (append ? [...prev, ...list] : list));
        if (json.counts) {
          setCounts({
            episode: Number(json.counts.episode || 0),
            all: Number(json.counts.all || 0),
          });
        }
        setHasMore(Boolean(json.hasMore));
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load comments.");
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [animeKey, effectiveScope, episodeNumber, hasEpisode, sort]
  );

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadComments(0, false);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadComments, user?.id]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text || submitting || !user) return;

    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/comments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create",
          animeKey,
          animeTitle,
          episodeNumber: hasEpisode ? episodeNumber.trim() : "",
          body: text,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error || "Failed to post comment.");
      }

      const created = json.comment as PublicComment;
      setComments((prev) => [created, ...prev]);
      setCounts((prev) => ({
        episode: hasEpisode ? prev.episode + 1 : prev.episode,
        all: prev.all + 1,
      }));
      setDraft("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to post comment.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitReply = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = replyDraft.trim();
    if (!text || !replyTarget || replySubmitting || !user) return;

    const topParentId = replyTarget.parent_id || replyTarget.id;
    setReplySubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/comments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create",
          animeKey,
          animeTitle,
          episodeNumber: hasEpisode ? episodeNumber.trim() : replyTarget.episode_number,
          parentId: topParentId,
          body: text,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error || "Failed to post reply.");
      }

      const created = json.comment as PublicComment;
      setComments((prev) =>
        prev.map((c) =>
          c.id === topParentId
            ? {
                ...c,
                replies_count: c.replies_count + 1,
                replies: [...(c.replies || []), created],
              }
            : c
        )
      );
      setExpandedThreads((prev) => ({ ...prev, [topParentId]: true }));
      setReplyDraft("");
      setReplyTarget(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to post reply.");
    } finally {
      setReplySubmitting(false);
    }
  };

  const handleToggleLike = async (comment: PublicComment) => {
    if (!user) return;
    const nextLiked = !comment.viewerLiked;
    const delta = nextLiked ? 1 : -1;

    const patchComment = (item: PublicComment): PublicComment => {
      if (item.id === comment.id) {
        return {
          ...item,
          viewerLiked: nextLiked,
          likes_count: Math.max(0, item.likes_count + delta),
        };
      }
      if (item.replies?.length) {
        return {
          ...item,
          replies: item.replies.map(patchComment),
        };
      }
      return item;
    };

    setComments((prev) => prev.map(patchComment));
    try {
      const res = await fetch("/api/comments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "toggle_like",
          commentId: comment.id,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error();
      setComments((prev) =>
        prev.map((item) => {
          const syncExact = (c: PublicComment): PublicComment =>
            c.id === comment.id
              ? {
                  ...c,
                  viewerLiked: Boolean(json.liked),
                  likes_count: Number(json.likesCount ?? c.likes_count),
                }
              : c.replies?.length
                ? { ...c, replies: c.replies.map(syncExact) }
                : c;
          return syncExact(item);
        })
      );
    } catch {
      // Revert optimistic toggle
      setComments((prev) =>
        prev.map((item) => {
          const revert = (c: PublicComment): PublicComment =>
            c.id === comment.id
              ? {
                  ...c,
                  viewerLiked: comment.viewerLiked,
                  likes_count: comment.likes_count,
                }
              : c.replies?.length
                ? { ...c, replies: c.replies.map(revert) }
                : c;
          return revert(item);
        })
      );
    }
  };

  const handleDelete = async (comment: PublicComment) => {
    if (!user || deletingId) return;
    setDeletingId(comment.id);
    setError(null);
    try {
      const res = await fetch(
        `/api/comments?id=${encodeURIComponent(comment.id)}`,
        { method: "DELETE" }
      );
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error || "Could not delete comment.");
      }

      if (!comment.parent_id) {
        setComments((prev) => prev.filter((c) => c.id !== comment.id));
        setCounts((prev) => ({
          episode:
            hasEpisode && comment.episode_number === episodeNumber.trim()
              ? Math.max(0, prev.episode - 1)
              : prev.episode,
          all: Math.max(0, prev.all - 1),
        }));
      } else {
        setComments((prev) =>
          prev.map((c) =>
            c.id === comment.parent_id
              ? {
                  ...c,
                  replies_count: Math.max(0, c.replies_count - 1),
                  replies: (c.replies || []).filter((r) => r.id !== comment.id),
                }
              : c
          )
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete comment.");
    } finally {
      setDeletingId(null);
    }
  };

  const activeTotal = effectiveScope === "episode" ? counts.episode : counts.all;

  return (
    <section
      aria-label="Community Comments"
      className="apple-glass space-y-4 rounded-2xl p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-3.5">
        <div className="flex items-center gap-2.5">
          <MessageSquare className="h-4 w-4 text-[#7dd3fc]" />
          <h2 className="text-sm sm:text-base font-semibold text-[#f8fafc]">
            Comments
          </h2>
          <span className="apple-glass-pill rounded-full px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#7dd3fc]">
            {activeTotal}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {hasEpisode && (
            <div className="flex items-center rounded-full border border-white/[0.1] bg-white/[0.04] p-0.5 text-[11px]">
              <button
                type="button"
                onClick={() => setScope("episode")}
                className={`mw-interactive rounded-full px-2.5 py-1 font-semibold transition ${
                  effectiveScope === "episode"
                    ? "bg-white text-[#05070c]"
                    : "text-white/65 hover:text-white"
                }`}
              >
                EP {episodeNumber} ({counts.episode})
              </button>
              <button
                type="button"
                onClick={() => setScope("all")}
                className={`mw-interactive rounded-full px-2.5 py-1 font-semibold transition ${
                  effectiveScope === "all"
                    ? "bg-white text-[#05070c]"
                    : "text-white/65 hover:text-white"
                }`}
              >
                All ({counts.all})
              </button>
            </div>
          )}

          <div className="flex items-center rounded-full border border-white/[0.1] bg-white/[0.04] p-0.5 text-[11px]">
            <button
              type="button"
              onClick={() => setSort("newest")}
              className={`mw-interactive rounded-full px-2.5 py-1 font-semibold transition ${
                sort === "newest"
                  ? "bg-white/[0.18] text-white"
                  : "text-white/60 hover:text-white"
              }`}
            >
              Newest
            </button>
            <button
              type="button"
              onClick={() => setSort("top")}
              className={`mw-interactive rounded-full px-2.5 py-1 font-semibold transition ${
                sort === "top"
                  ? "bg-white/[0.18] text-white"
                  : "text-white/60 hover:text-white"
              }`}
            >
              Top
            </button>
          </div>
        </div>
      </div>

      {user ? (
        <form onSubmit={handleSubmit} className="flex items-start gap-3">
          <UserAvatar name={viewerName} avatar={viewerAvatar} />
          <div className="flex-1 min-w-0 space-y-2">
            <textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                  e.preventDefault();
                  void handleSubmit(e);
                }
              }}
              placeholder={
                hasEpisode
                  ? `Share your thoughts on ${animeTitle} EP ${episodeNumber}...`
                  : `Share your thoughts on ${animeTitle}...`
              }
              maxLength={1000}
              rows={2}
              className="apple-glass-input w-full resize-none rounded-2xl px-3.5 py-2.5 text-xs sm:text-sm text-[#f8fafc] placeholder-white/40 focus:outline-none"
            />
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] text-white/45">
                {draft.length > 750
                  ? `${draft.length}/1000`
                  : `Posting publicly as ${viewerName}`}
              </span>
              <button
                type="submit"
                disabled={!draft.trim() || submitting}
                className="mw-interactive apple-glass-cta inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-bold transition disabled:cursor-not-allowed disabled:opacity-45"
              >
                {submitting ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Send className="h-3.5 w-3.5" />
                )}
                <span>Comment</span>
              </button>
            </div>
          </div>
        </form>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/[0.1] bg-white/[0.04] px-4 py-3">
          <p className="text-xs text-white/75">
            Sign in to add public comments, reply, and upvote with the community.
          </p>
          <Link
            href={loginHref}
            className="mw-interactive apple-glass-cta inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition"
          >
            <LogIn className="h-3.5 w-3.5" />
            Sign in to comment
          </Link>
        </div>
      )}

      {error && (
        <p role="alert" className="text-xs text-rose-300">
          {error}
        </p>
      )}

      {loading ? (
        <div className="space-y-3 py-2">
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex items-start gap-3 animate-pulse">
              <div className="h-9 w-9 shrink-0 rounded-full bg-white/[0.08]" />
              <div className="flex-1 space-y-2 pt-0.5">
                <div className="h-3 w-32 rounded bg-white/[0.08]" />
                <div className="h-3.5 w-4/5 rounded bg-white/[0.06]" />
              </div>
            </div>
          ))}
        </div>
      ) : comments.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-white/[0.12] px-4 py-7 text-center">
          <p className="text-xs sm:text-sm font-medium text-white/70">
            No comments here yet.
          </p>
          <p className="mt-1 text-[11px] text-white/45">
            Be the first watcher to start a thread!
          </p>
        </div>
      ) : (
        <div className="space-y-4 pt-1">
          {comments.map((comment) => {
            const replies = comment.replies || [];
            const isRepliesOpen = Boolean(expandedThreads[comment.id]);
            const isReplyingHere = replyTarget?.id === comment.id;

            return (
              <div key={comment.id} className="space-y-2.5">
                <div className="flex items-start gap-3">
                  <UserAvatar
                    name={comment.author_name}
                    avatar={comment.author_avatar}
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-semibold text-[#f8fafc] truncate max-w-[180px]">
                        {comment.author_name}
                      </span>
                      {comment.episode_number && effectiveScope === "all" && (
                        <span className="rounded-full border border-[#38bdf8]/30 bg-[#38bdf8]/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-[#7dd3fc]">
                          EP {comment.episode_number}
                        </span>
                      )}
                      <span className="text-[11px] text-white/45">
                        {formatRelativeTime(comment.created_at)}
                      </span>
                    </div>

                    <p className="mt-1 whitespace-pre-wrap break-words text-xs sm:text-sm leading-relaxed text-white/90">
                      {comment.body}
                    </p>

                    <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px] text-white/60">
                      {user ? (
                        <button
                          type="button"
                          onClick={() => void handleToggleLike(comment)}
                          className={`mw-interactive inline-flex items-center gap-1 rounded-full px-2 py-1 transition ${
                            comment.viewerLiked
                              ? "bg-[#38bdf8]/20 text-[#7dd3fc]"
                              : "hover:bg-white/[0.08] hover:text-white"
                          }`}
                        >
                          <ThumbsUp className="h-3 w-3" />
                          <span>{comment.likes_count || 0}</span>
                        </button>
                      ) : (
                        <Link
                          href={loginHref}
                          className="mw-interactive inline-flex items-center gap-1 rounded-full px-2 py-1 hover:bg-white/[0.08] hover:text-white"
                        >
                          <ThumbsUp className="h-3 w-3" />
                          <span>{comment.likes_count || 0}</span>
                        </Link>
                      )}

                      {user ? (
                        <button
                          type="button"
                          onClick={() => {
                            setReplyTarget(isReplyingHere ? null : comment);
                            setReplyDraft("");
                          }}
                          className="mw-interactive inline-flex items-center gap-1 rounded-full px-2 py-1 hover:bg-white/[0.08] hover:text-white"
                        >
                          <Reply className="h-3 w-3" />
                          <span>Reply</span>
                        </button>
                      ) : null}

                      {user?.id === comment.user_id && (
                        <button
                          type="button"
                          onClick={() => void handleDelete(comment)}
                          disabled={deletingId === comment.id}
                          className="mw-interactive inline-flex items-center gap-1 rounded-full px-2 py-1 text-rose-300/80 hover:bg-rose-500/15 hover:text-rose-200 disabled:opacity-50"
                        >
                          <Trash2 className="h-3 w-3" />
                          <span>Delete</span>
                        </button>
                      )}
                    </div>

                    {isReplyingHere && user && (
                      <form
                        onSubmit={handleSubmitReply}
                        className="mt-2.5 flex items-start gap-2.5"
                      >
                        <UserAvatar
                          name={viewerName}
                          avatar={viewerAvatar}
                          size="sm"
                        />
                        <div className="flex-1 min-w-0 space-y-2">
                          <input
                            type="text"
                            value={replyDraft}
                            onChange={(e) => setReplyDraft(e.target.value)}
                            placeholder={`Reply to ${comment.author_name}...`}
                            maxLength={1000}
                            autoFocus
                            className="apple-glass-input h-8 w-full rounded-full px-3 text-xs text-[#f8fafc] placeholder-white/40 focus:outline-none"
                          />
                          <div className="flex items-center gap-2 justify-end">
                            <button
                              type="button"
                              onClick={() => {
                                setReplyTarget(null);
                                setReplyDraft("");
                              }}
                              className="rounded-full px-2.5 py-1 text-[11px] font-semibold text-white/60 hover:text-white"
                            >
                              Cancel
                            </button>
                            <button
                              type="submit"
                              disabled={!replyDraft.trim() || replySubmitting}
                              className="mw-interactive apple-glass-cta rounded-full px-3 py-1 text-[11px] font-bold disabled:opacity-45"
                            >
                              {replySubmitting ? "Sending..." : "Reply"}
                            </button>
                          </div>
                        </div>
                      </form>
                    )}

                    {replies.length > 0 && (
                      <div className="mt-2">
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedThreads((prev) => ({
                              ...prev,
                              [comment.id]: !isRepliesOpen,
                            }))
                          }
                          className="mw-interactive inline-flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-semibold text-[#7dd3fc] hover:bg-[#38bdf8]/10"
                        >
                          {isRepliesOpen ? (
                            <ChevronUp className="h-3.5 w-3.5" />
                          ) : (
                            <ChevronDown className="h-3.5 w-3.5" />
                          )}
                          <span>
                            {isRepliesOpen
                              ? "Hide replies"
                              : `View ${replies.length} ${
                                  replies.length === 1 ? "reply" : "replies"
                                }`}
                          </span>
                        </button>

                        {isRepliesOpen && (
                          <div className="mt-2.5 space-y-3 border-l border-white/[0.12] pl-3.5">
                            {replies.map((reply) => (
                              <div key={reply.id} className="flex items-start gap-2.5">
                                <UserAvatar
                                  name={reply.author_name}
                                  avatar={reply.author_avatar}
                                  size="sm"
                                />
                                <div className="flex-1 min-w-0">
                                  <div className="flex flex-wrap items-center gap-2 text-[11px]">
                                    <span className="font-semibold text-[#f8fafc] truncate max-w-[160px]">
                                      {reply.author_name}
                                    </span>
                                    <span className="text-white/45">
                                      {formatRelativeTime(reply.created_at)}
                                    </span>
                                  </div>
                                  <p className="mt-0.5 whitespace-pre-wrap break-words text-xs leading-relaxed text-white/85">
                                    {reply.body}
                                  </p>
                                  <div className="mt-1 flex items-center gap-3 text-[11px] text-white/60">
                                    {user ? (
                                      <button
                                        type="button"
                                        onClick={() => void handleToggleLike(reply)}
                                        className={`mw-interactive inline-flex items-center gap-1 rounded-full px-2 py-0.5 transition ${
                                          reply.viewerLiked
                                            ? "bg-[#38bdf8]/20 text-[#7dd3fc]"
                                            : "hover:bg-white/[0.08] hover:text-white"
                                        }`}
                                      >
                                        <ThumbsUp className="h-3 w-3" />
                                        <span>{reply.likes_count || 0}</span>
                                      </button>
                                    ) : (
                                      <Link
                                        href={loginHref}
                                        className="inline-flex items-center gap-1 px-2 py-0.5"
                                      >
                                        <ThumbsUp className="h-3 w-3" />
                                        <span>{reply.likes_count || 0}</span>
                                      </Link>
                                    )}
                                    {user?.id === reply.user_id && (
                                      <button
                                        type="button"
                                        onClick={() => void handleDelete(reply)}
                                        disabled={deletingId === reply.id}
                                        className="mw-interactive inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-rose-300/80 hover:bg-rose-500/15 hover:text-rose-200 disabled:opacity-50"
                                      >
                                        <Trash2 className="h-3 w-3" />
                                        <span>Delete</span>
                                      </button>
                                    )}
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}

          {hasMore && (
            <div className="pt-1 text-center">
              <button
                type="button"
                onClick={() => void loadComments(comments.length, true)}
                disabled={loadingMore}
                className="mw-interactive apple-glass-pill inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-semibold text-white/85 hover:bg-white/[0.12]"
              >
                {loadingMore && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>Load more comments</span>
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
