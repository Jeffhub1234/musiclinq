import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import type { ImagePickerAsset } from 'expo-image-picker';

import type { PickedFile } from './upload';

/**
 * Gør et valgt billede mindre før upload (telefonfotos er ofte 3–4 MB).
 * Den længste side bliver højst `max` pixels, og billedet gemmes som JPEG.
 * Fejler det, bruges originalen.
 */
export async function shrinkImage(asset: ImagePickerAsset, max = 1600): Promise<PickedFile> {
  const original: PickedFile = { uri: asset.uri, file: asset.file, mimeType: asset.mimeType, name: asset.fileName };
  try {
    const w = asset.width || 0;
    const h = asset.height || 0;
    const ctx = ImageManipulator.manipulate(asset.uri);
    if (w > max || h > max) ctx.resize(w >= h ? { width: max } : { height: max });
    const ref = await ctx.renderAsync();
    const out = await ref.saveAsync({ compress: 0.8, format: SaveFormat.JPEG });
    return { uri: out.uri, mimeType: 'image/jpeg', name: 'billede.jpg' };
  } catch {
    return original;
  }
}
