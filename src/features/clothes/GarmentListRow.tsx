/**
 * One garment as a list row.
 *
 * The list view exists for comparing: it is the only layout that shows
 * material and colour name beside the wear count, so a user deciding what to
 * get rid of can scan the facts rather than the pictures.
 */

import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { GarmentGlyph, glyphForType, Text } from '@/components/ui';
import { tKey } from '@/constants/taxonomy';
import type { Garment } from '@/db/types';
import { wearSummary } from './GarmentTile';
import { useTheme } from '@/theme';
import { radius, spacing } from '@/theme/tokens';

export type GarmentListRowProps = {
  garment: Garment;
  onPress: (id: string) => void;
  /** The first row has no divider above it. */
  first: boolean;
};

function GarmentListRowComponent({ garment, onPress, first }: GarmentListRowProps) {
  const { colors } = useTheme();
  const { t } = useTranslation();

  const summary = wearSummary(garment, t);

  // Category · material, skipping whichever is missing rather than leaving a
  // stray separator behind.
  const facts = [t(tKey.category(garment.category)), garment.material && t(tKey.material(garment.material))]
    .filter(Boolean)
    .join(' · ');

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${garment.name}, ${facts}`}
      accessibilityHint={summary.text}
      onPress={() => onPress(garment.id)}
      style={({ pressed }) => [
        styles.row,
        !first && { borderTopWidth: 1, borderTopColor: colors.lineSoft },
        pressed && { backgroundColor: colors.bg },
      ]}
    >
      <View
        style={[
          styles.picture,
          { backgroundColor: colors.surfaceSunken, borderRadius: radius.xs },
        ]}
      >
        <GarmentGlyph
          shape={glyphForType(garment.type)}
          color={garment.primaryColor ?? undefined}
          size={34}
        />
      </View>

      <View style={styles.text}>
        <Text variant="bodyStrong" numberOfLines={1}>
          {garment.name}
        </Text>
        <Text variant="caption" tone="muted" numberOfLines={1} style={styles.facts}>
          {facts}
        </Text>
      </View>

      <View style={styles.stats}>
        <Text variant="small">{`${garment.wornCount}×`}</Text>
        <Text variant="caption" tone={summary.tone} style={styles.lastWorn} numberOfLines={1}>
          {summary.text}
        </Text>
      </View>
    </Pressable>
  );
}

export const GarmentListRow = memo(GarmentListRowComponent);

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 68,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  picture: { width: 52, height: 52, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  text: { flex: 1, minWidth: 0, gap: spacing.xxs },
  facts: { fontSize: 12 },
  stats: { alignItems: 'flex-end', gap: spacing.xxs, flexShrink: 0, maxWidth: 110 },
  lastWorn: { fontSize: 11 },
});
