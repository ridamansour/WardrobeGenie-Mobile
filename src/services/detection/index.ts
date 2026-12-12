/**
 * Reading clothes out of a photograph, on the phone.
 *
 * The model is `valentinafeve/yolos-fashionpedia` (MIT), exported to int8
 * ONNX by `scripts/export-detector.py`. It is a DETR-style detector: it
 * always returns exactly 100 slots, most of which mean "nothing here", and
 * the job of this file is to turn those slots into garments a person would
 * recognise.
 *
 * Nothing leaves the device. The photo is decoded, measured and discarded in
 * this process, which is what the capture screen promises the user.
 */

import { CATEGORY_OF_TYPE, type GarmentPartId, type GarmentTypeId } from '@/constants/taxonomy';
import { quantizeColours, type Box, type ColourShare } from './colour';
import { partForClass, typeForClass } from './labels';
import { prepare } from './preprocess';
import { getSession, modelMeta } from './session';

export { detectorStatus, type DetectorStatus } from './session';

/**
 * Minimum confidence for a garment to be offered at all.
 *
 * Deliberately low. A missed garment is invisible — the user never learns
 * the jacket was skipped — while a wrong one is right there on a review
 * screen with a tick beside it. So the threshold errs towards offering, and
 * anything under {@link SURE_SCORE} is flagged for a second look.
 */
const KEEP_SCORE = 0.35;

/** Above this, the app stops asking the user to check. */
export const SURE_SCORE = 0.6;

/** Parts are decoration on a garment, so they need to be clearly seen. */
const PART_SCORE = 0.5;

/** Two boxes overlapping more than this are taken to be the same garment. */
const SAME_GARMENT_IOU = 0.55;

/** A part belongs to a garment if this much of it sits inside. */
const PART_INSIDE = 0.6;

/** A second cluster is a second colour only once it covers this much. */
const SECOND_COLOUR_SHARE = 0.2;

export type Detection = {
  type: GarmentTypeId;
  /** 0–1. */
  score: number;
  /** Fractions of the photo. */
  box: Box;
  /** `#rrggbb`, or null when the box was too small to read. */
  primaryColor: string | null;
  /** The next-largest cluster, when the piece is not one flat colour. */
  secondaryColor: string | null;
  /** Every cluster k-means found, largest share first. */
  colours: ColourShare[];
  /** Parts seen on this garment: a collar, a zipper, two pockets. */
  parts: GarmentPartId[];
  /** False when the score is low enough that the user should confirm. */
  confident: boolean;
};

export type DetectionResult = {
  garments: Detection[];
  /** How long the network itself took, for the "this is slow" case. */
  elapsedMs: number;
};

/** One of the model's 100 output slots, decoded. */
type Slot = { classIndex: number; score: number; box: Box };

/**
 * Finds the clothes in one photo.
 *
 * Returns an empty list when there is nothing to find — that is the "no
 * clothes in this photo" case the capture flow shows, not an error. Throws
 * only when the model is present but inference genuinely failed; callers
 * should check {@link detectorStatus} first.
 */
