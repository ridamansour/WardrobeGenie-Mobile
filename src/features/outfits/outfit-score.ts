/**
 * How well an outfit holds together, worked out from the wardrobe itself.
 *
 * The prototype shows this as a "match" ring with four bars under it. Two of
 * its four bars — how well the look suits the occasion, and how it copes with
 * the forecast — are answers only the recommendation service can give, since
 * neither an occasion nor a forecast exists on the device. Rather than print a
 * number nobody computed, those two slots carry questions the wardrobe *can*
 * answer: whether these are pieces you actually reach for, and whether the
 * look is wearable right now.
 *
 * Every number below therefore comes from rows in SQLite, and every note says
 * which rows. Nothing here is seeded, so editing the wardrobe moves the score.
 */

import type { Garment } from '@/db/types';
import { daysAgo } from '@/lib/dates';

/** A piece is "a favourite of yours" if starred, or worn at least this often. */
const WELL_WORN = 5;

/** Past this many days without a wearing, a piece counts as neglected. */
const NEGLECTED_AFTER_DAYS = 60;

/** What each bar is called, and how to read it. */
export type MetricId = 'yourStyle' | 'colours' | 'wardrobeFit' | 'readyToWear';

export type OutfitMetric = {
  id: MetricId;
  /** 0–100. */
  value: number;
  /**
   * The facts behind the number, as i18n interpolation values. The sentence
   * itself lives in the translations, so Arabic can say it in its own order.
   */
  noteValues: Record<string, number | string>;
};

export type OutfitScore = {
  /** 0–100, the weighted mean of the metrics below. */
  match: number;
  metrics: OutfitMetric[];
  /** Pieces in the wash, which are what hold `readyToWear` down. */
  inLaundry: Garment[];
};

/** How much each bar counts towards the ring. They sum to 1. */
const WEIGHTS: Record<MetricId, number> = {
  yourStyle: 0.35,
  colours: 0.25,
  wardrobeFit: 0.2,
  readyToWear: 0.2,
};

/** `#rrggbb` → hue in degrees, or null when there is no colour to read. */
function hueOf(hex: string | null): number | null {
  if (hex === null || !/^#[0-9a-f]{6}$/i.test(hex)) return null;

  const r = parseInt(hex.slice(1, 3), 16) / 255;
  const g = parseInt(hex.slice(3, 5), 16) / 255;
  const b = parseInt(hex.slice(5, 7), 16) / 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const span = max - min;

  // A grey has no hue to clash with, so it is left out of the spread.
  if (span < 0.08) return null;

  let hue: number;
  if (max === r) hue = ((g - b) / span) % 6;
  else if (max === g) hue = (b - r) / span + 2;
  else hue = (r - g) / span + 4;

  return (hue * 60 + 360) % 360;
}

/** The widest gap between two hues, going round the circle. */
function hueSpread(hues: number[]): number {
  if (hues.length < 2) return 0;

  const sorted = [...hues].sort((a, b) => a - b);
  // The pieces sit inside the *largest* empty arc's complement: find the
  // biggest gap, and what is left is how far apart the colours really are.
  let widestGap = 360 - sorted[sorted.length - 1] + sorted[0];
  for (let i = 1; i < sorted.length; i += 1) {
    widestGap = Math.max(widestGap, sorted[i] - sorted[i - 1]);
  }
  return 360 - widestGap;
}

export function scoreOutfit(pieces: Garment[]): OutfitScore {
  // An outfit with nothing in it is not a zero — it is a question with no
  // answer, so every bar sits at zero and the ring says so too.
  if (pieces.length === 0) {
    return {
      match: 0,
      inLaundry: [],
      metrics: (Object.keys(WEIGHTS) as MetricId[]).map((id) => ({
        id,
        value: 0,
        noteValues: { count: 0, total: 0 },
      })),
    };
  }

  const total = pieces.length;

  // Your style: pieces you starred or keep going back to.
  const loved = pieces.filter(
    (piece) => piece.isFavourite || piece.wornCount >= WELL_WORN,
  );
  const yourStyle = Math.round((loved.length / total) * 100);

  // Colours together: a tight hue spread reads as calm, a wide one as busy.
  // 60° or less is the "one accent" look the guidelines ask for.
  const hues = pieces.map((piece) => hueOf(piece.primaryColor)).filter((h): h is number => h !== null);
  const spread = hueSpread(hues);
  const colours = hues.length < 2 ? 100 : Math.max(0, Math.round(100 - Math.max(0, spread - 60) / 2.4));

  // Wardrobe fit: a look made of pieces nobody has worn in two months is a
  // look that is not really in use, whatever it scores elsewhere.
  const neglected = pieces.filter(
    (piece) => piece.lastWornAt === null || daysAgo(piece.lastWornAt) > NEGLECTED_AFTER_DAYS,
  );
  const wardrobeFit = Math.round(((total - neglected.length) / total) * 100);

  // Ready to wear: can you put this on today?
  const inLaundry = pieces.filter((piece) => piece.inLaundry);
  const readyToWear = Math.round(((total - inLaundry.length) / total) * 100);

  const metrics: OutfitMetric[] = [
    { id: 'yourStyle', value: yourStyle, noteValues: { count: loved.length, total } },
    { id: 'colours', value: colours, noteValues: { degrees: Math.round(spread), count: hues.length } },
    { id: 'wardrobeFit', value: wardrobeFit, noteValues: { count: neglected.length, total } },
    { id: 'readyToWear', value: readyToWear, noteValues: { count: inLaundry.length, total } },
  ];

  const match = Math.round(
    metrics.reduce((sum, metric) => sum + metric.value * WEIGHTS[metric.id], 0),
  );

  return { match, metrics, inLaundry };
}
