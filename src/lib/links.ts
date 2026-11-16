import type { LinkProvider, ProfileLinks } from './types';

export function detectProvider(url: string): LinkProvider {
  let host = '';
  try {
    host = new URL(url).hostname.replace(/^www\./, '').toLowerCase();
  } catch {
    return 'other';
  }
  if (host === 'open.spotify.com' || host.endsWith('spotify.com')) return 'spotify';
  if (host.endsWith('soundcloud.com')) return 'soundcloud';
  if (host.endsWith('youtube.com') || host === 'youtu.be') return 'youtube';
  return 'other';
}

export const providerLabel: Record<LinkProvider, string> = {
  spotify: 'Spotify',
  soundcloud: 'SoundCloud',
  youtube: 'YouTube',
  other: 'Link',
};

/** Sætter https:// på, hvis det mangler, og tjekker at det ligner en adresse */
export function normalizeUrl(input: string): string | null {
  const t = input.trim();
  if (!t) return null;
  const withScheme = /^https?:\/\//i.test(t) ? t : `https://${t}`;
  try {
    const u = new URL(withScheme);
    if (!u.hostname.includes('.')) return null;
    return u.toString();
  } catch {
    return null;
  }
}

export const profileLinkFields: { key: keyof ProfileLinks; label: string; placeholder: string }[] = [
  { key: 'spotify', label: 'Spotify', placeholder: 'open.spotify.com/artist/…' },
  { key: 'soundcloud', label: 'SoundCloud', placeholder: 'soundcloud.com/…' },
  { key: 'youtube', label: 'YouTube', placeholder: 'youtube.com/@…' },
  { key: 'instagram', label: 'Instagram', placeholder: 'instagram.com/…' },
  { key: 'website', label: 'Hjemmeside', placeholder: 'dinside.dk' },
];
