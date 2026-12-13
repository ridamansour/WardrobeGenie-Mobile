/**
 * The small garment drawings on a twin's profile: a 2×2 board thumbnail, and a
 * row of pieces for a look, with the piece like one the user owns outlined.
 */

import { StyleSheet, View } from 'react-native';

import { GarmentGlyph, glyphForType } from '@/components/ui';
import type { SharedPiece } from '@/db/types';
import { useTheme } from '@/theme';
import { radius } from '@/theme/tokens';

/** Four pieces in a square, the way the prototype previews a board. */
export function BoardThumb({ pieces }: { pieces: SharedPiece[] }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.grid, { backgroundColor: colors.surfaceSunken }]}>
      {pieces.slice(0, 4).map((piece, index) => (
        <View key={index} style={styles.cell}>
          <GarmentGlyph shape={glyphForType(piece.type)} color={piece.color} size={20} />
        </View>
      ))}
    </View>
  );
}

/** A look's pieces side by side; the user's own kind of piece is outlined. */
export function LookPieces({ pieces }: { pieces: SharedPiece[] }) {
  const { colors } = useTheme();
  return (
    <View style={styles.row}>
      {pieces.map((piece, index) => (
        <View
          key={index}
          style={[
            styles.mini,
            piece.yours
              ? { backgroundColor: colors.surface, borderColor: colors.accent, borderWidth: 2 }
              : { backgroundColor: colors.surfaceSunken },
          ]}
        >
          <GarmentGlyph shape={glyphForType(piece.type)} color={piece.color} size={36} />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    width: 52,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 2,
    padding: 3,
    borderRadius: radius.xs,
  },
  cell: { width: 22, height: 22, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', gap: 6 },
  mini: {
    flex: 1,
    height: 64,
    borderRadius: radius.xs,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
