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
import { harmonyScore } from '@/services/detection/colour';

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

  // Colours together: the same harmony measure the WardrobeGenie API uses on
  // a finished outfit, so a look scores the same here as it would there.
  // Each piece counts once, weighted equally — the API weights by area, and
  // a wardrobe row has no area to weight by.
  const worn = pieces
    .map((piece) => piece.primaryColor)
    .filter((hex): hex is string => hex !== null && /^#[0-9a-f]{6}$/i.test(hex));
  const colours =
    worn.length < 2
      ? 100
      : Math.round(
          harmonyScore(worn.map((hex) => ({ hex, share: 1 / worn.length }))) * 100,
        );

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
    { id: 'colours', value: colours, noteValues: { count: worn.length } },
    { id: 'wardrobeFit', value: wardrobeFit, noteValues: { count: neglected.length, total } },
    { id: 'readyToWear', value: readyToWear, noteValues: { count: inLaundry.length, total } },
  ];

  const match = Math.round(
    metrics.reduce((sum, metric) => sum + metric.value * WEIGHTS[metric.id], 0),
  );

  return { match, metrics, inLaundry };
}
