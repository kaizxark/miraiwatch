"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  User,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { getSupabaseConfig } from "@/lib/supabase/config";
import MiraiLogo from "@/components/MiraiLogo";

function GoogleIcon() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M12 10.2v3.9h5.5c-.24 1.26-.96 2.33-2.04 3.04l3.3 2.56c1.92-1.77 3.04-4.38 3.04-7.48 0-.72-.06-1.41-.19-2.07H12Z"
      />
      <path
        fill="#34A853"
        d="M12 22c2.7 0 4.96-.9 6.62-2.43l-3.3-2.56c-.91.61-2.08.98-3.32.98-2.55 0-4.72-1.72-5.49-4.04H3.1v2.63A10 10 0 0 0 12 22Z"
      />
      <path
        fill="#4A90E2"
        d="M6.51 13.95A5.99 5.99 0 0 1 6.2 12c0-.68.12-1.33.31-1.95V7.42H3.1A10 10 0 0 0 2 12c0 1.61.39 3.14 1.1 4.58l3.41-2.63Z"
      />
      <path
        fill="#FBBC05"
        d="M12 6.01c1.47 0 2.79.51 3.83 1.5l2.87-2.87C16.95 3.01 14.7 2 12 2A10 10 0 0 0 3.1 7.42l3.41 2.63c.77-2.32 2.94-4.04 5.49-4.04Z"
      />
    </svg>
  );
}

