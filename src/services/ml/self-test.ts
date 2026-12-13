/**
 * Proving the four models run on this phone, with numbers.
 *
 * Each export script ran a fixed input through PyTorch and wrote the answer
 * into the model's JSON. Here the same input — rebuilt from the same formula,
 * no file needed — goes through the ONNX graph on the device, and the result
 * is the cosine between the two. 1.0 is identical; the 8-bit graphs scored
 * 0.9999 against PyTorch on a Mac, so anything well below that on a phone
 * means the device runtime is doing something different.
 *
 * The detector has no reference answer in its JSON, so its test is that it
 * loads, runs, and returns the shapes the decoder expects. Whether it finds
 * the right garments is checked with real photos (HANDOFF.md, section 1).
 */

import { detectorModel, modelMeta } from '../detection/session';
import { cosine, embedderMeta, embedderModel } from '../embedding';
import { runStylist, stylistMeta, stylistModel } from '../stylist';
import { embedTokens, textEncoderMeta, textEncoderModel, tokenize } from '../text';
import { runtime, type BundledModel } from './runtime';

export type ModelId = 'detector' | 'embedder' | 'textEncoder' | 'stylist';

export type SelfTestResult =
  | { ok: true; ms: number; cosine: number | null; detail: string }
  | { ok: false; ms: number; error: string };

/** The model a test exercises, for status and memory on the page. */
export const MODELS: Record<ModelId, BundledModel> = {
  detector: detectorModel,
  embedder: embedderModel,
  textEncoder: textEncoderModel,
  stylist: stylistModel,
};

/** Below this, a reference test counts as failed. */
export const PASS_COSINE = 0.999;

/**
 * Mirrors `self_test_input` in scripts/export-embedder.py: r = x, g = y,
 * b = (x + y) / 2, normalised with CLIP's statistics.
 */
export function selfTestPixels(): Float32Array {
  const { inputSize: size, mean, std } = embedderMeta;
  const count = size * size;
  const tensor = new Float32Array(3 * count);
  for (let row = 0; row < size; row += 1) {
    for (let col = 0; col < size; col += 1) {
      const i = row * size + col;
      const x = Math.fround(col / (size - 1));
      const y = Math.fround(row / (size - 1));
      tensor[i] = (x - mean[0]) / std[0];
      tensor[count + i] = (y - mean[1]) / std[1];
      tensor[2 * count + i] = (Math.fround((x + y) / 2) - mean[2]) / std[2];
    }
  }
  return tensor;
}

/** Mirrors `self_test_inputs` in scripts/export-stylist.py. */
export function selfTestOutfit(): Float32Array[] {
  const { embedDim } = stylistMeta;
  return stylistMeta.selfTest.categories.map((_, piece) => {
    const row = new Float32Array(embedDim);
    let norm = 0;
    for (let i = 0; i < embedDim; i += 1) {
      row[i] = Math.sin(i * (piece + 1) * 0.01 + piece);
      norm += row[i] * row[i];
    }
    norm = Math.sqrt(norm);
    for (let i = 0; i < embedDim; i += 1) row[i] /= norm;
    return row;
  });
}

async function timed(test: () => Promise<{ cosine: number | null; detail: string }>): Promise<SelfTestResult> {
  const started = Date.now();
  try {
    const { cosine: score, detail } = await test();
    const ms = Date.now() - started;
    if (score !== null && score < PASS_COSINE) {
      return { ok: false, ms, error: `cosine ${score.toFixed(4)} is below ${PASS_COSINE}` };
    }
    return { ok: true, ms, cosine: score, detail };
  } catch (error) {
    return {
      ok: false,
      ms: Date.now() - started,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

export function testDetector(): Promise<SelfTestResult> {
  return timed(async () => {
    const { inputHeight, inputWidth, labels } = modelMeta;
    // Mid-grey after normalisation is zero: an empty photo.
    const empty = new Float32Array(3 * inputHeight * inputWidth);
    const outputs = await detectorModel.run({
      pixel_values: new (runtime().Tensor)('float32', empty, [1, 3, inputHeight, inputWidth]),
    });
    const logits = outputs.logits.dims.join('×');
    const boxes = outputs.pred_boxes.dims.join('×');
    const expected = `1×100×${labels.length + 1}`;
    if (logits !== expected) throw new Error(`logits came back ${logits}, expected ${expected}`);
    return { cosine: null, detail: `logits ${logits}, boxes ${boxes}` };
  });
}

export function testEmbedder(): Promise<SelfTestResult> {
  return timed(async () => {
    const { inputSize, embedDim, selfTest } = embedderMeta;
    const outputs = await embedderModel.run({
      pixel_values: new (runtime().Tensor)('float32', selfTestPixels(), [1, 3, inputSize, inputSize]),
    });
    const vector = outputs.image_embeds.data as Float32Array;
    if (vector.length !== embedDim) throw new Error(`got ${vector.length} numbers, expected ${embedDim}`);
    return { cosine: cosine(vector, selfTest.expected), detail: `${embedDim}-d vector` };
  });
}

/**
 * Two checks in one: the tokenizer must give the exact ids CLIPTokenizerFast
 * gave at export, and the graph must give PyTorch's vector for them.
 */
export function testTextEncoder(): Promise<SelfTestResult> {
  return timed(async () => {
    const { selfTest, embedDim } = textEncoderMeta;
    const ids = tokenize(selfTest.query);
    if (ids.join(',') !== selfTest.ids.join(',')) {
      throw new Error(`tokenizer gave [${ids.join(', ')}], expected [${selfTest.ids.join(', ')}]`);
    }
    const vector = await embedTokens(ids);
    return { cosine: cosine(vector, selfTest.expected), detail: `${ids.length} tokens → ${embedDim}-d` };
  });
}

export function testStylist(): Promise<SelfTestResult> {
  return timed(async () => {
    const { selfTest, projectionDim } = stylistMeta;
    const vector = await runStylist(selfTestOutfit(), selfTest.categories);
    return {
      cosine: cosine(vector, selfTest.expected),
      detail: `${selfTest.categories.length} pieces → ${projectionDim}-d`,
    };
  });
}

export const TESTS: Record<ModelId, () => Promise<SelfTestResult>> = {
  detector: testDetector,
  embedder: testEmbedder,
  textEncoder: testTextEncoder,
  stylist: testStylist,
};
