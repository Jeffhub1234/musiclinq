import { File } from 'expo-file-system';
import { Platform } from 'react-native';

import { supabase } from './supabase';

export type PickedFile = {
  uri: string;
  /** Kun på web */
  file?: Blob | File;
  mimeType?: string | null;
  name?: string | null;
  size?: number | null;
};

type Bucket = 'avatars' | 'portfolio' | 'listing-media';

const extByMime: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'audio/mpeg': 'mp3',
  'audio/mp3': 'mp3',
  'audio/mp4': 'm4a',
  'audio/x-m4a': 'm4a',
  'audio/m4a': 'm4a',
  'audio/aac': 'aac',
  'audio/wav': 'wav',
  'audio/x-wav': 'wav',
  'audio/wave': 'wav',
  'audio/ogg': 'ogg',
  'audio/flac': 'flac',
  'audio/x-flac': 'flac',
};

const mimeByExt: Record<string, string> = Object.fromEntries(
  Object.entries(extByMime).map(([mime, ext]) => [ext, mime]),
);

function extOf(name: string | null | undefined): string {
  const m = /\.([a-z0-9]+)$/i.exec(name ?? '');
  return m ? m[1]!.toLowerCase() : '';
}

/** Læser den valgte fil ind i hukommelsen og finder dens type */
async function readPicked(picked: PickedFile): Promise<{ data: ArrayBuffer | Blob; contentType: string; ext: string }> {
  const nameExt = extOf(picked.name) || extOf(picked.uri.split('?')[0]);
  let contentType = picked.mimeType || mimeByExt[nameExt] || '';

  if (Platform.OS === 'web') {
    const blob = picked.file ?? (await (await fetch(picked.uri)).blob());
    contentType = contentType || blob.type;
    return { data: blob, contentType, ext: extByMime[contentType] ?? nameExt ?? 'bin' };
  }

  // Telefon: expo-file-system's File-klasse læser filen fra cachen
  const file = new File(picked.uri);
  const data = await file.arrayBuffer();
  contentType = contentType || file.type;
  return { data, contentType, ext: extByMime[contentType] ?? nameExt ?? 'bin' };
}

/**
 * Uploader en fil til brugerens egen mappe i en bucket og giver den offentlige URL tilbage.
 * Stien er `<bruger-id>/<tidsstempel>-<tilfældigt>.<ext>`, så RLS kan tjekke ejerskab på mappen.
 */
export async function uploadFile(bucket: Bucket, userId: string, picked: PickedFile) {
  const { data, contentType, ext } = await readPicked(picked);
  const path = `${userId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;

  const { error } = await supabase.storage.from(bucket).upload(path, data, { contentType, upsert: false });
  if (error) throw error;

  const { data: pub } = supabase.storage.from(bucket).getPublicUrl(path);
  return { path, url: pub.publicUrl, contentType };
}

export async function removeFile(bucket: Bucket, path: string) {
  const { error } = await supabase.storage.from(bucket).remove([path]);
  if (error) throw error;
}

/** Finder stien i en bucket ud fra en offentlig URL (bruges til at slette gamle avatarer) */
export function pathFromPublicUrl(bucket: Bucket, url: string | null | undefined): string | null {
  if (!url) return null;
  const marker = `/object/public/${bucket}/`;
  const i = url.indexOf(marker);
  return i === -1 ? null : decodeURIComponent(url.slice(i + marker.length).split('?')[0]!);
}

export function uploadErrorMessage(error: unknown): string {
  const m = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
  if (m.includes('exceeded the maximum allowed size') || m.includes('payload too large')) return 'Filen er for stor.';
  if (m.includes('mime type') || m.includes('not supported')) return 'Den filtype kan vi ikke tage imod.';
  if (m.includes('højst 5')) return 'Du kan højst have 5 uploadede lydklip. Slet et først.';
  if (m.includes('network') || m.includes('fetch')) return 'Ingen forbindelse. Prøv igen.';
  return 'Upload mislykkedes. Prøv igen.';
}
