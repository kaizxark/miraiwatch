"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { AuthChangeEvent, Session, User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import { getSupabaseConfig } from "@/lib/supabase/config";
import {
  invalidateWatchHistoryCache,
  syncLocalHistoryToSupabase,
} from "@/lib/supabase/history";
import type { UserProfile } from "@/lib/supabase/types";

interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  watchlistIds: Record<string, boolean> | null;
  watchlistLoaded: boolean;
  loading: boolean;
  isConfigured: boolean;
  refreshProfile: () => Promise<void>;
  setWatchlistSaved: (animeId: string, saved: boolean) => void;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  profile: null,
  watchlistIds: null,
  watchlistLoaded: false,
  loading: true,
  isConfigured: false,
  refreshProfile: async () => {},
  setWatchlistSaved: () => {},
  signOut: async () => {},
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const { isConfigured } = getSupabaseConfig();
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [watchlistIds, setWatchlistIds] = useState<Record<
    string,
    boolean
  > | null>(null);
  const [watchlistLoaded, setWatchlistLoaded] = useState(false);
  const [loading, setLoading] = useState(isConfigured);

  const loadedProfileUserRef = useRef<string | null>(null);
  const inflightProfileRef = useRef<{
    userId: string;
    promise: Promise<void>;
  } | null>(null);
  const loadedWatchlistUserRef = useRef<string | null>(null);
  const inflightWatchlistRef = useRef<{
    userId: string;
    promise: Promise<void>;
  } | null>(null);

  const loadProfile = useCallback(async (userId: string, force = false) => {
    const supabase = createClient();
    if (!supabase) return;

    if (!force && loadedProfileUserRef.current === userId) return;
    if (!force && inflightProfileRef.current?.userId === userId) {
      return inflightProfileRef.current.promise;
    }

    const promise = (async () => {
      const { data } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", userId)
        .maybeSingle();

      loadedProfileUserRef.current = userId;
      if (data) {
        setProfile(data as UserProfile);
      }
    })();

    inflightProfileRef.current = { userId, promise };
    try {
      await promise;
    } finally {
      if (inflightProfileRef.current?.promise === promise) {
        inflightProfileRef.current = null;
      }
    }
  }, []);

  const loadWatchlistIds = useCallback(async (userId: string) => {
    const supabase = createClient();
    if (!supabase) return;

    if (loadedWatchlistUserRef.current === userId) return;
    if (inflightWatchlistRef.current?.userId === userId) {
      return inflightWatchlistRef.current.promise;
    }

    const promise = (async () => {
      const { data, error } = await supabase
        .from("watchlist")
        .select("anime_id")
        .eq("user_id", userId);

      loadedWatchlistUserRef.current = userId;
      if (!error && Array.isArray(data)) {
        const map: Record<string, boolean> = {};
        for (const row of data as { anime_id: string }[]) {
          map[row.anime_id] = true;
        }
        setWatchlistIds(map);
      }
      setWatchlistLoaded(true);
    })();

    inflightWatchlistRef.current = { userId, promise };
    try {
      await promise;
    } finally {
      if (inflightWatchlistRef.current?.promise === promise) {
        inflightWatchlistRef.current = null;
      }
    }
  }, []);

  const setWatchlistSaved = useCallback((animeId: string, saved: boolean) => {
    setWatchlistIds((prev) => {
      const next = { ...(prev ?? {}) };
      if (saved) {
        next[animeId] = true;
      } else {
        delete next[animeId];
      }
      return next;
    });
    setWatchlistLoaded(true);
  }, []);

  const refreshProfile = useCallback(async () => {
    if (!user) return;
    await loadProfile(user.id, true);
  }, [user, loadProfile]);

  useEffect(() => {
    const supabase = createClient();
    if (!supabase) {
      return;
    }

    let mounted = true;

    supabase.auth
      .getSession()
      .then((res: { data: { session: Session | null } }) => {
        if (!mounted) return;
        const currentUser = res.data.session?.user ?? null;
        setUser(currentUser);
        if (currentUser) {
          void loadProfile(currentUser.id);
          void loadWatchlistIds(currentUser.id);
        } else {
          loadedProfileUserRef.current = null;
          loadedWatchlistUserRef.current = null;
          setProfile(null);
          setWatchlistIds(null);
          setWatchlistLoaded(false);
        }
        setLoading(false);
      })
      .catch(() => {
        if (mounted) setLoading(false);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(
      (event: AuthChangeEvent, session: Session | null) => {
        if (!mounted) return;
        const nextUser = session?.user ?? null;
        setUser(nextUser);
        setLoading(false);

        if (nextUser) {
          void loadProfile(nextUser.id);
          void loadWatchlistIds(nextUser.id);
          if (event === "SIGNED_IN") {
            syncLocalHistoryToSupabase(nextUser.id).catch(() => {});
          }
        } else {
          loadedProfileUserRef.current = null;
          loadedWatchlistUserRef.current = null;
          setProfile(null);
          setWatchlistIds(null);
          setWatchlistLoaded(false);
          invalidateWatchHistoryCache();
        }
      }
    );

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [loadProfile, loadWatchlistIds]);

  const signOut = useCallback(async () => {
    const supabase = createClient();
    if (!supabase) return;
    await supabase.auth.signOut();
    loadedProfileUserRef.current = null;
    loadedWatchlistUserRef.current = null;
    setUser(null);
    setProfile(null);
    setWatchlistIds(null);
    setWatchlistLoaded(false);
    invalidateWatchHistoryCache();
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        watchlistIds,
        watchlistLoaded,
        loading,
        isConfigured,
        refreshProfile,
        setWatchlistSaved,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
