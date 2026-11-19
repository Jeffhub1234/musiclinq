// Genkend YouTube- og Vimeo-links og lav en indlejrings-URL

export type VideoInfo = { provider: 'youtube' | 'vimeo'; id: string; embed: string; thumb: string | null };

export function parseVideo(url: string): VideoInfo | null {
  const u = url.trim();
  const yt =
    u.match(/(?:youtube\.com\/watch\?(?:.*&)?v=|youtu\.be\/|youtube\.com\/(?:shorts|embed)\/)([A-Za-z0-9_-]{11})/) ?? null;
  if (yt) {
    const id = yt[1]!;
    return { provider: 'youtube', id, embed: `https://www.youtube-nocookie.com/embed/${id}`, thumb: `https://img.youtube.com/vi/${id}/hqdefault.jpg` };
  }
  const vm = u.match(/vimeo\.com\/(?:video\/)?(\d+)/);
  if (vm) {
    const id = vm[1]!;
    return { provider: 'vimeo', id, embed: `https://player.vimeo.com/video/${id}`, thumb: null };
  }
  return null;
}

export function isVideoUrl(url: string): boolean {
  return parseVideo(url) !== null;
}
