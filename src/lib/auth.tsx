import { Platform } from 'react-native';
import type { Session } from '@supabase/supabase-js';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import { supabase } from './supabase';
import type { Profile } from './types';

type SessionContext = {
  session: Session | null;
  profile: Profile | null;
  /** true indtil vi ved, om der er en gemt session */
  loading: boolean;
  refreshProfile: () => Promise<void>;
  signOut: () => Promise<void>;
};

const Ctx = createContext<SessionContext | null>(null);

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  const loadProfile = useCallback(async (userId: string) => {
    // Egen profil inkl. private felter (admin, mail-indstillinger) – kun via my_profile() (migration 0015)
    const { data, error } = await supabase.rpc('my_profile').maybeSingle();
    if (!error) return setProfile((data as Profile | null) ?? null);
    // Reserve, hvis migrationen ikke er kørt endnu
    const { data: fallback } = await supabase.from('profiles').select('*').eq('id', userId).maybeSingle();
    setProfile((fallback as Profile | null) ?? null);
  }, []);

  useEffect(() => {
    let active = true;

    supabase.auth.getSession().then(async ({ data }) => {
      if (!active) return;
      setSession(data.session);
      if (data.session) await loadProfile(data.session.user.id);
      if (active) setLoading(false);
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next);
      // Supabase-kald må ikke ske synkront inde i denne callback
      setTimeout(() => {
        if (next) loadProfile(next.user.id);
        else setProfile(null);
      }, 0);
    });

    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, [loadProfile]);

  const value = useMemo<SessionContext>(
    () => ({
      session,
      profile,
      loading,
      refreshProfile: async () => {
        if (session) await loadProfile(session.user.id);
      },
      signOut: async () => {
        await supabase.auth.signOut();
      },
    }),
    [session, profile, loading, loadProfile],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useSession() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useSession skal bruges inden i SessionProvider');
  return ctx;
}

/** Oversætter Supabase' engelske fejl til noget, brugeren kan forstå */
// Hvor linket i bekræftelsesmailen skal føre hen: den side, man oprettede sig fra (også localhost under test)
export function emailRedirect(): string {
  return Platform.OS === 'web' && typeof window !== 'undefined' ? window.location.origin : 'musiclinq://';
}

/** Send bekræftelsesmailen igen. Returnerer en fejltekst eller tom streng. */
export async function resendConfirmation(email: string): Promise<string> {
  const { error } = await supabase.auth.resend({ type: 'signup', email: email.trim(), options: { emailRedirectTo: emailRedirect() } });
  return error ? authErrorMessage(error) : '';
}

export function authErrorMessage(error: { message: string } | null | undefined): string {
  if (!error) return '';
  const m = error.message.toLowerCase();
  if (m.includes('invalid login credentials')) return 'Forkert e-mail eller adgangskode.';
  if (m.includes('email not confirmed')) return 'Bekræft din e-mail først – tjek din indbakke.';
  if (m.includes('already registered') || m.includes('already been registered'))
    return 'Der findes allerede en bruger med den e-mail.';
  if (m.includes('password should be at least')) return 'Adgangskoden skal være mindst 8 tegn.';
  if (m.includes('unable to validate email') || m.includes('invalid email'))
    return 'Det ligner ikke en rigtig e-mailadresse.';
  if (m.includes('rate limit') || m.includes('too many')) return 'Prøv igen om lidt.';
  if (m.includes('network') || m.includes('fetch')) return 'Ingen forbindelse. Tjek dit netværk.';
  return 'Der skete en fejl. Prøv igen.';
}
