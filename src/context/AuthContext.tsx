/* eslint-disable react-hooks/exhaustive-deps */
"use client";

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { User, Session, SupabaseClient } from '@supabase/supabase-js';
import { createClient } from '@/lib/supabaseClient';
import { useRouter, usePathname } from 'next/navigation';
import { getSiteUrl } from '@/lib/utils';

export interface Profile {
  id: string;
  email: string | null;
  target_band: string | null;
  created_at: string;
  role?: 'user' | 'admin';
  disabled?: boolean;
}

interface AuthContextType {
  user: User | null;
  session: Session | null;
  profile: Profile | null;
  /** True until both the auth session AND the profile have been resolved for the first time. */
  loading: boolean;
  loadingProfile: boolean;
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string) => Promise<void>;
  signOut: () => Promise<void>;
  updateTargetBand: (band: string) => Promise<void>;
  supabase: SupabaseClient;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser]               = useState<User | null>(null);
  const [session, setSession]         = useState<Session | null>(null);
  const [profile, setProfile]         = useState<Profile | null>(null);
  // loading = true until the very first auth+profile resolution is done
  const [loading, setLoading]         = useState(true);
  const [loadingProfile, setLoadingProfile] = useState(false);

  const router   = useRouter();
  const pathname = usePathname();
  const [supabase] = useState(() => createClient());

  // isMounted ref — prevents state updates after unmount
  const isMountedRef = useRef(true);
  useEffect(() => {
    isMountedRef.current = true;
    return () => { isMountedRef.current = false; };
  }, []);

  // ── fetchProfile ─────────────────────────────────────────────────────────
  // Returns the fetched profile (or null on error) so callers can await it
  // before marking loading=false.
  const fetchProfile = useCallback(async (userId: string): Promise<Profile | null> => {
    if (!isMountedRef.current) return null;
    setLoadingProfile(true);
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .single();

      if (!isMountedRef.current) return null;

      if (error) {
        console.error('[Auth] Error fetching profile:', error);
        return null;
      }
      setProfile(data as Profile);
      return data as Profile;
    } catch (err) {
      console.error('[Auth] Unexpected error fetching profile:', err);
      return null;
    } finally {
      if (isMountedRef.current) {
        setLoadingProfile(false);
      }
    }
  }, [supabase]);

  // ── Bootstrap: one-time init + real-time auth listener ───────────────────
  useEffect(() => {
    let mounted = true;

    const initAuth = async () => {
      try {
        const { data: { session: currentSession } } = await supabase.auth.getSession();
        if (!mounted) return;
        setSession(currentSession ?? null);
        setUser(currentSession?.user ?? null);
        if (currentSession?.user) {
          await fetchProfile(currentSession.user.id);
        } else {
          setProfile(null);
        }
      } catch (err) {
        console.error('[Auth] Error getting session config', err);
      } finally {
        if (mounted) setLoading(false);
      }
    };

    initAuth();

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, newSession) => {
        if (event === 'INITIAL_SESSION') return; // handled by explicitly calling getSession
        if (!mounted) return;

        setSession(newSession ?? null);
        setUser(newSession?.user ?? null);
        if (newSession?.user) {
          await fetchProfile(newSession.user.id);
        } else {
          setProfile(null);
        }
      }
    );

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [supabase, fetchProfile]);

  // ── signInWithGoogle ──────────────────────────────────────────────────────
  const signInWithGoogle = async () => {
    const redirectTo = `${getSiteUrl()}/auth/callback`;
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo },
    });
    if (error) throw error;
  };

  // ── signInWithEmail (magic link) ──────────────────────────────────────────
  const signInWithEmail = async (email: string) => {
    const redirectTo = `${getSiteUrl()}/auth/callback`;
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: { emailRedirectTo: redirectTo },
    });
    if (error) throw error;
  };

  // ── signOut ───────────────────────────────────────────────────────────────
  const signOut = async () => {
    // Cleanly invalidate the server-side session record before signing out
    try {
      await fetch('/api/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'end' }),
        credentials: 'include',
      });
    } catch {
      // best-effort; proceed with sign-out regardless
    }
    await supabase.auth.signOut();
    if (isMountedRef.current) {
      setProfile(null);
    }
    router.push('/login');
  };

  // ── updateTargetBand ──────────────────────────────────────────────────────
  const updateTargetBand = async (band: string) => {
    if (!user) return;

    // Optimistic update
    setProfile(prev => prev ? { ...prev, target_band: band } : null);

    try {
      const { error } = await supabase
        .from('profiles')
        .update({ target_band: band })
        .eq('id', user.id);

      if (error) throw error;

      // Re-fetch to ensure sync
      await fetchProfile(user.id);
    } catch (err) {
      console.error('[Auth] Error updating target band:', err);
      await fetchProfile(user.id);
      throw err;
    }
  };

  // ── Route guard: redirect if target_band is missing ──────────────────────
  // Only fires once auth AND profile are fully resolved (loading=false,
  // loadingProfile=false) to prevent spurious redirects.
  useEffect(() => {
    if (loading || loadingProfile) return;   // still resolving — do nothing
    if (!user) return;                        // not logged in — middleware handles it
    if (!profile) return;                     // profile not yet fetched

    if (!profile.target_band && pathname !== '/onboarding') {
      router.push('/onboarding');
    } else if (profile.target_band && pathname === '/onboarding') {
      router.push('/dashboard');
    }
  }, [user, profile, loading, loadingProfile, pathname, router]);

  return (
    <AuthContext.Provider value={{
      user,
      session,
      profile,
      loading,
      loadingProfile,
      signInWithGoogle,
      signInWithEmail,
      signOut,
      updateTargetBand,
      supabase,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
