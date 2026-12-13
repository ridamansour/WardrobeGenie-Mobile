/**
 * Puts an outfit together from the user's own clothes, on the phone.
 *
 * A top and bottom (or a one-piece) and shoes, each chosen for colour harmony
 * with what is already picked — the API's measure, ported — for closeness to
 * a target formality, and, when the plan names one, for closeness to a
 * colour. Pieces in the wash and types the user said "never" to are skipped.
 *
 * This is a fill-in for when the recommendation service is not there, not a
 * replacement for it; callers show the honest score of what it built.
 */

import type { CategoryId } from '@/constants/taxonomy';
import type { Garment } from '@/db/types';
import { harmonyScore, hueOf } from '@/services/detection/colour';
import type { OutfitRules } from '@/store/settings-types';

export type BuildOptions = {
  /** 0–100 on the garments' formality scale. */
  formality: number;
  rules: OutfitRules;
  /** A colour the outfit should lean towards, `#rrggbb`. */
  colour?: string | null;
};

const SLOTS: CategoryId[][] = [['tops', 'onePiece'], ['bottoms'], ['shoes']];

function hueCloseness(a: string, b: string): number {
  const distance = Math.abs(hueOf(a) - hueOf(b)) % 360;
  return 1 - Math.min(distance, 360 - distance) / 180;
}

export function buildOutfit(wardrobe: Garment[], options: BuildOptions): Garment[] {
  const chosen: Garment[] = [];
  const usable = wardrobe.filter(
    (piece) => !piece.inLaundry && options.rules[piece.type] !== 'never',
  );

  for (const categories of SLOTS) {
    if (categories[0] === 'bottoms' && chosen.some((piece) => piece.category === 'onePiece')) {
      continue;
    }
    let best: Garment | null = null;
    let bestScore = -Infinity;
    for (const piece of usable) {
      if (!categories.includes(piece.category)) continue;
      const colours = [...chosen, piece]
        .map((item) => item.primaryColor)
        .filter((hex): hex is string => hex !== null)
        .map((hex) => ({ hex, share: 1 }));
      const harmony = harmonyScore(colours);
      const formality = 1 - Math.abs(piece.formality - options.formality) / 100;
      const colour =
        options.colour && piece.primaryColor ? hueCloseness(piece.primaryColor, options.colour) : 0.5;
      const value = harmony * 0.4 + formality * 0.35 + colour * 0.25;
      if (value > bestScore) {
        bestScore = value;
        best = piece;
      }
    }
    if (best) chosen.push(best);
  }
  return chosen;
}
