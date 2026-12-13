/**
 * One piece from the Shop tab, and the case for buying it.
 *
 * Every claim on this page is read from data the app holds: the match score
 * and new-outfit count come from the catalogue, and "goes with" is computed
 * from the user's own wardrobe. The prototype's score breakdown, sizes and
 * stock status need the recommendation service, so they are not drawn —
 * a number nobody computed is worse than no number.
 *
 * Saving and directions sit in a bar pinned to the bottom, because they are
 * what the user came here to decide.
 */

import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import {
  Button,
  Card,
  EmptyState,
  GarmentGlyph,
  glyphForType,
  Icon,
  Label,
  Screen,
  Text,
  useInnerRadius,
} from '@/components/ui';
import { CATEGORY_OF_TYPE, type CategoryId } from '@/constants/taxonomy';
import { getShopItem } from '@/db/repositories/shop';
import type { Garment, ShopItem } from '@/db/types';
import { formatPrice } from '@/features/shop/formatPrice';
import { HowWePickSheet } from '@/features/shop/HowWePickSheet';
import { openDirections } from '@/features/shop/openDirections';
import { SaveToWishlistSheet } from '@/features/shop/SaveToWishlistSheet';
import {
  defaultReason,
  findSaved,
  useWishlistToggle,
} from '@/features/shop/useWishlistToggle';
import { useToastStore } from '@/store/toast-store';
import { useWholeWardrobe } from '@/store/wardrobe-store';
import { useTheme } from '@/theme';
import { radius, spacing } from '@/theme/tokens';

/** Height of the pinned action bar, above the safe area. */
const BAR_HEIGHT = 76;

/** How many owned pieces the "goes with" row shows. */
const GOES_WITH_LIMIT = 6;

/**
 * Which of the user's categories a piece is worn with.
 *
 * Deliberately coarse — a top goes with bottoms and shoes — because this only
 * answers "do I own things to wear it with?", not "is this a good outfit?".
 * The second question is the recommender's.
 */
const WORN_WITH: Record<CategoryId, CategoryId[]> = {
  tops: ['bottoms', 'shoes', 'outerwear'],
  bottoms: ['tops', 'shoes', 'outerwear'],
  onePiece: ['shoes', 'outerwear', 'accessories'],
  outerwear: ['tops', 'bottoms', 'onePiece'],
  shoes: ['bottoms', 'onePiece', 'tops'],
  headNeck: ['tops', 'outerwear', 'onePiece'],
  accessories: ['tops', 'bottoms', 'onePiece'],
};

/** Owned pieces in the categories a catalogue piece is worn with. */
function goesWith(item: ShopItem, wardrobe: Garment[]): Garment[] {
  const partners = WORN_WITH[CATEGORY_OF_TYPE[item.type]] ?? [];
  return (
    wardrobe
      .filter((garment) => partners.includes(garment.category))
      // Pieces the user actually wears first: a suggestion built on something
      // that never leaves the wardrobe is not much of a reason to buy.
      .sort((a, b) => b.wornCount - a.wornCount)
  );
}

