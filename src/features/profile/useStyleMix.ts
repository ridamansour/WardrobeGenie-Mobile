/**
 * Two statistics the Profile tab calculates from the wardrobe itself.
 *
 * Neither is stored anywhere: both are derived from the rows in SQLite every
 * time they are read, so they cannot go stale when a garment is edited. That
 * also means they describe the wardrobe the user actually owns rather than
 * answers to a quiz they took once.
 *
 *   style mix — what share of the wardrobe is relaxed, smart or formal,
 *               bucketed by each piece's formality
 *   colours   — the colours the wardrobe is actually made of, commonest first
 */

import { useMemo } from 'react';

import type { Garment } from '@/db/types';

/** Where the formality scale is cut. Chosen to match the prototype's wording. */
const SMART_FROM = 40;
const FORMAL_FROM = 70;

export type StyleMixBand = 'relaxed' | 'smart' | 'formal';

export type StyleMixEntry = {
  band: StyleMixBand;
  /** Whole percent, 0–100. The three entries always sum to 100. */
  percent: number;
};

export type StyleMix = {
  /** Always three entries, in scale order, even when some are zero. */
  bands: StyleMixEntry[];
  /** Distinct colours in the wardrobe, commonest first. */
  colours: string[];
  /** False when the wardrobe is empty, so the card can say so instead. */
  hasData: boolean;
};

/** Which band a formality score falls in. */
function bandOf(formality: number): StyleMixBand {
  if (formality >= FORMAL_FROM) return 'formal';
  if (formality >= SMART_FROM) return 'smart';
  return 'relaxed';
}

/**
 * Rounds shares to whole percents that still add up to 100.
 *
 * Rounding each share on its own can total 99 or 101, which looks like a bug
 * in a list the user can add up. The largest remainders get the spare points.
 */
function toWholePercents(counts: number[], total: number): number[] {
  if (total === 0) return counts.map(() => 0);

  const exact = counts.map((count) => (count / total) * 100);
  const floored = exact.map(Math.floor);
  let spare = 100 - floored.reduce((sum, value) => sum + value, 0);

  const order = exact
    .map((value, index) => ({ index, remainder: value - Math.floor(value) }))
    .sort((a, b) => b.remainder - a.remainder);

  const result = [...floored];
  for (const { index } of order) {
    if (spare <= 0) break;
    result[index] = (result[index] ?? 0) + 1;
    spare -= 1;
  }
  return result;
}

/** How many colours the swatch row shows. */
const COLOUR_COUNT = 5;

export function useStyleMix(garments: Garment[]): StyleMix {
  return useMemo(() => {
    const bands: StyleMixBand[] = ['relaxed', 'smart', 'formal'];
    const counts = bands.map(
      (band) => garments.filter((piece) => bandOf(piece.formality) === band).length,
    );
    const percents = toWholePercents(counts, garments.length);

    const byColour = new Map<string, number>();
    for (const piece of garments) {
      if (!piece.primaryColor) continue;
      byColour.set(piece.primaryColor, (byColour.get(piece.primaryColor) ?? 0) + 1);
    }

    const colours = [...byColour.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, COLOUR_COUNT)
      .map(([colour]) => colour);

    return {
      bands: bands.map((band, index) => ({ band, percent: percents[index] ?? 0 })),
      colours,
      hasData: garments.length > 0,
    };
  }, [garments]);
}
