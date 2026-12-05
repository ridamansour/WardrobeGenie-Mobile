/**
 * A garment silhouette, filled with the piece's own colour.
 *
 * These stand in for photographs: an outfit card has to read at thumbnail size
 * before any image loads, and a wardrobe entered by hand may never have a
 * photo at all. The shapes are the prototype's own paths, so a tile here and a
 * tile on the design board are the same drawing.
 *
 * Unlike {@link Icon} these are *filled*, because the fill carries the garment
 * colour. A thin ink outline keeps a white or very pale piece visible against
 * the sunken tile behind it — colour is never the only cue.
 */

import Svg, { Path } from 'react-native-svg';

import type { GarmentTypeId } from '@/constants/taxonomy';

import { useTheme } from '@/theme';

/** 24×24 silhouettes, keyed by the shape a garment type reads as. */
export const GLYPH_PATHS = {
  tee: 'M8 3 3 6l2 4 2-1v12h10V9l2 1 2-4-5-3c-1 1.5-2.2 2-4 2s-3-.5-4-2z',
  shirt: 'M8 3 3 6l2 4 2-1v12h10V9l2 1 2-4-5-3-2 2.5h-2z',
  jacket: 'M8 3 3 6v15h6V10l3 4 3-4v11h6V6l-5-3-4 5z',
  hoodie: 'M9 3a3 3 0 0 0 6 0l5 3-2 4-1-.5V21H7V9.5L6 10 4 6z',
  trousers: 'M7 3h10l1 18h-4l-2-11-2 11H6z',
  shoe: 'M3 15c0-2 1-4 2-5l3 2c2 1 5 1 7 2l5 1c1 .3 1 1 1 2v2H3z',
} as const;

export type GlyphName = keyof typeof GLYPH_PATHS;

/**
 * Which silhouette a garment type reads as.
 *
 * Several types share a shape on purpose: at 36dp a cardigan and a jacket are
 * the same outline, and inventing a distinct glyph for each of the 27 types
 * would add detail nobody can see. Anything with no obvious outline — a watch,
 * a belt — falls back to the tee, which is the most neutral shape.
 */
const GLYPH_OF_TYPE: Partial<Record<GarmentTypeId, GlyphName>> = {
  shirtBlouse: 'shirt',
  tshirtSweatshirt: 'tee',
  sweater: 'hoodie',
  cardigan: 'jacket',
  vest: 'tee',
  pants: 'trousers',
  shorts: 'trousers',
  skirt: 'trousers',
  tights: 'trousers',
  legWarmer: 'trousers',
  dress: 'tee',
  jumpsuit: 'trousers',
  jacket: 'jacket',
  coat: 'jacket',
  cape: 'jacket',
  shoe: 'shoe',
  sock: 'shoe',
};

/** The silhouette for a garment type. Never throws: unknown types get a tee. */
export function glyphForType(type: GarmentTypeId): GlyphName {
  return GLYPH_OF_TYPE[type] ?? 'tee';
}

export type GarmentGlyphProps = {
  shape: GlyphName;
  /** The garment's colour. Falls back to the theme's skeleton grey. */
  color?: string;
  size?: number;
};

export function GarmentGlyph({ shape, color, size = 26 }: GarmentGlyphProps) {
  const { colors } = useTheme();

  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d={GLYPH_PATHS[shape]}
        fill={color ?? colors.skeleton}
        stroke={colors.ink}
        strokeWidth={0.7}
        strokeLinejoin="round"
      />
    </Svg>
  );
}
