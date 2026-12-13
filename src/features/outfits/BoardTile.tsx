/**
 * A board, as a tile in the grid.
 *
 * The 2×2 block of thumbnails is a preview of what is inside, so a board can
 * be recognised without reading its name — which matters most for the boards
 * the user named themselves. A board with nothing in it draws empty wells
 * rather than borrowing another board's pieces.
 *
 * The selected tile takes a 2dp accent border and the accent wash. Both, not
 * one: the fill alone is too quiet in dark mode, and the border alone reads as
 * a focus ring.
 */

import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { GarmentGlyph, glyphForType, Text, type ThumbPiece } from '@/components/ui';
import { useTheme } from '@/theme';
import { radius, spacing } from '@/theme/tokens';

/** The grid is 2×2, so more than four previews cannot be shown. */
const PREVIEW_COUNT = 4;

export type BoardTileProps = {
  name: string;
  /** Wording for the count, e.g. "6 outfits". */
  countLabel: string;
  /** One piece from each of the first few outfits in the board. */
  preview: readonly ThumbPiece[];
  selected: boolean;
  onPress: () => void;
  /** Opens the board's menu; the prototype's press-and-hold. */
  onLongPress?: () => void;
  /** "Shared · 2", shown under the count when the board is shared. */
  sharedLabel?: string;
};

export function BoardTile({
  name,
  countLabel,
  preview,
  selected,
  onPress,
  onLongPress,
  sharedLabel,
}: BoardTileProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();

  const wells = Array.from({ length: PREVIEW_COUNT }, (_, index) => preview[index] ?? null);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={`${name}, ${countLabel}`}
      accessibilityHint={selected ? undefined : t('outfits.showBoardHint')}
      onPress={onPress}
      onLongPress={onLongPress}
      style={[
        styles.root,
        {
          borderRadius: radius.md,
          backgroundColor: selected ? colors.accentWash : colors.surface,
          borderColor: selected ? colors.accent : colors.line,
          borderWidth: selected ? 2 : 1,
          // Keeps the inner content from shifting by a pixel when the border
          // thickens on selection.
          paddingHorizontal: selected ? spacing.sm : spacing.sm2,
        },
      ]}
    >
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={[styles.grid, { backgroundColor: colors.surfaceSunken, borderRadius: radius.xs }]}
      >
        {/* Keyed by position, never by the piece: a preview takes the first
            garment of several outfits, and two outfits may well start with the
            same one — the same jeans twice is a fact about the board, not a
            duplicate to be collapsed. */}
        {wells.map((piece, index) => (
          <View key={`well-${index}`} style={styles.well}>
            {piece ? (
              <GarmentGlyph
                shape={glyphForType(piece.type)}
                color={piece.primaryColor ?? undefined}
                size={20}
              />
            ) : null}
          </View>
        ))}
      </View>

      <View style={styles.text}>
        <Text variant="bodyStrong" numberOfLines={1} style={styles.name}>
          {name}
        </Text>
        <Text variant="caption" tone="muted" numberOfLines={1}>
          {countLabel}
        </Text>
        {sharedLabel ? (
          <Text variant="caption" tone="accent" numberOfLines={1} style={styles.shared}>
            {sharedLabel}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  shared: { fontSize: 11, fontWeight: '700' },
  root: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm2,
    minHeight: 64,
    paddingVertical: spacing.sm,
  },
  grid: {
    width: 46,
    height: 46,
    flexDirection: 'row',
    flexWrap: 'wrap',
    padding: spacing.xxs,
    flexShrink: 0,
  },
  well: { width: 20, height: 20, alignItems: 'center', justifyContent: 'center' },

  text: { flex: 1, minWidth: 0 },
  name: { fontSize: 15 },
});
