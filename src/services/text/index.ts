/**
 * Turning a typed query into the garments' space, on the phone.
 *
 * The model is `openai/clip-vit-base-patch32`'s text tower (MIT), exported to
 * 8-bit ONNX by `scripts/export-text-encoder.py`. Its vectors sit in the same
 * space as the image tower's (services/embedding), so the cosine between a
 * query and a garment says how well the piece answers it — the relevance
 * half of the API's outfit score, where the server used a distilled query
 * encoder and this uses CLIP itself.
 *
 * Nothing leaves the device.
 */

import META from '../../../assets/models/clip-text.json';
import { bundledModel, runtime, type ModelStatus } from '../ml/runtime';
import { tokenize } from './tokenizer';

export { tokenize } from './tokenizer';

export type TextEncoderMeta = {
  modelId: string;
  contextLength: number;
  embedDim: number;
  selfTest: { query: string; ids: number[]; expected: number[]; exportCosine: number };
};

export const textEncoderMeta: TextEncoderMeta = META as TextEncoderMeta;

// eslint-disable-next-line @typescript-eslint/no-require-imports
const textEncoder = bundledModel('the text encoder', require('../../../assets/models/clip-text.onnx'));

export const textEncoderModel = textEncoder;

export function textEncoderStatus(): ModelStatus {
  return textEncoder.status();
}

/**
 * A query's vector: 512 numbers, unit length. Null for a query with no
 * words in it — there is nothing to compare.
 *
 * @throws when the encoder is present but inference failed. Callers check
 *   {@link textEncoderStatus} first.
 */
export async function embedQuery(text: string): Promise<Float32Array | null> {
  if (text.trim().length === 0) return null;
  return embedTokens(tokenize(text));
}

/** The raw call, by token ids. Used by the self-test. */
export async function embedTokens(ids: number[]): Promise<Float32Array> {
  const outputs = await textEncoder.run({
    input_ids: new (runtime().Tensor)('int32', Int32Array.from(ids), [1, ids.length]),
  });
  return (outputs.text_embeds.data as Float32Array).slice(0, textEncoderMeta.embedDim);
}
