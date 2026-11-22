import type { DepartmentKey } from '@/constants/departments';

import { supabase } from './supabase';

/** Tal for én afdeling (migration 0025) */
export type DeptStat = {
  department: DepartmentKey | 'andet';
  /** Forskellige personer, man har arbejdet for */
  people: number;
  /** Gennemførte aftaler */
  jobs: number;
  /** Afholdte lektioner (en pakke på 10 tæller som 10) */
  lessons: number;
  /** Personer, der har booket mere end én gang */
  repeat: number;
};

// Det, der gør en profil troværdig. Kommer fra RPC'en profile_trust (migration 0013).
export type Trust = {
  /** Antal forskellige personer, man har arbejdet for */
  completed_jobs: number;
  stats?: DeptStat[];
  email_confirmed: boolean;
  member_since: string;
  portfolio_count: number;
  audio_count: number;
  has_avatar: boolean;
  has_bio: boolean;
  link_count: number;
  rating_avg: number | null;
  rating_count: number;
};

export async function fetchTrust(profileId: string): Promise<Trust | null> {
  const { data, error } = await supabase.rpc('profile_trust', { p: profileId });
  if (error || !data) return null;
  return data as Trust;
}

export type TrustCheck = {
  key: string;
  ok: boolean;
  title: string;
  detail: string;
  /** Hvor ejeren kan rette det, hvis det mangler */
  fix?: '/profil/portefolje' | '/profil/rediger';
  /** Teksten på linket til at rette det */
  fixLabel?: string;
};

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export function trustChecks(t: Trust): TrustCheck[] {
  return [
    {
      key: 'jobs',
      ok: t.completed_jobs > 0,
      title: t.completed_jobs > 0 ? `Har arbejdet for ${plural(t.completed_jobs, 'person', 'personer')}` : 'Ingen gennemførte aftaler endnu',
      detail: t.stats?.length
        ? `${t.stats.map(deptStatText).join('. ')}. Aftaler lavet på Musiclinq – bekræftet af begge parter.`
        : 'Aftaler lavet på Musiclinq – bekræftet af begge parter.',
    },
    {
      key: 'reviews',
      ok: t.rating_count > 0,
      title:
        t.rating_count > 0
          ? `★ ${(t.rating_avg ?? 0).toFixed(1).replace('.', ',')} fra ${plural(t.rating_count, 'anmeldelse', 'anmeldelser')}`
          : 'Ingen anmeldelser endnu',
      detail: 'Kun fra folk, der har gennemført en aftale med personen.',
    },
    {
      key: 'email',
      ok: t.email_confirmed,
      title: t.email_confirmed ? 'E-mail bekræftet' : 'E-mail ikke bekræftet',
      detail: 'Personen har bekræftet sin e-mailadresse.',
    },
    {
      key: 'portfolio',
      ok: t.portfolio_count > 0,
      title:
        t.portfolio_count > 0
          ? `${plural(t.portfolio_count, 'ting', 'ting')} i porteføljen${t.audio_count ? ` · ${plural(t.audio_count, 'lydklip', 'lydklip')}` : ''}`
          : 'Ingen lydklip, billeder eller videoer i porteføljen',
      detail: 'Hør og se, hvad personen har lavet, før I skriver sammen.',
      fix: '/profil/portefolje',
      fixLabel: 'Tilføj lydklip, billeder eller links',
    },
    {
      key: 'links',
      ok: t.link_count > 0,
      title:
        t.link_count > 0
          ? `${plural(t.link_count, 'link', 'links')} til fx Spotify, YouTube eller Instagram`
          : 'Ingen links til Spotify, YouTube, Instagram e.l.',
      detail: 'Musik og profiler andre steder, så man kan høre mere og se, at personen er ægte.',
      fix: '/profil/rediger',
      fixLabel: 'Tilføj links på din profil',
    },
    {
      key: 'profile',
      ok: t.has_avatar && t.has_bio,
      title:
        t.has_avatar && t.has_bio
          ? 'Profilbillede og beskrivelse'
          : !t.has_avatar && !t.has_bio
            ? 'Mangler profilbillede og beskrivelse'
            : !t.has_avatar
              ? 'Mangler profilbillede'
              : 'Mangler beskrivelse',
      detail: 'Et rigtigt billede og et par linjer om sig selv.',
      fix: '/profil/rediger',
      fixLabel: !t.has_avatar && !t.has_bio ? 'Tilføj billede og beskrivelse' : !t.has_avatar ? 'Tilføj et profilbillede' : 'Skriv en beskrivelse',
    },
  ];
}

export function trustLevel(t: Trust): { score: number; max: number; label: string } {
  const checks = trustChecks(t);
  const score = checks.filter((c) => c.ok).length;
  const label = score >= 5 ? 'Stærk profil' : score >= 3 ? 'God profil' : 'Ny profil';
  return { score, max: checks.length, label };
}

export function memberSince(t: Trust): string {
  return new Date(t.member_since).toLocaleDateString('da-DK', { month: 'long', year: 'numeric' });
}

/** Tallene, der giver mening for hver afdeling */
export function deptStatParts(s: DeptStat): { value: number; label: string }[] {
  const p = (value: number, one: string, many: string) => ({ value, label: value === 1 ? one : many });
  const parts =
    s.department === 'undervisning'
      ? [p(s.people, 'elev', 'elever'), p(s.lessons, 'lektion', 'lektioner')]
      : s.department === 'livemusik'
        ? [p(s.jobs, 'arrangement', 'arrangementer'), p(s.people, 'kunde', 'kunder')]
        : s.department === 'produktion'
          ? [p(s.jobs, 'opgave', 'opgaver'), p(s.people, 'kunde', 'kunder')]
          : s.department === 'band'
            ? [p(s.people, 'band', 'bands'), p(s.jobs, 'aftale', 'aftaler')]
            : [p(s.jobs, 'opgave', 'opgaver')];
  if (s.repeat > 0) parts.push({ value: s.repeat, label: 'kom igen' });
  return parts;
}

/** Fx "12 elever · 140 lektioner · 3 kom igen" */
export function deptStatText(s: DeptStat): string {
  return deptStatParts(s)
    .map((x) => `${x.value} ${x.label}`)
    .join(' · ');
}
