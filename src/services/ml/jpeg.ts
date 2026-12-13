/**
 * Getting pixels out of a photo in React Native.
 *
 * React Native has no way to hand you a JPEG's pixels. So an image is cropped
 * and resized by the native image manipulator (fast, and it keeps the
 * full-size bitmap out of JavaScript), re-encoded as a small JPEG, and that
 * one is decoded here. Shared by the detector and the embedder.
 */

import type { ImageResult } from 'expo-image-manipulator';
import { decode } from 'jpeg-js';

export type Pixels = {
  /** RGBA, row-major, `width * height * 4` bytes. */
  data: Uint8Array;
  width: number;
  height: number;
};

/** Decodes a manipulator result saved with `base64: true`. */
export function pixelsOf(saved: ImageResult): Pixels {
  if (!saved.base64) throw new Error('the resized photo came back without data');

  const raw = decode(base64ToBytes(saved.base64), { useTArray: true, formatAsRGBA: true });
  return {
    data: raw.data as unknown as Uint8Array,
    width: raw.width,
    height: raw.height,
  };
}

/**
 * Writes RGBA pixels into a planar, normalised RGB tensor at `offset`.
 *
 * One pass with the channel offsets precomputed: this is the hottest loop in
 * either model's preprocessing.
 */
export function writePlanar(
  pixels: Pixels,
  mean: readonly number[],
  std: readonly number[],
  target: Float32Array,
  offset = 0,
): void {
  const count = pixels.width * pixels.height;
  const r = offset;
  const g = offset + count;
  const b = offset + count * 2;
  const data = pixels.data;

  for (let i = 0; i < count; i += 1) {
    const p = i * 4;
    target[r + i] = (data[p] / 255 - mean[0]) / std[0];
    target[g + i] = (data[p + 1] / 255 - mean[1]) / std[1];
    target[b + i] = (data[p + 2] / 255 - mean[2]) / std[2];
  }
}

/**
 * Shrinks by a whole factor, averaging each `factor × factor` block.
 *
 * The native resize is bilinear with no antialiasing, which on a large
 * downscale samples a handful of source pixels and skips the rest. CLIP
 * noticed: on real garment crops it moved vectors to a cosine of 0.89 with
 * the processor the API used. Resizing natively to 4× the target and
 * averaging down here brought the worst case to 0.985.
 */
export function boxDownsample(pixels: Pixels, factor: number): Pixels {
  if (factor <= 1) return pixels;

  const width = Math.floor(pixels.width / factor);
  const height = Math.floor(pixels.height / factor);
  const data = new Uint8Array(width * height * 4);
  const source = pixels.data;
  const area = factor * factor;

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      let r = 0;
      let g = 0;
      let b = 0;
      for (let dy = 0; dy < factor; dy += 1) {
        let p = ((y * factor + dy) * pixels.width + x * factor) * 4;
        for (let dx = 0; dx < factor; dx += 1, p += 4) {
          r += source[p];
          g += source[p + 1];
          b += source[p + 2];
        }
      }
      const q = (y * width + x) * 4;
      data[q] = Math.round(r / area);
      data[q + 1] = Math.round(g / area);
      data[q + 2] = Math.round(b / area);
      data[q + 3] = 255;
    }
  }

  return { data, width, height };
}

/**
 * Base64 → bytes.
 *
 * Hermes has `atob`, but it yields a string of char codes that then has to be
 * walked anyway; going straight to a typed array skips building a 700 KB
 * intermediate string.
 */
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

export function base64ToBytes(input: string): Uint8Array {
  // Padding goes with the other non-alphabet characters (Android may also
  // wrap lines); the byte count then follows from the symbols alone. An
  // earlier version stripped `=` and *also* subtracted it, which cut the
  // last byte off every JPEG — its end-of-image marker — and jpeg-js then
  // failed with "unknown JPEG marker 0".
  const clean = input.replace(/[^A-Za-z0-9+/]/g, '');
  const length = Math.floor((clean.length * 3) / 4);
  const bytes = new Uint8Array(length);

  const value = (i: number) => (i < clean.length ? B64.indexOf(clean[i]) : 0);

  let byte = 0;
  for (let i = 0; i < clean.length; i += 4) {
    const chunk = (value(i) << 18) | (value(i + 1) << 12) | (value(i + 2) << 6) | value(i + 3);

    if (byte < length) bytes[byte++] = (chunk >> 16) & 0xff;
    if (byte < length) bytes[byte++] = (chunk >> 8) & 0xff;
    if (byte < length) bytes[byte++] = chunk & 0xff;
  }

  return bytes;
}
