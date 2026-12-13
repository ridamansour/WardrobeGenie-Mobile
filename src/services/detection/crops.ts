/**
 * Each detected garment, cut out of its photo.
 *
 * The review screen used to show the whole photo beside every garment found
 * in it, so a flat lay of four pieces showed the same picture four times and
 * the user had to work out which part was meant. Each detection now carries
 * its own crop: the box, with a little room around it so a sleeve or a hem
 * is not clipped.
 *
 * Crops are written to the manipulator's cache. The ones the user keeps are
 * copied into the documents folder when saved (see `keepCrop`), so a
 * discarded batch leaves nothing behind that the OS will not clear.
 */

import { File, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

import type { Detection } from './index';

/** Extra room around the box, as a share of its size, on each side. */
const MARGIN = 0.06;

/** Crops are thumbnails and garment photos; this is plenty, and small. */
const DECODE_LIMIT = 1600;

/**
 * The same detections, each with a `cropUri`. Never throws: a garment without
 * a crop is shown with the whole photo, as before.
 */
export async function withCrops(uri: string, detections: Detection[]): Promise<Detection[]> {
  if (detections.length === 0) return detections;

  try {
    const photo = await ImageManipulator.manipulate(uri, {
      maxWidth: DECODE_LIMIT,
      maxHeight: DECODE_LIMIT,
    }).renderAsync();

    const out: Detection[] = [];
    for (const detection of detections) {
      const { left, top, right, bottom } = detection.box;
      const padX = (right - left) * MARGIN;
      const padY = (bottom - top) * MARGIN;
      const x0 = Math.max(0, Math.floor((left - padX) * photo.width));
      const y0 = Math.max(0, Math.floor((top - padY) * photo.height));
      const x1 = Math.min(photo.width, Math.ceil((right + padX) * photo.width));
      const y1 = Math.min(photo.height, Math.ceil((bottom + padY) * photo.height));

      if (x1 - x0 < 8 || y1 - y0 < 8) {
        out.push(detection);
        continue;
      }

      try {
        const rendered = await ImageManipulator.manipulate(photo)
          .crop({ originX: x0, originY: y0, width: x1 - x0, height: y1 - y0 })
          .renderAsync();
        const saved = await rendered.saveAsync({ format: SaveFormat.JPEG, compress: 0.9 });
        out.push({ ...detection, cropUri: saved.uri });
      } catch {
        out.push(detection);
      }
    }
    return out;
  } catch {
    return detections;
  }
}

/**
 * Copies a crop out of the cache into the documents folder, for a garment
 * being saved. Returns the new URI, or null when there was nothing to copy.
 */
export async function keepCrop(cropUri: string | null | undefined): Promise<string | null> {
  if (!cropUri) return null;
  try {
    const destination = new File(
      Paths.document,
      `garment-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`,
    );
    await new File(cropUri).copy(destination);
    return destination.uri;
  } catch {
    return null;
  }
}
