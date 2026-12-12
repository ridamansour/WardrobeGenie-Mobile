/**
 * Dominant colours, by k-means.
 *
 * A port of `src/main/perception_layer/color_utils.py` from the WardrobeGenie
 * API, so a garment gets the same colours on the phone as it would from the
 * service: the crop is thumbnailed to 120 px, its pixels are clustered into
 * k=3 groups, and the clusters are returned largest share first.
 *
 * Clustering rather than averaging because the average of a striped shirt is
 * mud, and the average of any bounding box is the garment blended with
 * whatever it was lying on. k-means keeps the background as its own cluster
 * and lets the garment win on area.
 *
 * `harmonyScore` is the same file's harmony measure: how close the angles
 * between hues sit to the intervals that look deliberate, penalised when the
 * hues are spaced unevenly.
 */

import type { Pixels } from './preprocess';

/** Clusters per crop. The API's default. */
const K = 3;

/** Longest edge of the thumbnail the clustering runs on. The API's default. */
const RESIZE = 120;

/** Lloyd's algorithm stops here even if it has not settled. */
const MAX_ITERATIONS = 20;

/** Below this total movement, the centres have stopped meaningfully moving. */
const SETTLED = 1;

export type Box = {
  /** All four are fractions of the image, 0–1. */
  left: number;
  top: number;
  right: number;
  bottom: number;
};

/** One cluster: its colour, and how much of the crop it covers. */
export type ColourShare = {
  /** `#rrggbb`, lower case to match the rest of the app's colours. */
  hex: string;
  /** 0–1. */
  share: number;
};

/**
 * The colours inside `box`, largest share first.
 *
 * Empty only when the box has no pixels in it.
 */
export function quantizeColours(pixels: Pixels, box: Box, k: number = K): ColourShare[] {
  const samples = sampleBox(pixels, box);
  if (samples.length === 0) return [];

  // The API counts distinct colours first and clusters into no more groups
  // than exist: asking k-means for three clusters of a solid navy crop gives
  // three names for navy, each with a meaningless share.
  const distinct = countDistinct(samples, k);
  if (distinct === 1) return [{ hex: hexOf(samples[0], samples[1], samples[2]), share: 1 }];

  const clusters = kmeans(samples, Math.min(k, distinct));

  return clusters
    .filter((cluster) => cluster.count > 0)
    .map((cluster) => ({
      hex: hexOf(cluster.r, cluster.g, cluster.b),
      share: cluster.count / (samples.length / 3),
    }))
    .sort((a, b) => b.share - a.share);
}

/** Just the largest cluster, or null when the box is empty. */
export function dominantColour(pixels: Pixels, box: Box): string | null {
  return quantizeColours(pixels, box)[0]?.hex ?? null;
}

/**
 * How deliberate a set of colours looks together, 0–1.
 *
 * Ported from the API's `harmony_score`. Every pair of hues is scored by how
 * near their separation is to an interval a person would choose on purpose,
 * weighted by how much of the outfit each colour covers; then the whole thing
 * is penalised when the hues are bunched rather than spread.
 */
export function harmonyScore(colours: ColourShare[]): number {
  if (colours.length <= 1) return 1;

  const hues = colours.map((colour) => hueOf(colour.hex));
  const total = colours.reduce((sum, colour) => sum + colour.share, 0);
  if (total <= 0) return 0;
  const weights = colours.map((colour) => colour.share / total);

  const IDEAL = [30, 60, 90, 120, 150, 180];

  let weighted = 0;
  let weightSum = 0;

  for (let i = 0; i < hues.length; i += 1) {
    for (let j = i + 1; j < hues.length; j += 1) {
      const separation = angleDistance(hues[i], hues[j]);
      const offBy = Math.min(...IDEAL.map((angle) => Math.abs(separation - angle)));
      const pairScore = Math.max(0, 1 - offBy / 90);
      const pairWeight = weights[i] * weights[j];

      weighted += pairScore * pairWeight;
      weightSum += pairWeight;
    }
  }

  const base = weightSum > 0 ? weighted / weightSum : 0;

  // Evenly spaced hues read as a chosen palette; one tight cluster plus a
  // stray does not, however good each pair looks on its own.
  const sorted = [...hues].sort((a, b) => a - b);
  const gaps = sorted.map((hue, index) =>
    angleDistance(hue, sorted[(index + 1) % sorted.length]),
  );
  const penalty = Math.min((Math.max(...gaps) - Math.min(...gaps)) / 180, 0.3);

  return Math.max(0, Math.min(1, base - penalty));
}

/**
 * The crop's pixels, thumbnailed, as a flat `r, g, b, r, g, b…` array.
 *
 * Stepping over the source is what `Image.thumbnail` does for us in Python:
 * nearest-neighbour down to at most RESIZE on the longest edge.
 */
