/**
 * What the user has already worn in the last seven days.
 *
 * It is here to explain an absence: these pieces will not come back in today's
 * suggestions, and saying so is kinder than letting the user wonder why their
 * favourite jacket stopped being offered.
 */

import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { GarmentGlyph, glyphForType, Text } from '@/components/ui';
import type { Garment } from '@/db/types';
import { useTheme } from '@/theme';
import { radius, spacing } from '@/theme/tokens';

/** Tile size from the prototype. */
const TILE = 64;

export type WornThisWeekRowProps = {
  pieces: Garment[];
};

export function WornThisWeekRow({ pieces }: WornThisWeekRowProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();

  if (pieces.length === 0) return null;

  return (
    <View style={[styles.section, { borderTopColor: colors.line }]}>
      <View style={styles.header}>
        <Text variant="bodyStrong" accessibilityRole="header" style={styles.flex}>
          {t('genie.wornThisWeek')}
        </Text>
        <Text variant="caption" tone="muted" style={styles.note}>
          {t('genie.wontRepeatThese')}
        </Text>
      </View>

      <View style={styles.row}>
        {pieces.slice(0, 4).map((piece) => (
          <View
            key={piece.id}
            accessibilityLabel={piece.name}
            style={[
              styles.tile,
              { backgroundColor: colors.surfaceSunken, borderRadius: radius.sm },
            ]}
          >
            <GarmentGlyph
              shape={glyphForType(piece.type)}
              color={piece.primaryColor ?? undefined}
              size={38}
            />
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { borderTopWidth: 1, paddingTop: spacing.md2, gap: spacing.sm2 },
  flex: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.sm },
  note: { fontSize: 12 },
  row: { flexDirection: 'row', gap: spacing.sm2 },
  tile: { width: TILE, height: TILE, alignItems: 'center', justifyContent: 'center' },
});