export async function detectGarments(uri: string): Promise<DetectionResult> {
  const session = await getSession();
  if (session === null) throw new Error('the detector is not available on this device');

  // Safe to resolve here: getSession() returned a session, so the native
  // module exists and the package's module body has already run.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const runtime = require('onnxruntime-react-native') as typeof import('onnxruntime-react-native');

  const { tensor, pixels } = await prepare(uri);
  const { inputHeight, inputWidth } = modelMeta;

  const started = Date.now();
  const outputs = await session.run({
    pixel_values: new runtime.Tensor('float32', tensor, [1, 3, inputHeight, inputWidth]),
  });
  const elapsedMs = Date.now() - started;

  const logits = outputs.logits.data as Float32Array;
  const boxes = outputs.pred_boxes.data as Float32Array;

  // [1, slots, classes + 1] — the extra column is DETR's "no object".
  const classCount = modelMeta.labels.length + 1;
  const slotCount = logits.length / classCount;

  const slots: Slot[] = [];
  for (let slot = 0; slot < slotCount; slot += 1) {
    const base = slot * classCount;

    // Softmax over the row, then ignore the no-object column. Done with the
    // max subtracted, or exp() overflows on a confident slot.
    let max = -Infinity;
    for (let c = 0; c < classCount; c += 1) max = Math.max(max, logits[base + c]);

    let total = 0;
    for (let c = 0; c < classCount; c += 1) total += Math.exp(logits[base + c] - max);

    let bestClass = -1;
    let bestScore = 0;
    for (let c = 0; c < classCount - 1; c += 1) {
      const probability = Math.exp(logits[base + c] - max) / total;
      if (probability > bestScore) {
        bestScore = probability;
        bestClass = c;
      }
    }

    if (bestClass < 0) continue;

    // Boxes come out as centre-x, centre-y, width, height, all 0–1.
    const b = slot * 4;
    const cx = boxes[b];
    const cy = boxes[b + 1];
    const w = boxes[b + 2];
    const h = boxes[b + 3];

    slots.push({
      classIndex: bestClass,
      score: bestScore,
      box: {
        left: clamp01(cx - w / 2),
        top: clamp01(cy - h / 2),
        right: clamp01(cx + w / 2),
        bottom: clamp01(cy + h / 2),
      },
    });
  }

  // Strongest first, so the survivor of any overlap is the best-seen one.
  slots.sort((a, b) => b.score - a.score);

  const garmentSlots = slots.filter(
    (slot) => slot.score >= KEEP_SCORE && typeForClass(slot.classIndex) !== null,
  );
  const partSlots = slots.filter(
    (slot) => slot.score >= PART_SCORE && partForClass(slot.classIndex) !== null,
  );

  const kept: Slot[] = [];
  for (const slot of garmentSlots) {
    // DETR hands the same garment to several slots. Two boxes that overlap
    // this much are one piece of clothing, whatever the labels say — a
    // "jacket" and a "coat" over each other are one coat seen twice, not a
    // coat worn over a jacket.
    const duplicate = kept.some((other) => iou(other.box, slot.box) > SAME_GARMENT_IOU);
    if (!duplicate) kept.push(slot);
  }

  const garments: Detection[] = kept.map((slot) => {
    const type = typeForClass(slot.classIndex) as GarmentTypeId;

    const parts = [
      ...new Set(
        partSlots
          .filter((part) => containment(part.box, slot.box) >= PART_INSIDE)
          .map((part) => partForClass(part.classIndex) as GarmentPartId),
      ),
    ];

    const colours = quantizeColours(pixels, slot.box);

    return {
      type,
      score: slot.score,
      box: slot.box,
      primaryColor: colours[0]?.hex ?? null,
      // Only when it is actually a second colour and not a sliver of
      // background or a shadow on the same cloth.
      secondaryColor: (colours[1]?.share ?? 0) >= SECOND_COLOUR_SHARE ? colours[1].hex : null,
      colours,
      parts,
      confident: slot.score >= SURE_SCORE,
    };
  });

  // Top to bottom, which is the order a person reads a flat lay and the
  // order the pieces will appear on the review screen.
  garments.sort((a, b) => a.box.top - b.box.top);

  return { garments, elapsedMs };
}

/** The category a detection belongs to, for grouping on the review screen. */
export function categoryOf(detection: Detection) {
  return CATEGORY_OF_TYPE[detection.type];
}

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

function area(box: Box): number {
  return Math.max(0, box.right - box.left) * Math.max(0, box.bottom - box.top);
}

function intersection(a: Box, b: Box): number {
  return (
    Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) *
    Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top))
  );
}

function iou(a: Box, b: Box): number {
  const overlap = intersection(a, b);
  const union = area(a) + area(b) - overlap;
  return union <= 0 ? 0 : overlap / union;
}

/** How much of `inner` lies inside `outer`, 0–1. */
function containment(inner: Box, outer: Box): number {
  const own = area(inner);
  return own <= 0 ? 0 : intersection(inner, outer) / own;
}
