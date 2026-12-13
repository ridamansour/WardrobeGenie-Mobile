/**
 * The stylist: reading a whole outfit, on the phone.
 *
 * This is the WardrobeGenie API's set transformer (`OutfitEmbeddingTransformer`
 * in recomendation_engine/model.py, weights `best_stylist.pth`), exported to
 * ONNX by `scripts/export-stylist.py`. It takes an outfit as a *set* — each
 * piece a CLIP vector from `services/embedding` plus the piece's category —
 * and returns one 128-d unit vector for the look as a whole. It was trained
 * on Fashionpedia looks against copies with one piece swapped for a clashing
 * one, so looks that hold together sit near each other.
 *
 * Order does not matter (there is no positional encoding and the output is a
 * mean over pieces), and any number of pieces works.
 *
 * The scoring helpers below are the API's `FashionBrain` arithmetic, kept
 * identical so a look scores the same here as it would on the server.
 */

import type { GarmentTypeId } from '@/constants/taxonomy';
import META from '../../../assets/models/stylist.json';
import { TYPE_BY_CLASS } from '../detection/labels';
import { bundledModel, runtime, type ModelStatus } from '../ml/runtime';

export type StylistMeta = {
  embedDim: number;
  projectionDim: number;
  categories: string[];
  selfTest: { categories: number[]; expected: number[]; exportCosine: number };
};

export const stylistMeta: StylistMeta = META as StylistMeta;

// eslint-disable-next-line @typescript-eslint/no-require-imports
const stylist = bundledModel('the stylist', require('../../../assets/models/stylist.onnx'));

export const stylistModel = stylist;

export function stylistStatus(): ModelStatus {
  return stylist.status();
}

export type StylistPiece = {
  /** The piece's CLIP vector, 512 numbers, unit length. */
  vector: ArrayLike<number>;
  type: GarmentTypeId;
};

/**
 * The stylist's category for a garment type.
 *
 * The API trained on Fashionpedia's 27 garment classes renumbered 0–26 in
 * Fashionpedia's order — which is exactly the detector's label order, so the
 * detector's class index *is* the category.
 */
export function categoryOfType(type: GarmentTypeId): number {
  const index = TYPE_BY_CLASS.indexOf(type);
  if (index < 0) throw new Error(`no stylist category for garment type ${type}`);
  return index;
}

/**
 * One outfit's embedding: 128 numbers, unit length.
 *
 * Null for an outfit with no pieces — a mean over nothing has no answer.
 *
 * @throws when the stylist is present but inference failed. Callers check
 *   {@link stylistStatus} first.
 */
export async function embedOutfit(pieces: StylistPiece[]): Promise<Float32Array | null> {
  if (pieces.length === 0) return null;

  return runStylist(
    pieces.map((piece) => piece.vector),
    pieces.map((piece) => categoryOfType(piece.type)),
  );
}

/** The raw call, by category id. Used by the self-test. */
export async function runStylist(
  vectors: ArrayLike<number>[],
  categories: number[],
): Promise<Float32Array> {
  const { embedDim } = stylistMeta;
  const count = vectors.length;
  const items = new Float32Array(count * embedDim);
  vectors.forEach((vector, i) => {
    if (vector.length !== embedDim) {
      throw new Error(`a stylist piece needs ${embedDim} numbers, got ${vector.length}`);
    }
    items.set(vector, i * embedDim);
  });

  const ort = runtime();
  const outputs = await stylist.run({
    item_vectors: new ort.Tensor('float32', items, [1, count, embedDim]),
    // int32: the graph widens to the int64 nn.Embedding wants, so no BigInt
    // typed array has to cross the bridge.
    category_ids: new ort.Tensor('int32', Int32Array.from(categories), [1, count]),
  });

  return (outputs.outfit_embedding.data as Float32Array).slice(0, stylistMeta.projectionDim);
}

/**
 * Where a person's taste sits: the normalised mean of looks they chose.
 *
 * The API starts this at a random point and walks it towards liked outfits;
 * the place that walk converges to is this mean, so the phone starts there
 * from the outfits the user has actually worn or starred. Null with no looks.
 */
export function tasteCentroid(looks: ArrayLike<number>[]): Float32Array | null {
  if (looks.length === 0) return null;

  const centroid = new Float32Array(looks[0].length);
  for (const look of looks) for (let i = 0; i < centroid.length; i += 1) centroid[i] += look[i];
  return normalise(centroid);
}

/**
 * How close a look is to a taste, as the API scores it: `1 / (1 + distance)`.
 *
 * Both are unit vectors, so the distance runs 0–2 and this runs 1 to ⅓.
 */
export function styleScore(look: ArrayLike<number>, centroid: ArrayLike<number>): number {
  let squared = 0;
  for (let i = 0; i < look.length; i += 1) squared += (look[i] - centroid[i]) ** 2;
  return 1 / (1 + Math.sqrt(squared));
}

/**
 * The API's feedback step: a liked look pulls the taste towards it, a
 * disliked one pushes it half as hard the other way.
 */
export function updateTaste(
  centroid: ArrayLike<number>,
  look: ArrayLike<number>,
  liked: boolean,
  rate = 0.15,
): Float32Array {
  const next = new Float32Array(centroid.length);
  for (let i = 0; i < next.length; i += 1) {
    next[i] = liked
      ? (1 - rate) * centroid[i] + rate * look[i]
      : centroid[i] - rate * 0.5 * (look[i] - centroid[i]);
  }
  // Only a zero vector fails to normalise; then the taste stays where it was.
  return normalise(next) ?? Float32Array.from(centroid);
}

function normalise(vector: Float32Array): Float32Array | null {
  let norm = 0;
  for (let i = 0; i < vector.length; i += 1) norm += vector[i] * vector[i];
  norm = Math.sqrt(norm);
  if (norm === 0) return null;
  for (let i = 0; i < vector.length; i += 1) vector[i] /= norm;
  return vector;
}
