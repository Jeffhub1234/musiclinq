import { supabase } from './supabase';

export type News = { id: string; title: string; body: string; published: boolean; created_at: string };

/** Nyheder fra Musiclinq, nyeste først (migration 0036) – tom liste, hvis tabellen ikke findes endnu */
export async function fetchNews(limit = 50): Promise<News[]> {
  const { data, error } = await supabase.from('news').select('*').order('created_at', { ascending: false }).limit(limit);
  if (error) return [];
  return (data as News[]) ?? [];
}

export const newsDate = (iso: string) => new Date(iso).toLocaleDateString('da-DK', { day: 'numeric', month: 'long', year: 'numeric' });

/** Bekræft e-mail senere (migration 0036) */
export async function requestEmailVerification(): Promise<string | null> {
  const { error } = await supabase.rpc('request_email_verification');
  if (!error) return null;
  return /[æøå]|mail|bekræft/i.test(error.message) ? error.message : 'Kunne ikke sende mailen. Prøv igen om lidt.';
}

export async function verifyEmail(token: string): Promise<boolean> {
  const { data, error } = await supabase.rpc('verify_email', { token });
  return !error && data === true;
}
