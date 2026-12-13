/**
 * Describing a garment as 512 numbers, on the phone.
 *
 * The model is `openai/clip-vit-base-patch32`'s image tower (MIT), exported
 * to 8-bit ONNX by `scripts/export-embedder.py`. It is the model the
 * WardrobeGenie API distilled its garment embedder from, and so the space the
 * stylist was trained in: two pieces that look alike get vectors that point
 * the same way, and the stylist reads an outfit as a set of these.
 *
 * Preprocessing copies what produced the API's training vectors —
 * `CLIPImageProcessor` on the garment's box: shortest side to 224, centre
 * crop to 224 × 224, CLIP's own mean and std. Shortest-side-then-centre-crop
 * is the same as cutting the box's centred square and resizing it, which is
 * one native crop and one native resize here.
 *
 * Nothing leaves the device.
 */

import { ImageManipulator, SaveFormat, type ImageRef } from 'expo-image-manipulator';

import META from '../../../assets/models/clip-vision.json';
import type { Detection } from '../detection';
import type { Box } from '../detection/colour';
import { boxDownsample, pixelsOf, writePlanar } from '../ml/jpeg';
import { bundledModel, runtime, type ModelStatus } from '../ml/runtime';

export type EmbedderMeta = {
  modelId: string;
  inputSize: number;
  embedDim: number;
  mean: number[];
  std: number[];
  selfTest: { expected: number[]; exportCosine: number };
};

export const embedderMeta: EmbedderMeta = META as EmbedderMeta;

/** Stored beside each vector, so a re-export can tell old vectors apart. */
export const EMBEDDER_ID = `${embedderMeta.modelId}@w8`;

// eslint-disable-next-line @typescript-eslint/no-require-imports
const embedder = bundledModel('the embedder', require('../../../assets/models/clip-vision.onnx'));

export const embedderModel = embedder;

export function embedderStatus(): ModelStatus {
  return embedder.status();
}

/**
 * The largest side the photo is decoded at before cropping.
 *
 * A garment crop ends up 224 px square, so a 4000 px original is mostly
 * memory. Capping the decode keeps a 12-megapixel bitmap out of RAM while
 * leaving even a small box (a sock, a watch) well above 224 px.
 */
const DECODE_LIMIT = 1600;

/** The whole-garment box of a photo taken of one piece. */
const WHOLE_PHOTO: Box = { left: 0, top: 0, right: 1, bottom: 1 };

/**
 * How far past 224 px a crop is rendered before being averaged down. 4× was
 * measured against CLIP's own processor on the API's example photos: cosine
 * min 0.985, mean 0.995, where a direct native resize gave min 0.89.
 */
const OVERSAMPLE = 4;

/** Crops this many pixels or fewer on a side carry nothing to describe. */
const SMALLEST_SIDE = 8;

/**
 * One vector per box, in order. A box too small to describe gets null; the
 * rest are embedded in a single batched run.
 *
 * @throws when the embedder is present but inference failed. Callers check
 *   {@link embedderStatus} first.
 */
export async function embedBoxes(uri: string, boxes: Box[]): Promise<(Float32Array | null)[]> {
  if (boxes.length === 0) return [];

  const photo = await ImageManipulator.manipulate(uri, {
    maxWidth: DECODE_LIMIT,
    maxHeight: DECODE_LIMIT,
  }).renderAsync();

  const { inputSize, mean, std, embedDim } = embedderMeta;
  const perImage = 3 * inputSize * inputSize;

  const usable: number[] = [];
  const crops: Float32Array[] = [];
  for (let index = 0; index < boxes.length; index += 1) {
    const crop = await squareCrop(photo, boxes[index], inputSize);
    if (crop === null) continue;
    const tensor = new Float32Array(perImage);
    writePlanar(crop, mean, std, tensor);
    usable.push(index);
    crops.push(tensor);
  }

  const result: (Float32Array | null)[] = boxes.map(() => null);
  if (crops.length === 0) return result;

  const batch = new Float32Array(perImage * crops.length);
  crops.forEach((tensor, i) => batch.set(tensor, i * perImage));

  const outputs = await embedder.run({
    pixel_values: new (runtime().Tensor)('float32', batch, [crops.length, 3, inputSize, inputSize]),
  });
  const vectors = outputs.image_embeds.data as Float32Array;

  usable.forEach((boxIndex, i) => {
    // Copied out, so the vector does not pin the whole batch's buffer.
    result[boxIndex] = vectors.slice(i * embedDim, (i + 1) * embedDim);
  });
  return result;
}

/**
 * The same detections with their crops' vectors filled in.
 *
 * Never throws: a vector is an extra, and a photo whose garments were found
 * but not embedded still saves. The garments then simply have no vector.
 */
export async function withEmbeddings(uri: string, detections: Detection[]): Promise<Detection[]> {
  if (detections.length === 0 || !embedderStatus().available) return detections;

  try {
    const vectors = await embedBoxes(
      uri,
      detections.map((detection) => detection.box),
    );
    return detections.map((detection, i) => ({ ...detection, embedding: vectors[i] }));
  } catch {
    return detections;
  }
}

/** A photo taken of a single piece: the whole frame is the garment. */
export async function embedPhoto(uri: string): Promise<Float32Array | null> {
  const [vector] = await embedBoxes(uri, [WHOLE_PHOTO]);
  return vector ?? null;
}

/**
 * The centred square of `box`, resized to `size` × `size` and decoded.
 *
 * Null when the box is degenerate — DETR can return a sliver.
 */
async function squareCrop(photo: ImageRef, box: Box, size: number) {
  const left = box.left * photo.width;
  const top = box.top * photo.height;
  const width = (box.right - box.left) * photo.width;
  const height = (box.bottom - box.top) * photo.height;

  const side = Math.floor(Math.min(width, height));
  if (side <= SMALLEST_SIDE) return null;

  const originX = Math.max(0, Math.min(photo.width - side, Math.round(left + (width - side) / 2)));
  const originY = Math.max(0, Math.min(photo.height - side, Math.round(top + (height - side) / 2)));

  // Resized natively to a whole multiple of the target, then averaged down
  // in JS: see boxDownsample for why a straight resize is not good enough.
  // Small boxes use a smaller multiple, so a sock is not blown up 4× first.
  const factor = Math.max(1, Math.min(OVERSAMPLE, Math.floor(side / size)));
  const rendered = await ImageManipulator.manipulate(photo)
    .crop({ originX, originY, width: side, height: side })
    .resize({ width: size * factor, height: size * factor })
    .renderAsync();

  // Near-lossless: unlike the detector, CLIP sees a small image up close and
  // JPEG blocking at 224 px is visible to it.
  const saved = await rendered.saveAsync({ format: SaveFormat.JPEG, compress: 0.95, base64: true });
  return boxDownsample(pixelsOf(saved), factor);
}

/** Cosine of two unit vectors; the embedder's outputs already are. */
export function cosine(a: ArrayLike<number>, b: ArrayLike<number>): number {
  let dot = 0;
  for (let i = 0; i < a.length; i += 1) dot += a[i] * b[i];
  return dot;
}
