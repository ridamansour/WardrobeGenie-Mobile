/**
 * Favourite looks on the profile: the user's three most-worn saved outfits,
 * drawn as the prototype draws them — a tall tile of pieces and a name.
 *
 * "Favourite" is read from what the user actually wears rather than from a
 * flag nobody has set, and the caption says so. Friends see outfits only,
 * never photos of clothes.
 */

import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Card, GarmentGlyph, Text, glyphForType } from '@/components/ui';
import type { Outfit } from '@/db/types';
import { useTheme } from '@/theme';
import { MIN_TOUCH_TARGET, radius, spacing } from '@/theme/tokens';
import { VisibilityButton } from './VisibilityButton';

export type FavouriteLooksCardProps = {
  outfits: Outfit[];
  isOwner: boolean;
  onOpen: (outfit: Outfit) => void;
  onChoose: () => void;
};

export function FavouriteLooksCard({ outfits, isOwner, onOpen, onChoose }: FavouriteLooksCardProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();

  const looks = [...outfits]
    .sort((a, b) => b.wornCount - a.wornCount || b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, 3);

  return (
    <Card style={styles.card}>
      <View style={styles.head}>
        <Text variant="bodyStrong" accessibilityRole="header" style={styles.flex}>
          {t('profile.favouriteLooks')}
        </Text>
        {isOwner ? (
          <VisibilityButton section="looks" sectionLabel={t('profile.favouriteLooks')} />
        ) : null}
      </View>

      {looks.length === 0 ? (
        <Text variant="caption" tone="muted">
          {t('profile.noLooksYet')}
        </Text>
      ) : (
        <View style={styles.row}>
          {looks.map((outfit) => (
            <Pressable
              key={outfit.id}
              accessibilityRole="button"
              accessibilityLabel={outfit.name}
              disabled={!isOwner}
              onPress={() => onOpen(outfit)}
              style={styles.look}
            >
              <View style={[styles.tile, { backgroundColor: colors.surfaceSunken }]}>
                {outfit.pieces.slice(0, 3).map((piece) => (
                  <GarmentGlyph
                    key={piece.id}
                    shape={glyphForType(piece.type)}
                    color={piece.primaryColor ?? undefined}
                    size={24}
                  />
                ))}
              </View>
              <Text variant="caption" numberOfLines={1} style={styles.name}>
                {outfit.name}
              </Text>
            </Pressable>
          ))}
        </View>
      )}

      <Text variant="caption" tone="muted">
        {isOwner ? t('profile.looksBasis') : t('profile.looksViewerNote')}
      </Text>
      {isOwner ? (
        <Pressable accessibilityRole="link" onPress={onChoose} style={styles.link}>
          <Text variant="small" tone="accent">
            {t('profile.chooseLooks')}
          </Text>
        </Pressable>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.sm },
  flex: { flex: 1 },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  row: { flexDirection: 'row', gap: spacing.sm },
  look: { flex: 1, minWidth: 0, gap: spacing.xs },
  tile: {
    height: 84,
    borderRadius: radius.xs,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  name: { fontWeight: '600' },
  link: { minHeight: MIN_TOUCH_TARGET, justifyContent: 'center' },
});
