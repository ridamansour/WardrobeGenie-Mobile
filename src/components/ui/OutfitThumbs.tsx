/**
 * The little row of garment tiles that stands for an outfit.
 *
 * Appears on every card that refers to a look — the continue row, a settled
 * plan, an outfit in a list — so it lives here rather than being redrawn each
 * time. Shows at most `max` pieces and counts the rest, because four 36dp
 * tiles are the most that fit beside a title on the narrowest phone.
 */

import { StyleSheet, View } from 'react-native';

import type { GarmentTypeId } from '@/constants/taxonomy';
import { GarmentGlyph, glyphForType } from './GarmentGlyph';
import { Text } from './Text';
import { useTheme } from '@/theme';
import { radius, spacing } from '@/theme/tokens';

/**
 * The least a piece has to be to get a tile.
 *
 * Both `Garment` and `OutfitPiece` satisfy this, which is the point: a look in
 * the Outfits list and a plan on the Genie tab draw the same row without
 * either side converting.
 */
export type ThumbPiece = {
  id: string;
  type: GarmentTypeId;
  primaryColor: string | null;
};

export type OutfitThumbsProps = {
  pieces: readonly ThumbPiece[];
  /** How many tiles to draw before collapsing the rest into a "+N". */
  max?: number;
  /** Tile size. The prototype uses 36×40 on a card and 64×64 in a grid. */
  width?: number;
  height?: number;
};

export function OutfitThumbs({ pieces, max = 3, width = 36, height = 40 }: OutfitThumbsProps) {
  const { colors } = useTheme();

  const shown = pieces.slice(0, max);
  const extra = pieces.length - shown.length;

  const tile = {
    width,
    height,
    borderRadius: radius.xs,
    backgroundColor: colors.surfaceSunken,
  };

  return (
    // One label on the group: a screen reader should hear "an outfit", not
    // five unnamed images. The card around this names the look itself.
    <View style={styles.row} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {/* Position, not identity: callers pass a board preview as readily as
          an outfit's own pieces, and a preview may hold the same garment
          twice. */}
      {shown.map((piece, index) => (
        <View key={`${piece.id}-${index}`} style={[styles.tile, tile]}>
          <GarmentGlyph
            shape={glyphForType(piece.type)}
            color={piece.primaryColor ?? undefined}
            size={Math.round(Math.min(width, height) * 0.72)}
          />
        </View>
      ))}

      {extra > 0 ? (
        <View style={[styles.tile, tile, { backgroundColor: colors.lineSoft }]}>
          <Text variant="small" tone="muted">{`+${extra}`}</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.xs },
  tile: { alignItems: 'center', justifyContent: 'center' },
});