export default function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next") || "/profile";
  const urlError = searchParams.get("error");
  const { isConfigured } = getSupabaseConfig();

  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [oauthLoading, setOauthLoading] = useState(false);
  const [error, setError] = useState<string | null>(urlError);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const isSignup = mode === "signup";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    const supabase = createClient();
    if (!supabase) {
      setError(
        "Supabase is not configured yet. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to .env.local."
      );
      return;
    }

    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }

    setSubmitting(true);
    try {
      if (isSignup) {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextPath)}`,
            data: {
              full_name: displayName.trim() || email.split("@")[0],
            },
          },
        });

        if (signUpError) {
          setError(signUpError.message);
          return;
        }

        if (data.session) {
          router.push(nextPath.startsWith("/") ? nextPath : "/profile");
          router.refresh();
        } else {
          setSuccessMsg(
            "Account created! Check your email inbox to confirm your address, then sign in."
          );
        }
      } else {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });

        if (signInError) {
          setError(signInError.message);
          return;
        }

        router.push(nextPath.startsWith("/") ? nextPath : "/profile");
        router.refresh();
      }
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError(null);
    const { url, anonKey, isConfigured: ready } = getSupabaseConfig();
    const supabase = createClient();
    if (!supabase || !ready) {
      setError(
        "Supabase is not configured yet. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to .env.local."
      );
      return;
    }

    setOauthLoading(true);
    try {
      const settingsRes = await fetch(`${url}/auth/v1/settings`, {
        headers: { apikey: anonKey },
      });
      if (settingsRes.ok) {
        const settings = (await settingsRes.json()) as {
          external?: Record<string, boolean>;
        };
        if (settings.external && settings.external.google === false) {
          setError(
            "Google sign-in is not enabled on this Supabase project yet. Please add your Google OAuth Client ID and Secret in Supabase Dashboard → Authentication → Providers → Google, or sign in with email above."
          );
          setOauthLoading(false);
          return;
        }
      }

      const { data, error: oauthError } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextPath)}`,
          queryParams: {
            access_type: "offline",
            prompt: "select_account",
          },
        },
      });

      if (oauthError) {
        setError(oauthError.message);
        setOauthLoading(false);
        return;
      }

      if (data?.url) {
        window.location.assign(data.url);
      }
    } catch {
      setError("Could not start Google sign-in. Please try again.");
      setOauthLoading(false);
    }
  };

  return (
    <div className="mw-page-enter mx-auto flex min-h-[calc(100vh-14rem)] w-full max-w-md flex-col justify-center px-4 py-10">
      <div className="rounded-3xl border border-[#1f2a40] bg-[#0d121d] p-6 sm:p-8 shadow-2xl">
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-[#1f2a40] bg-[#141b2b]">
            <MiraiLogo className="h-7 w-7" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-[#f8fafc]">
            {isSignup ? "Create your account" : "Welcome back"}
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-[#94a3b8]">
            {isSignup
              ? "Sync your watchlist, episode progress, and preferences."
              : "Sign in to pick up right where you left off."}
          </p>
        </div>

        {!isConfigured && (
          <div className="mb-5 flex items-start gap-2.5 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs text-amber-200">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
            <div>
              <p className="font-semibold">Supabase credentials missing</p>
              <p className="mt-0.5 text-amber-200/80">
                Add <code className="font-mono">NEXT_PUBLIC_SUPABASE_URL</code> and{" "}
                <code className="font-mono">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> to{" "}
                <code className="font-mono">.env.local</code> to enable auth.
              </p>
            </div>
          </div>
        )}

        {error && (
          <div className="mb-4 flex items-start gap-2.5 rounded-2xl border border-red-500/30 bg-red-500/10 p-3.5 text-xs text-red-200">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
            <span>{error}</span>
          </div>
        )}

        {successMsg && (
          <div className="mb-4 flex items-start gap-2.5 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-xs text-emerald-200">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
            <span>{successMsg}</span>
          </div>
        )}

        <button
          type="button"
          onClick={handleGoogleSignIn}
          disabled={oauthLoading || submitting}
          className="mw-interactive flex h-11 w-full items-center justify-center gap-2.5 rounded-full border border-[#1f2a40] bg-[#141b2b] px-4 text-sm font-semibold text-[#f8fafc] transition hover:border-[#38bdf8]/50 hover:bg-[#1b2438] disabled:opacity-60"
        >
          {oauthLoading ? (
            <Loader2 className="h-4 w-4 animate-spin text-[#38bdf8]" />
          ) : (
            <GoogleIcon />
          )}
          <span>Continue with Google</span>
        </button>

        <div className="my-5 flex items-center gap-3">
          <div className="h-px flex-1 bg-[#1f2a40]" />
          <span className="text-[11px] font-medium uppercase tracking-wider text-[#94a3b8]">
            or with email
          </span>
          <div className="h-px flex-1 bg-[#1f2a40]" />
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {isSignup && (
            <div className="space-y-1.5">
              <label
                htmlFor="display-name"
                className="block text-xs font-semibold text-[#94a3b8]"
              >
                Display name
              </label>
              <div className="relative flex items-center">
                <User className="pointer-events-none absolute left-3.5 h-4 w-4 text-[#94a3b8]" />
                <input
                  id="display-name"
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Ehtesham"
                  className="h-11 w-full rounded-xl border border-[#1f2a40] bg-[#07090f] pl-10 pr-4 text-sm text-[#f8fafc] placeholder-[#94a3b8]/50 outline-none transition focus:border-[#38bdf8] focus:ring-2 focus:ring-[#38bdf8]/20"
                />
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            <label
              htmlFor="email"
              className="block text-xs font-semibold text-[#94a3b8]"
            >
              Email address
            </label>
            <div className="relative flex items-center">
              <Mail className="pointer-events-none absolute left-3.5 h-4 w-4 text-[#94a3b8]" />
              <input
                id="email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="h-11 w-full rounded-xl border border-[#1f2a40] bg-[#07090f] pl-10 pr-4 text-sm text-[#f8fafc] placeholder-[#94a3b8]/50 outline-none transition focus:border-[#38bdf8] focus:ring-2 focus:ring-[#38bdf8]/20"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="password"
              className="block text-xs font-semibold text-[#94a3b8]"
            >
              Password
            </label>
            <div className="relative flex items-center">
              <Lock className="pointer-events-none absolute left-3.5 h-4 w-4 text-[#94a3b8]" />
              <input
                id="password"
                type={showPassword ? "text" : "password"}
                required
                minLength={6}
                autoComplete={isSignup ? "new-password" : "current-password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 6 characters"
                className="h-11 w-full rounded-xl border border-[#1f2a40] bg-[#07090f] pl-10 pr-11 text-sm text-[#f8fafc] placeholder-[#94a3b8]/50 outline-none transition focus:border-[#38bdf8] focus:ring-2 focus:ring-[#38bdf8]/20"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute right-3 rounded-lg p-1 text-[#94a3b8] hover:text-[#f8fafc]"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting || oauthLoading}
            className="mw-interactive flex h-11 w-full items-center justify-center gap-2 rounded-full bg-[#38bdf8] text-sm font-bold text-[#050811] shadow-[0_8px_24px_-6px_rgba(56,189,248,0.5)] transition hover:opacity-95 disabled:opacity-60"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>{isSignup ? "Create account" : "Sign in"}</span>
          </button>
        </form>

        <p className="mt-6 text-center text-xs text-[#94a3b8]">
          {isSignup ? "Already have an account? " : "New to MiraiWatch? "}
          <Link
            href={isSignup ? "/login" : "/signup"}
            className="font-semibold text-[#38bdf8] hover:underline underline-offset-4"
          >
            {isSignup ? "Sign in" : "Create one"}
          </Link>
        </p>
      </div>
    </div>
  );
}
