/**
 * The pictures the prototype uses for categories, seasons and formality, in
 * one place so Add by hand, the filter sheet and Outfit rules draw the same
 * thing for the same idea.
 */

import type { GlyphName } from '@/components/ui';
import type { CategoryId, SeasonId } from '@/constants/taxonomy';

/** Each category's garment drawing and its fill. */
export const CATEGORY_ART: Record<CategoryId, { shape: GlyphName; fill: string }> = {
  tops: { shape: 'shirt', fill: '#8fb0dc' },
  bottoms: { shape: 'trousers', fill: '#e3d5b8' },
  onePiece: { shape: 'dress', fill: '#22315a' },
  outerwear: { shape: 'jacket', fill: '#556b2f' },
  shoes: { shape: 'shoe', fill: '#ffffff' },
  headNeck: { shape: 'headCovering', fill: '#e3d5b8' },
  accessories: { shape: 'bag', fill: '#c9a27a' },
};

/** Line drawings for the seasons, stroked in the accent. */
export const SEASON_PATHS: Record<SeasonId, string> = {
  spring: 'M12 8a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM12 2v3M12 17v5M5 11H2M22 11h-3M7 6 5 4M19 4l-2 2',
  summer:
    'M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10zM12 1v2M12 21v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M1 12h2M21 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4',
  autumn: 'M5 19C5 10 11 4 20 4c0 9-6 15-15 15zM5 19l8-8',
  winter: 'M12 2v20M3.3 7l17.4 10M3.3 17 20.7 7M9 4l3 2 3-2M9 20l3-2 3 2',
};

/** The three formality steps, each with a garment that says it. */
export const FORMALITY_STEPS = [
  { id: 'casual', value: 20, shape: 'tee', fill: '#f4f2ee' },
  { id: 'smart', value: 50, shape: 'shirt', fill: '#8fb0dc' },
  { id: 'formal', value: 85, shape: 'jacket', fill: '#2b2f36' },
] as const satisfies readonly { id: string; value: number; shape: GlyphName; fill: string }[];

export type FormalityStep = (typeof FORMALITY_STEPS)[number]['id'];

/** Which step a 0–100 formality falls in. */
export function formalityStep(value: number): FormalityStep {
  return value < 35 ? 'casual' : value < 70 ? 'smart' : 'formal';
}

/** The prototype's twelve main colours, by name and hex. */
export const SWATCHES = [
  { id: 'white', hex: '#ffffff' },
  { id: 'cream', hex: '#f1e9d8' },
  { id: 'beige', hex: '#e3d5b8' },
  { id: 'grey', hex: '#8a8f98' },
  { id: 'black', hex: '#2b2f36' },
  { id: 'navy', hex: '#2c3e63' },
  { id: 'blue', hex: '#6f8fbf' },
  { id: 'green', hex: '#556b2f' },
  { id: 'brown', hex: '#7a5230' },
  { id: 'red', hex: '#a8322a' },
  { id: 'pink', hex: '#e3a1b4' },
  { id: 'yellow', hex: '#e8c547' },
] as const;
