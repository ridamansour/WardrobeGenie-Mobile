/**
 * The outfit, laid out the way you would put it on a bed before wearing it.
 *
 * The prototype places six garments at fixed points in a 236dp well, which
 * only works for exactly that outfit. The slots below keep its proportions —
 * the big layer and bottom across the top, shoes and small accessories along
 * the base — but assign them by role, so an outfit of three pieces or of eight
 * still reads as a flat lay rather than a grid.
 *
 * Positions are fractions of the well, not pixels, so the same arrangement
 * survives a narrow phone and a tablet.
 */

import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { GarmentGlyph, glyphForType } from '@/components/ui';
import { CATEGORY_OF_TYPE } from '@/constants/taxonomy';
import type { Garment } from '@/db/types';
import { useTheme } from '@/theme';
import { radius } from '@/theme/tokens';

/** The well's aspect, from the prototype: 350 × 236. */
const ASPECT = 350 / 236;

/**
 * Where each piece goes, in order of priority. `x`/`y` are the centre as a
 * fraction of the well; `size` is a fraction of its width.
 */
const SLOTS = [
  { x: 0.24, y: 0.31, size: 0.32 },
  { x: 0.47, y: 0.35, size: 0.27 },
  { x: 0.69, y: 0.33, size: 0.37 },
  { x: 0.27, y: 0.79, size: 0.22 },
  { x: 0.56, y: 0.79, size: 0.12 },
  { x: 0.84, y: 0.78, size: 0.17 },
  { x: 0.09, y: 0.62, size: 0.12 },
  { x: 0.92, y: 0.36, size: 0.12 },
] as const;

/**
 * Which slot a piece prefers, lowest first.
 *
 * The outer layer sits behind and to the left, the top next to it, the bottom
 * to its right; shoes and accessories go along the base. A piece whose
 * category is already taken simply takes the next free slot, which is why this
 * is an ordering and not a fixed mapping.
 */
const SLOT_ORDER: Record<string, number> = {
  outerwear: 0,
  tops: 1,
  onePiece: 1,
  bottoms: 2,
  shoes: 3,
  accessories: 4,
  headNeck: 5,
};

export type FlatLayProps = {
  pieces: Garment[];
  /** Describes the whole lay for a screen reader, built by the caller. */
  label: string;
};

export function FlatLay({ pieces, label }: FlatLayProps) {
  const { colors } = useTheme();

  const [width, setWidth] = useState(0);
  const height = width / ASPECT;

  // Sorted into slot order, then handed slots in turn. Sorting a copy keeps
  // the caller's order — which is the order the outfit was built in — intact.
  const placed = [...pieces]
    .sort(
      (a, b) =>
        (SLOT_ORDER[CATEGORY_OF_TYPE[a.type]] ?? 9) -
        (SLOT_ORDER[CATEGORY_OF_TYPE[b.type]] ?? 9),
    )
    .slice(0, SLOTS.length);

  return (
    <View
      accessibilityRole="image"
      accessibilityLabel={label}
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      style={[
        styles.well,
        { height: height || undefined, aspectRatio: height ? undefined : ASPECT },
        { backgroundColor: colors.surfaceSunken, borderRadius: radius.lg },
      ]}
    >
      {width > 0
        ? placed.map((piece, index) => {
            const slot = SLOTS[index];
            const size = slot.size * width;
            return (
              <View
                key={piece.id}
                style={{
                  position: 'absolute',
                  left: slot.x * width - size / 2,
                  top: slot.y * height - size / 2,
                }}
              >
                <GarmentGlyph
                  shape={glyphForType(piece.type)}
                  color={piece.primaryColor ?? undefined}
                  size={size}
                />
              </View>
            );
          })
        : null}
    </View>
  );
}

const styles = StyleSheet.create({
  well: { width: '100%', overflow: 'hidden' },
});
