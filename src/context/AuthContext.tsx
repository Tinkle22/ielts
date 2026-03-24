/* eslint-disable react-hooks/exhaustive-deps */
"use client";

import React, { createContext, useContext, useEffect, useState } from 'react';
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
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingProfile, setLoadingProfile] = useState(false);
  const router = useRouter();
  const pathname = usePathname();
  const [supabase] = useState(() => createClient());

  // Helper to fetch profile
  const fetchProfile = async (userId: string) => {
    setLoadingProfile(true);
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .single();
      
      if (error) {
        console.error('Error fetching profile:', error);
      } else {
        setProfile(data);
      }
    } catch (err) {
      console.error('Unexpected error fetching profile:', err);
    } finally {
      setLoadingProfile(false);
    }
  };

  useEffect(() => {
    let isMounted = true;

    const initSession = async () => {
      try {
        const { data } = await supabase.auth.getSession();
        if (!isMounted) return;
        setSession(data.session ?? null);
        setUser(data.session?.user ?? null);
        if (data.session?.user) {
          await fetchProfile(data.session.user.id);
        } else {
          setProfile(null);
        }
      } catch (err) {
        if (!isMounted) return;
        console.error('Error initializing session:', err);
        setProfile(null);
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    void initSession();

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        setSession(session);
        setUser(session?.user ?? null);
        
        if (session?.user) {
          await fetchProfile(session.user.id);
        } else {
          setProfile(null);
        }
        
        setLoading(false);
      }
    );

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, [supabase]);

  const signInWithGoogle = async () => {
    const redirectTo = `${getSiteUrl()}/auth/callback`;
    console.log('Google Sign-In Redirect URL:', redirectTo);
    
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo,
      },
    });
    if (error) throw error;
  };

  const signInWithEmail = async (email: string) => {
    const redirectTo = `${getSiteUrl()}/auth/callback`;
    
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: {
        emailRedirectTo: redirectTo,
      },
    });
    if (error) throw error;
  };

  const signOut = async () => {
    // Cleanly invalidate the server-side session record before signing out
    try {
      await fetch('/api/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'end' }),
        credentials: 'include',
      })
    } catch {
      // best-effort; proceed with sign-out regardless
    }
    await supabase.auth.signOut();
    setProfile(null);
    router.push('/login');
  };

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
      console.error('Error updating profile:', err);
      // Revert on error if needed, or just let the re-fetch handle it
      await fetchProfile(user.id);
      throw err;
    }
  };

  // Route Guard Logic for Missing Target Band
  useEffect(() => {
    if (!loading && !loadingProfile && user && profile) {
      // If user is logged in, profile is loaded, but no target band
      // And we are not already on the onboarding page
      if (!profile.target_band && pathname !== '/onboarding') {
        router.push('/onboarding');
      }
      // If user has target band and tries to go to onboarding, redirect to dashboard
      // (Optional, but good UX)
      if (profile.target_band && pathname === '/onboarding') {
        router.push('/dashboard');
      }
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
      supabase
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