export default function ShopItemScreen() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const innerRadius = useInnerRadius();
  const { id } = useLocalSearchParams<{ id: string }>();

  const [item, setItem] = useState<ShopItem | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [saveOpen, setSaveOpen] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);

  const wardrobe = useWholeWardrobe();
  const { wishlist, save, unsave, ensureSignedIn } = useWishlistToggle();
  const showToast = useToastStore((state) => state.show);

  useEffect(() => {
    let live = true;
    void getShopItem(id)
      .then((found) => {
        if (live) setItem(found);
      })
      .finally(() => {
        if (live) setLoaded(true);
      });
    return () => {
      live = false;
    };
  }, [id]);

  const partners = useMemo(() => (item ? goesWith(item, wardrobe) : []), [item, wardrobe]);

  if (!item) {
    return (
      <Screen underHeader>
        {loaded ? (
          <EmptyState
            title={t('shopItem.goneTitle')}
            body={t('shopItem.goneBody')}
            actionLabel={t('common.back')}
            onAction={() => router.back()}
          />
        ) : null}
      </Screen>
    );
  }

  const saved = findSaved(wishlist, item);
  const price = formatPrice(item.price, item.currency, i18n.language);

  const reasons = [
    item.newOutfits > 0 ? t('shopItem.whyNewOutfits', { count: item.newOutfits }) : null,
    partners.length > 0 ? t('shopItem.whyGoesWith', { count: partners.length }) : null,
    item.occasions.length > 0
      ? t('shopItem.whyOccasions', {
          occasions: item.occasions.map((occasion) => t(`occasions.${occasion}`)).join(', '),
        })
      : null,
  ].filter((line): line is string => line !== null);

  const directions = async () => {
    if (!(await openDirections(item.store, item.city))) {
      showToast({ message: t('shopItem.mapsFailed'), tone: 'error' });
    }
  };

  return (
    <View style={styles.fill}>
      {/* The picture runs to the top edge, as in the prototype, so the header
          gives way to a floating back button. */}
      <Stack.Screen options={{ headerShown: false }} />

      <Screen scroll underHeader footerHeight={BAR_HEIGHT} contentStyle={styles.content}>
        <View
          style={[
            styles.hero,
            { backgroundColor: colors.surfaceSunken, paddingTop: insets.top, height: 250 + insets.top },
          ]}
          accessible
          accessibilityRole="image"
          accessibilityLabel={item.name}
        >
          <GarmentGlyph shape={glyphForType(item.type)} size={150} color={item.color ?? undefined} />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('common.back')}
            onPress={() => router.back()}
            style={[styles.backButton, { top: insets.top + spacing.sm }]}
          >
            <View style={styles.flipped}>
              <Icon name="chevronEnd" size={22} color="#1f2430" />
            </View>
          </Pressable>
          <View style={styles.heroTags}>
            <View style={[styles.tag, { backgroundColor: colors.accentWash }]}>
              <Text variant="caption" style={[styles.tagText, { color: colors.accentDeep }]}>
                {t('shop.matchPercent', { percent: item.matchPercent })}
              </Text>
            </View>
            {item.isSponsored ? (
              <View style={[styles.tag, { backgroundColor: colors.sponsored }]}>
                <Text variant="caption" style={[styles.tagText, { color: colors.onSponsored }]}>
                  {t('shop.sponsored')}
                </Text>
              </View>
            ) : null}
          </View>
        </View>

        <View style={styles.titleBlock}>
          <Text variant="heading" accessibilityRole="header">
            {item.name}
          </Text>
          <Text variant="caption" tone="muted">
            {`${item.store} · ${item.city}`}
          </Text>
          <Text variant="heading" style={styles.price}>
            {price}
          </Text>
        </View>

        {item.isSponsored ? (
          <Text variant="caption" tone="muted">
            {t('shopItem.sponsoredNote', { store: item.store })}
          </Text>
        ) : null}

        {reasons.length > 0 ? (
          <Card style={styles.card}>
            <Label>{t('shopItem.whyForYou')}</Label>
            {reasons.map((line) => (
              <View key={line} style={styles.reason}>
                <Icon name="check" size={18} color={colors.accentDeep} />
                <Text variant="body" style={styles.flex}>
                  {line}
                </Text>
              </View>
            ))}
            <Button
              variant="text"
              compact
              label={t('shop.howWePick')}
              onPress={() => setInfoOpen(true)}
              style={styles.howLink}
            />
          </Card>
        ) : null}

        {partners.length > 0 ? (
          <View style={styles.section}>
            <Label>{t('shopItem.goesWithTitle')}</Label>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.partners}
            >
              {partners.slice(0, GOES_WITH_LIMIT).map((garment) => (
                <Pressable
                  key={garment.id}
                  accessibilityRole="button"
                  accessibilityLabel={garment.name}
                  onPress={() => router.push(`/garment/${garment.id}`)}
                  style={({ pressed }) => [
                    styles.partner,
                    { backgroundColor: colors.surface, borderRadius: radius.sm },
                    pressed && styles.pressed,
                  ]}
                >
                  <View
                    style={[
                      styles.partnerThumb,
                      { backgroundColor: colors.surfaceSunken, borderRadius: innerRadius },
                    ]}
                  >
                    <GarmentGlyph
                      shape={glyphForType(garment.type)}
                      size={44}
                      color={garment.primaryColor ?? undefined}
                    />
                  </View>
                  <Text variant="caption" numberOfLines={2} center>
                    {garment.name}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
            <Text variant="caption" tone="muted">
              {t('shopItem.goesWithHint')}
            </Text>
          </View>
        ) : null}
      </Screen>

      <View
        style={[
          styles.bar,
          {
            backgroundColor: colors.surface,
            borderTopColor: colors.line,
            paddingBottom: insets.bottom + spacing.sm,
          },
        ]}
      >
        <Button
          variant="secondary"
          label={t('shopItem.directions')}
          icon={<Icon name="location" size={18} color={colors.accentDeep} />}
          onPress={() => void directions()}
          style={styles.flex}
        />
        <Button
          variant={saved ? 'secondary' : 'primary'}
          label={saved ? t('shopItem.onWishlist') : t('shopItem.save')}
          icon={
            <Icon name="heart" size={18} color={saved ? colors.danger : colors.onAccent} />
          }
          accessibilityHint={saved ? t('shopItem.removeHint') : undefined}
          onPress={() => {
            if (saved) void unsave(saved);
            else if (ensureSignedIn()) setSaveOpen(true);
          }}
          style={styles.flex}
        />
      </View>

      <SaveToWishlistSheet
        // Keyed on being open, so each opening starts from the defaults.
        key={saveOpen ? 'save-open' : 'save-closed'}
        visible={saveOpen}
        itemName={item.name}
        initialReason={defaultReason(item)}
        onClose={() => setSaveOpen(false)}
        onSave={(choice) => save(item, choice)}
      />
      <HowWePickSheet visible={infoOpen} onClose={() => setInfoOpen(false)} />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  flex: { flex: 1 },
  content: { gap: spacing.lg },

  hero: {
    marginTop: -spacing.sm,
    marginHorizontal: -spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backButton: {
    position: 'absolute',
    left: spacing.md,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.9)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  flipped: { transform: [{ scaleX: -1 }] },
  heroTags: {
    position: 'absolute',
    bottom: spacing.sm2,
    insetInlineStart: spacing.md2,
    flexDirection: 'row',
    gap: spacing.xs2,
  },
  tag: { paddingHorizontal: spacing.sm, paddingVertical: spacing.xs, borderRadius: radius.pill },
  tagText: { fontSize: 12, fontWeight: '700' },

  titleBlock: { gap: spacing.xxs },
  price: { marginTop: spacing.xs },

  card: { gap: spacing.sm },
  reason: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  howLink: { alignSelf: 'flex-start' },

  section: { gap: spacing.sm },
  partners: { gap: spacing.sm },
  partner: { width: 96, padding: spacing.xs2, gap: spacing.xs, alignItems: 'center' },
  partnerThumb: { width: 84, height: 72, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.7 },

  bar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    gap: spacing.sm,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
