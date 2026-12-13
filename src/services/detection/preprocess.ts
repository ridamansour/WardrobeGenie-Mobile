/**
 * A photograph on disk, turned into the numbers the detector expects.
 *
 * The photo is resized natively and decoded in JS (see `services/ml/jpeg.ts`
 * for why). Decoding 512×864 costs a few tens of milliseconds, against
 * seconds for the 12-megapixel original — which is the whole reason for the
 * round trip.
 *
 * The decoded pixels are returned alongside the tensor, because the colour of
 * each garment is read from the same buffer rather than decoding twice.
 */

import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

import { pixelsOf, writePlanar, type Pixels } from '../ml/jpeg';
import { modelMeta } from './session';

export type { Pixels } from '../ml/jpeg';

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

  const pixels = pixelsOf(saved);
  const tensor = new Float32Array(3 * pixels.width * pixels.height);
  writePlanar(pixels, mean, std, tensor);

  return { tensor, pixels };
}
