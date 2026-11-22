// Genkend SoundCloud- og Spotify-links og lav en afspiller-URL, så man kan lytte direkte på siden

export type MusicInfo = { provider: 'soundcloud' | 'spotify'; embed: string; height: number };

export function parseMusic(url: string): MusicInfo | null {
  const u = url.trim();
  // SoundCloud: et nummer, en profil eller en playliste (også korte on.soundcloud.com-links)
  if (/^(https?:\/\/)?((www|m)\.)?(soundcloud\.com|on\.soundcloud\.com)\/.+/i.test(u)) {
    const full = /^https?:\/\//i.test(u) ? u : `https://${u}`;
    const isSet = /\/sets\//.test(full);
    return {
      provider: 'soundcloud',
      embed: `https://w.soundcloud.com/player/?url=${encodeURIComponent(full)}&color=%23161513&auto_play=false&hide_related=true&show_comments=false&show_user=true&show_reposts=false&visual=false`,
      height: isSet ? 300 : 166,
    };
  }
  // Spotify: nummer, album, playliste, kunstner eller episode
  const sp = u.match(/open\.spotify\.com\/(?:intl-[a-z]+\/)?(track|album|playlist|artist|episode|show)\/([A-Za-z0-9]+)/);
  if (sp) {
    const [, type, id] = sp;
    return { provider: 'spotify', embed: `https://open.spotify.com/embed/${type}/${id}`, height: type === 'track' || type === 'episode' ? 152 : 352 };
  }
  return null;
}

export const isMusicUrl = (url: string) => parseMusic(url) !== null;
