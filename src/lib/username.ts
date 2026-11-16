import { supabase } from './supabase';

export const usernameRegex = /^[a-z0-9_]{3,30}$/;

const reserved = new Set([
  'admin',
  'musiclinq',
  'support',
  'hjaelp',
  'help',
  'login',
  'signup',
  'profil',
  'opslag',
  'beskeder',
  'mig',
  'p',
  'api',
]);

/** Laver et forslag til brugernavn ud fra et navn: "Maja Lindholm" → "majalindholm" */
export function suggestUsername(name: string): string {
  return name
    .toLowerCase()
    .replace(/æ/g, 'ae')
    .replace(/ø/g, 'oe')
    .replace(/å/g, 'aa')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9_]/g, '')
    .slice(0, 30);
}

export function usernameProblem(username: string): string | null {
  if (username.length < 3) return 'Mindst 3 tegn.';
  if (username.length > 30) return 'Højst 30 tegn.';
  if (!usernameRegex.test(username)) return 'Kun små bogstaver (a–z), tal og _.';
  if (reserved.has(username)) return 'Det brugernavn er optaget.';
  return null;
}

/** true hvis ingen anden end `exceptId` har brugernavnet */
export async function usernameAvailable(username: string, exceptId?: string): Promise<boolean> {
  const { data } = await supabase.from('profiles').select('id').eq('username', username).maybeSingle();
  return !data || data.id === exceptId;
}
