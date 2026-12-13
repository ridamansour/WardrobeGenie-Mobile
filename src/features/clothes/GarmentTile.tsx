/**
 * One garment in the Clothes grid or on a shelf.
 *
 * Shows the photo when there is one and the garment's own silhouette, filled
 * with its colour, when there is not — a wardrobe typed in by hand still has
 * to read at a glance. The colour dot, the favourite heart and the wear line
 * are each a second cue beside colour, never colour alone.
 *
 * The wear line is also the laundry signal, and it is coloured by state:
 * amber for a piece going stale, accent for one in the wash. The words say
 * the same thing, so the colour only reinforces.
 */

import type { TFunction } from 'i18next';
import { Image } from 'expo-image';
import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { GarmentGlyph, glyphForType } from '@/components/ui/GarmentGlyph';
import { Icon } from '@/components/ui/Icon';
import { Text, type TextTone } from '@/components/ui/Text';
import type { Garment } from '@/db/types';
import { daysAgo } from '@/lib/dates';
import { useTheme } from '@/theme';
import { nestedRadius, radius, spacing } from '@/theme/tokens';

const TILE_PADDING = spacing.xs2;

/** A piece untouched for this long is "going stale". */
const STALE_AFTER_DAYS = 30;

export type GarmentTileProps = {
  garment: Garment;
  onPress: (id: string) => void;
  /** Press and hold: starts selecting, with this piece ticked. */
  onLongPress?: (id: string) => void;
  /** Fixed width for a shelf; omit to fill a grid column. */
  width?: number;
  /** Height of the picture area. 96 on a shelf, 92 in the grid. */
  pictureHeight?: number;
};

/**
 * The one line under the name: where this piece is, or how much it is used.
 *
 * Laundry wins over everything, because it is the only state that changes
 * what the user can do today.
 */
export function wearSummary(
  garment: Garment,
  t: TFunction,
): { text: string; tone: TextTone } {
  if (garment.inLaundry) {
    return {
      text: garment.laundryBackOn
        ? t('clothes.inLaundryBack', { day: garment.laundryBackOn })
        : t('clothes.quickInLaundry'),
      tone: 'accent',
    };
  }

  if (garment.wornCount === 0 || garment.lastWornAt === null) {
    return { text: t('clothes.neverWorn'), tone: 'muted' };
  }

  const days = daysAgo(garment.lastWornAt);
  if (days >= STALE_AFTER_DAYS) {
    const since =
      days >= 60
        ? t('clothes.monthsAgo', { count: Math.round(days / 30) })
        : t('clothes.daysAgo', { count: days });
    return { text: t('clothes.notWornFor', { since }), tone: 'onSponsored' };
  }

  return { text: t('clothes.wornTimesShort', { count: garment.wornCount }), tone: 'muted' };
}

function GarmentTileComponent({
  garment,
  onPress,
  onLongPress,
  width,
  pictureHeight = 96,
}: GarmentTileProps) {
  const { colors } = useTheme();
  const { t } = useTranslation();

  const summary = wearSummary(garment, t);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={garment.name}
      accessibilityHint={summary.text}
      onPress={() => onPress(garment.id)}
      onLongPress={onLongPress ? () => onLongPress(garment.id) : undefined}
      style={({ pressed }) => [
        styles.tile,
        width === undefined ? styles.flexible : { width },
        { backgroundColor: colors.surface, borderRadius: radius.md },
        pressed && styles.pressed,
      ]}
    >
      <View
        style={[
          styles.photo,
          {
            height: pictureHeight,
            backgroundColor: colors.surfaceSunken,
            borderRadius: nestedRadius(radius.md, TILE_PADDING),
          },
        ]}
      >
        {garment.imageUri ? (
          <Image
            source={{ uri: garment.imageUri }}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            // Photos are local files; caching them again would just duplicate.
            cachePolicy="none"
            accessibilityIgnoresInvertColors
          />
        ) : (
          <GarmentGlyph
            shape={glyphForType(garment.type)}
            color={garment.primaryColor ?? undefined}
            size={Math.round(pictureHeight * 0.6)}
          />
        )}

        {garment.isFavourite ? (
          <View style={styles.favourite}>
            <Icon name="heart" size={14} color={colors.danger} label={t('a11y.favourite')} />
          </View>
        ) : null}

        {garment.primaryColor ? (
          <View
            style={[
              styles.colorDot,
              { backgroundColor: garment.primaryColor, borderColor: colors.surface },
            ]}
          />
        ) : null}
      </View>

      <Text variant="small" numberOfLines={1} style={styles.name}>
        {garment.name}
      </Text>
      <Text variant="caption" tone={summary.tone} numberOfLines={1} style={styles.meta}>
        {summary.text}
      </Text>
    </Pressable>
  );
}

/** Memoised: the grid re-renders on every filter change and list rebuild. */
export const GarmentTile = memo(GarmentTileComponent);

const styles = StyleSheet.create({
  tile: { padding: TILE_PADDING, gap: spacing.xs2 },
  flexible: { flex: 1, minWidth: 0 },
  photo: { overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.8 },
  name: { paddingHorizontal: spacing.xxs, lineHeight: 17 },
  meta: { fontSize: 11, lineHeight: 15, paddingHorizontal: spacing.xxs, paddingBottom: spacing.xxs },
  favourite: { position: 'absolute', top: spacing.xs2, start: spacing.xs2 },
  colorDot: {
    position: 'absolute',
    bottom: spacing.xs2,
    end: spacing.xs2,
    width: 14,
    height: 14,
    borderRadius: radius.pill,
    borderWidth: 2,
  },
});
