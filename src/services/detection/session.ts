/**
 * The garment detector's graph, and admitting when it cannot be loaded.
 *
 * Loading and the Expo Go question live in `services/ml/runtime.ts`, shared
 * with the embedder and the stylist. What is particular to the detector is
 * its metadata: labels and normalisation written by
 * `scripts/export-detector.py` beside the weights, so TypeScript never
 * hardcodes a label list that could drift from them.
 */

import META from '../../../assets/models/fashionpedia.json';
import { bundledModel, type Feeds, type ModelStatus, type Outputs } from '../ml/runtime';

/** What the detector can do right now, and why. */
export type DetectorStatus = ModelStatus;

export type ModelMeta = {
  modelId: string;
  inputHeight: number;
  inputWidth: number;
  mean: number[];
  std: number[];
  labels: string[];
};

export const modelMeta: ModelMeta = META as ModelMeta;

// eslint-disable-next-line @typescript-eslint/no-require-imports
const detector = bundledModel('the detector', require('../../../assets/models/fashionpedia.onnx'));

/**
 * Whether a photograph can be read on this device.
 *
 * Cheap, and safe to call during render.
 */
export function detectorStatus(): DetectorStatus {
  return detector.status();
}

/** Runs the detector, loading it on first use. */
export function runDetector(feeds: Feeds): Promise<Outputs> {
  return detector.run(feeds);
}

export const detectorModel = detector;
