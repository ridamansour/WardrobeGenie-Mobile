/**
 * One piece on the Shop tab.
 *
 * The order of the lines is the order the decision gets made in: how well it
 * matches, whether somebody paid for the placement, what it is, where it is
 * from, then the price and what it would add to the wardrobe. Price last,
 * because "+12 outfits" is the thing the user cannot get anywhere else.
 *
 * The Sponsored tag sits beside the match score rather than in a corner. It
 * has to be read at the same moment as the score it qualifies, and it carries
 * its own colour token so it stays legible in both themes.
 */

import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { GarmentGlyph, glyphForType, Icon, Text, useInnerRadius } from '@/components/ui';
import type { ShopItem } from '@/db/types';
import { formatPrice } from './formatPrice';
import { useTheme } from '@/theme';
import { MIN_TOUCH_TARGET, radius, spacing } from '@/theme/tokens';

export type ShopItemRowProps = {
  item: ShopItem;
  onPress: () => void;
  /** True when this piece is already on the wishlist. */
  saved: boolean;
  /** Adds it, or takes it off again. */
  onToggleSave: () => void;
};

export function ShopItemRow({ item, onPress, saved, onToggleSave }: ShopItemRowProps) {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const innerRadius = useInnerRadius();

  const price = formatPrice(item.price, item.currency, i18n.language);

  // One label for the whole row. Read out piecemeal it would be five
  // unconnected fragments; the sponsorship is last so it is the qualifier on
  // everything before it, exactly as it reads by eye.
  const label = [
    item.name,
    price,
    t('shop.atStore', { store: item.store, city: item.city }),
    t('shop.matchPercent', { percent: item.matchPercent }),
    item.isSponsored ? t('shop.sponsored') : null,
  ]
    .filter(Boolean)
    .join(', ');

  return (
    <View style={styles.wrap}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        onPress={onPress}
        style={({ pressed }) => [
          styles.row,
          {
            backgroundColor: colors.surface,
            borderRadius: radius.md,
            borderColor: pressed ? colors.accent : 'transparent',
          },
        ]}
      >
      <View
        style={[
          styles.thumb,
          { backgroundColor: colors.surfaceSunken, borderRadius: innerRadius },
        ]}
      >
        <GarmentGlyph
          shape={glyphForType(item.type)}
          size={60}
          color={item.color ?? undefined}
        />
      </View>

      <View style={styles.body}>
        <View style={styles.tags}>
          <View
            style={[
              styles.matchTag,
              { backgroundColor: colors.accentWash, borderRadius: radius.pill },
            ]}
          >
            <Text variant="caption" style={[styles.matchText, { color: colors.accentDeep }]}>
              {t('shop.matchPercent', { percent: item.matchPercent })}
            </Text>
          </View>

          {item.isSponsored ? (
            <View
              style={[
                styles.matchTag,
                { backgroundColor: colors.sponsored, borderRadius: radius.pill },
              ]}
            >
              <Text
                variant="caption"
                style={[styles.matchText, { color: colors.onSponsored }]}
              >
                {t('shop.sponsored')}
              </Text>
            </View>
          ) : null}
        </View>

        <Text variant="bodyStrong" numberOfLines={2} style={styles.name}>
          {item.name}
        </Text>

        <Text variant="caption" tone="muted" numberOfLines={1}>
          {`${item.store} · ${item.city}`}
        </Text>

        <View style={styles.footer}>
          <Text variant="bodyStrong" style={styles.price}>
            {price}
          </Text>
          <Text variant="caption" tone="accent">
            {t('shop.newOutfits', { count: item.newOutfits })}
          </Text>
        </View>
      </View>
      </Pressable>

      {/* A sibling of the row's press target rather than a child, so saving a
          piece can never be mistaken for opening it. */}
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ selected: saved }}
        accessibilityLabel={
          saved ? t('shop.removeFromWishlist', { name: item.name })
                : t('shop.saveToWishlist', { name: item.name })
        }
        onPress={onToggleSave}
        style={styles.save}
      >
        {/* Saved is shown by the filled disc as well as the colour, so the
            state survives a greyscale screen and a colour-blind reader. */}
        <View
          style={[
            styles.saveDisc,
            {
              backgroundColor: saved ? colors.accentWash : 'transparent',
              borderColor: saved ? colors.accent : colors.line,
            },
          ]}
        >
          <Icon name="heart" size={18} color={saved ? colors.accentDeep : colors.inkMuted} />
        </View>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'relative' },
  saveDisc: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  save: {
    position: 'absolute',
    top: spacing.xs,
    insetInlineEnd: spacing.xs,
    width: MIN_TOUCH_TARGET,
    height: MIN_TOUCH_TARGET,
    alignItems: 'center',
    justifyContent: 'center',
  },
  row: {
    flexDirection: 'row',
    gap: spacing.md,
    padding: spacing.sm2,
    borderWidth: 1,
  },
  thumb: {
    width: 96,
    height: 96,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },

  body: { flex: 1, minWidth: 0, gap: spacing.xs },
  tags: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs2, flexWrap: 'wrap' },
  matchTag: { paddingHorizontal: spacing.sm, paddingVertical: spacing.xs },
  matchText: { fontSize: 12, fontWeight: '700' },

  name: { fontSize: 15 },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    marginTop: spacing.xxs,
  },
  price: { fontSize: 16, fontWeight: '700' },
});
