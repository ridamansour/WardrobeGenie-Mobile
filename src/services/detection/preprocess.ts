/**
 * A photograph on disk, turned into the numbers the network expects.
 *
 * Three steps, and the middle one is the awkward part: React Native has no
 * way to hand you a JPEG's pixels. So the photo is resized by the native
 * image manipulator (fast, and it keeps the full-size bitmap out of
 * JavaScript), re-encoded as a small JPEG, and that one is decoded in JS.
 * Decoding 512×864 costs a few tens of milliseconds, against seconds for the
 * 12-megapixel original — which is the whole reason for the round trip.
 *
 * The decoded pixels are returned alongside the tensor, because the colour of
 * each garment is read from the same buffer rather than decoding twice.
 */

import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { decode } from 'jpeg-js';

import { modelMeta } from './session';

export type Pixels = {
  /** RGBA, row-major, `width * height * 4` bytes. */
  data: Uint8Array;
  width: number;
  height: number;
};

export type Prepared = {
  /** NCHW float input, normalised: `1 × 3 × height × width`. */
  tensor: Float32Array;
  pixels: Pixels;
};

/** Quality for the intermediate JPEG. Lower would start costing detections. */
const INTERMEDIATE_QUALITY = 0.9;

/**
 * Resize, decode and normalise one photo.
 *
 * The image is squashed to the model's exact input rather than letter-boxed.
 * Fashionpedia photographs are shot at every aspect ratio and the network was
 * trained on the processor's plain resize, so matching that is more faithful
 * than padding — and it keeps the box coordinates a simple fraction of the
 * original, with no offset to undo.
 */
export async function prepare(uri: string): Promise<Prepared> {
  const { inputHeight, inputWidth, mean, std } = modelMeta;

  const context = ImageManipulator.manipulate(uri);
  context.resize({ width: inputWidth, height: inputHeight });
  const rendered = await context.renderAsync();
  const saved = await rendered.saveAsync({
    format: SaveFormat.JPEG,
    compress: INTERMEDIATE_QUALITY,
    base64: true,
  });

  if (!saved.base64) throw new Error('the resized photo came back without data');

  const raw = decode(base64ToBytes(saved.base64), { useTArray: true, formatAsRGBA: true });
  const pixels: Pixels = {
    data: raw.data as unknown as Uint8Array,
    width: raw.width,
    height: raw.height,
  };

  const count = raw.width * raw.height;
  const tensor = new Float32Array(3 * count);

  // Interleaved RGBA in, planar RGB out, scaled to 0-1 and standardised.
  // Written as one pass with the channel offsets precomputed: this is the
  // hottest loop in the feature, run on a million and a half values.
  const rOffset = 0;
  const gOffset = count;
  const bOffset = count * 2;

  for (let i = 0; i < count; i += 1) {
    const p = i * 4;
    tensor[rOffset + i] = (raw.data[p] / 255 - mean[0]) / std[0];
    tensor[gOffset + i] = (raw.data[p + 1] / 255 - mean[1]) / std[1];
    tensor[bOffset + i] = (raw.data[p + 2] / 255 - mean[2]) / std[2];
  }

  return { tensor, pixels };
}

/**
 * Base64 → bytes.
 *
 * Hermes has `atob`, but it yields a string of char codes that then has to be
 * walked anyway; going straight to a typed array skips building a 700 KB
 * intermediate string.
 */
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

function base64ToBytes(input: string): Uint8Array {
  const clean = input.replace(/[^A-Za-z0-9+/]/g, '');
  const padding = input.endsWith('==') ? 2 : input.endsWith('=') ? 1 : 0;
  const bytes = new Uint8Array((clean.length * 3) / 4 - padding);

  let byte = 0;
  for (let i = 0; i < clean.length; i += 4) {
    const chunk =
      (B64.indexOf(clean[i]) << 18) |
      (B64.indexOf(clean[i + 1]) << 12) |
      (B64.indexOf(clean[i + 2]) << 6) |
      B64.indexOf(clean[i + 3]);

    if (byte < bytes.length) bytes[byte++] = (chunk >> 16) & 0xff;
    if (byte < bytes.length) bytes[byte++] = (chunk >> 8) & 0xff;
    if (byte < bytes.length) bytes[byte++] = chunk & 0xff;
  }

  return bytes;
}