function sampleBox(pixels: Pixels, box: Box): Float64Array {
  const { data, width, height } = pixels;

  const x0 = Math.max(0, Math.round(box.left * width));
  const x1 = Math.min(width, Math.round(box.right * width));
  const y0 = Math.max(0, Math.round(box.top * height));
  const y1 = Math.min(height, Math.round(box.bottom * height));

  const cropWidth = x1 - x0;
  const cropHeight = y1 - y0;
  if (cropWidth <= 0 || cropHeight <= 0) return new Float64Array(0);

  const step = Math.max(1, Math.ceil(Math.max(cropWidth, cropHeight) / RESIZE));

  const columns = Math.ceil(cropWidth / step);
  const rows = Math.ceil(cropHeight / step);
  const out = new Float64Array(columns * rows * 3);

  let n = 0;
  for (let y = y0; y < y1; y += step) {
    for (let x = x0; x < x1; x += step) {
      const p = (y * width + x) * 4;
      out[n] = data[p];
      out[n + 1] = data[p + 1];
      out[n + 2] = data[p + 2];
      n += 3;
    }
  }

  return out.subarray(0, n);
}

/** How many distinct colours are in the sample, counted no further than `cap`. */
function countDistinct(samples: Float64Array, cap: number): number {
  const seen = new Set<number>();
  for (let i = 0; i < samples.length; i += 3) {
    seen.add((samples[i] << 16) | (samples[i + 1] << 8) | samples[i + 2]);
    if (seen.size > cap) return cap + 1;
  }
  return seen.size;
}

type Cluster = { r: number; g: number; b: number; count: number };

/**
 * Lloyd's algorithm, seeded k-means++.
 *
 * Seeded because a garment's recorded colour must not change when the user
 * re-reads the same photo; the API pins `random_state=42` for the same
 * reason.
 */
function kmeans(samples: Float64Array, k: number): Cluster[] {
  const count = samples.length / 3;
  const random = seeded(42);

  // k-means++: the first centre at random, each next one far from those
  // already chosen, which is what keeps three clusters off the same shade.
  const centres = new Float64Array(k * 3);
  const first = Math.floor(random() * count) * 3;
  centres[0] = samples[first];
  centres[1] = samples[first + 1];
  centres[2] = samples[first + 2];

  const nearest = new Float64Array(count).fill(Infinity);

  for (let c = 1; c < k; c += 1) {
    let total = 0;
    for (let i = 0; i < count; i += 1) {
      nearest[i] = Math.min(nearest[i], distance2(samples, i * 3, centres, (c - 1) * 3));
      total += nearest[i];
    }

    let target = random() * total;
    let picked = 0;
    for (let i = 0; i < count; i += 1) {
      target -= nearest[i];
      if (target <= 0) {
        picked = i;
        break;
      }
    }

    centres[c * 3] = samples[picked * 3];
    centres[c * 3 + 1] = samples[picked * 3 + 1];
    centres[c * 3 + 2] = samples[picked * 3 + 2];
  }

  const assignment = new Int32Array(count);
  const sums = new Float64Array(k * 3);
  const counts = new Int32Array(k);

  for (let iteration = 0; iteration < MAX_ITERATIONS; iteration += 1) {
    sums.fill(0);
    counts.fill(0);

    for (let i = 0; i < count; i += 1) {
      let best = 0;
      let bestDistance = Infinity;
      for (let c = 0; c < k; c += 1) {
        const d = distance2(samples, i * 3, centres, c * 3);
        if (d < bestDistance) {
          bestDistance = d;
          best = c;
        }
      }
      assignment[i] = best;
      counts[best] += 1;
      sums[best * 3] += samples[i * 3];
      sums[best * 3 + 1] += samples[i * 3 + 1];
      sums[best * 3 + 2] += samples[i * 3 + 2];
    }

    let movement = 0;
    for (let c = 0; c < k; c += 1) {
      // An abandoned centre keeps its place rather than drifting to the
      // origin, which would be a black cluster nobody's clothes contain.
      if (counts[c] === 0) continue;
      for (let channel = 0; channel < 3; channel += 1) {
        const next = sums[c * 3 + channel] / counts[c];
        movement += Math.abs(next - centres[c * 3 + channel]);
        centres[c * 3 + channel] = next;
      }
    }

    if (movement < SETTLED) break;
  }

  return Array.from({ length: k }, (_, c) => ({
    r: Math.round(centres[c * 3]),
    g: Math.round(centres[c * 3 + 1]),
    b: Math.round(centres[c * 3 + 2]),
    count: counts[c],
  }));
}

function distance2(a: Float64Array, ai: number, b: Float64Array, bi: number): number {
  const dr = a[ai] - b[bi];
  const dg = a[ai + 1] - b[bi + 1];
  const db = a[ai + 2] - b[bi + 2];
  return dr * dr + dg * dg + db * db;
}

/** A small deterministic generator, so the same photo gives the same colours. */
function seeded(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hexOf(r: number, g: number, b: number): string {
  return `#${channel(r)}${channel(g)}${channel(b)}`;
}

function channel(value: number): string {
  return Math.max(0, Math.min(255, Math.round(value))).toString(16).padStart(2, '0');
}

/** Hue in degrees, from `#rrggbb`. */
export function hueOf(hex: string): number {
  const r = parseInt(hex.slice(1, 3), 16) / 255;
  const g = parseInt(hex.slice(3, 5), 16) / 255;
  const b = parseInt(hex.slice(5, 7), 16) / 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const span = max - min;
  if (span === 0) return 0;

  let hue: number;
  if (max === r) hue = ((g - b) / span) % 6;
  else if (max === g) hue = (b - r) / span + 2;
  else hue = (r - g) / span + 4;

  return (hue * 60 + 360) % 360;
}

function angleDistance(a: number, b: number): number {
  const diff = Math.abs(a - b) % 360;
  return Math.min(diff, 360 - diff);
}
