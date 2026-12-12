/**
 * Shop — pieces from local stores that go with what the user already owns.
 *
 * The tab's whole claim is in its count line: so many pieces, from so many
 * stores. That is what separates it from a shop window — the results are
 * ranked against the wardrobe, and they are drawn from more than one seller.
 * Both halves of that sentence are computed from the rows on screen, never
 * written in, so the claim cannot drift from the truth.
 *
 * Sponsored items are allowed, labelled, and explained in "How we pick these",
 * which is the condition under which they are allowed at all.
 *
 * The catalogue lives in SQLite and the filters live in the store, so leaving
 * the tab and coming back shows the same narrowed list rather than resetting
 * the user's work.
 */

import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Button, Icon, Screen, Text } from '@/components/ui';
import { HowWePickSheet } from '@/features/shop/HowWePickSheet';
import { LooksFromPeopleRow } from '@/features/shop/LooksFromPeopleRow';
import { ShopFiltersSheet } from '@/features/shop/ShopFiltersSheet';
import { ShopItemRow } from '@/features/shop/ShopItemRow';
import { WeatherNote } from '@/features/shop/WeatherNote';
import { WishlistSection } from '@/features/shop/WishlistSection';
import { useSessionStore } from '@/store/session-store';
import { useStyleTwins } from '@/store/home-store';
import {
  isUncapped,
  useShopFilters,
  useShopItems,
  useShopStore,
  useShopStoreCount,
  useShopStatus,
} from '@/store/shop-store';
import { formatPrice } from '@/features/shop/formatPrice';
import { useToastStore } from '@/store/toast-store';
import { useWishlistItems, useWishlistStore } from '@/store/wishlist-store';
import { useTheme } from '@/theme';
import { MIN_TOUCH_TARGET, radius, spacing } from '@/theme/tokens';

/**
 * The currency the catalogue is priced in.
 *
 * Taken from the rows rather than from a constant, so a catalogue priced
 * somewhere else formats correctly without a code change. Falls back only when
 * the list is empty and there is nothing to read it from.
 */
const FALLBACK_CURRENCY = 'ILS';

export default function ShopScreen() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();

  const items = useShopItems();
  const filters = useShopFilters();
  const status = useShopStatus();
  const storeCount = useShopStoreCount();
  const load = useShopStore((state) => state.load);
  const widenPrice = useShopStore((state) => state.widenPrice);

  const twins = useStyleTwins();
  const wishlist = useWishlistItems();
  const addToWishlist = useWishlistStore((state) => state.add);
  const removeFromWishlist = useWishlistStore((state) => state.remove);
  const userId = useSessionStore((state) => state.userId);
  const showToast = useToastStore((state) => state.show);

  const [filtersOpen, setFiltersOpen] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);

  useEffect(() => {
    if (status === 'idle') void load();
  }, [status, load]);

  // A catalogue row and a wishlist entry have no shared id — the wishlist is
  // a user's own list in Firestore, not a mirror of the shop — so they are
  // matched on what the user actually sees: this piece, at this shop.
  const savedKeys = new Set(wishlist.map((entry) => wishlistKey(entry.title, entry.shop)));

  const toggleSave = async (item: (typeof items)[number]) => {
    if (userId === null) {
      // The wishlist belongs to an account; saying so beats a failed write.
      showToast({
        message: t('shop.signInToSave'),
        actionLabel: t('account.signIn'),
        onAction: () => router.push('/settings/account'),
      });
      return;
    }

    const existing = wishlist.find(
      (entry) => wishlistKey(entry.title, entry.shop) === wishlistKey(item.name, item.store),
    );

    try {
      if (existing) {
        await removeFromWishlist(existing.id);
        showToast({ message: t('shop.removedFromWishlist', { name: item.name }) });
      } else {
        await addToWishlist({
          title: item.name,
          shop: item.store,
          price: item.price,
          currency: item.currency,
          // The catalogue already knows why this piece was shown: it is here
          // because it makes outfits the user cannot make today.
          reason: item.newOutfits > 0 ? 'fillsGap' : 'justWanted',
          priority: 'medium',
        });
        showToast({ message: t('shop.savedToWishlist', { name: item.name }) });
      }
    } catch {
      showToast({ message: t('shop.wishlistWriteFailed'), tone: 'error' });
    }
  };

  const currency = items[0]?.currency ?? FALLBACK_CURRENCY;
  const money = (amount: number) => formatPrice(amount, currency, i18n.language);

  const low = Math.min(filters.minPrice, filters.maxPrice);
  const high = Math.max(filters.minPrice, filters.maxPrice);

  const priceSummary = isUncapped(high)
    ? low > 0
      ? t('shop.priceAndUp', { price: money(low) })
      : t('shop.anyPrice')
    : `${money(low)}–${money(high)}`;

  // The chips repeat the filters outside the sheet, so the user can see what is
  // narrowing the list without opening anything. Each one reopens the sheet
  // rather than clearing itself: a chip that silently drops a filter when
  // tapped is the one thing people get wrong about this pattern.
  const summary = [
    t(`occasions.${filters.occasion}`),
    filters.storeKind ? t(`shop.storeKind.${filters.storeKind}`) : t('shop.allStores'),
    priceSummary,
  ];

  const notConnected = () =>
    showToast({
      message: t('common.comingSoon'),
      detail: 'This part of the service is not connected yet.',
    });

  const hasSponsored = items.some((item) => item.isSponsored);

  return (
    <Screen withTabBar scroll contentStyle={styles.content}>
      <View style={styles.header}>
        <View style={styles.headerText}>
          <Text variant="display" accessibilityRole="header">
            {t('shop.title')}
          </Text>
          <Text variant="caption" tone="muted">
            {t('shop.subtitle')}
          </Text>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('shop.wishlistCount', { count: wishlist.length })}
          onPress={() => router.push('/settings')}
          style={[
            styles.headerPill,
            { borderColor: colors.line, backgroundColor: colors.surface },
          ]}
        >
          <Icon name="heart" size={18} color={colors.danger} />
          <Text variant="small">{String(wishlist.length)}</Text>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('shop.howWePick')}
          onPress={() => setInfoOpen(true)}
          style={[
            styles.headerButton,
            { borderColor: colors.line, backgroundColor: colors.surface },
          ]}
        >
          <Icon name="info" size={20} color={colors.ink} />
        </Pressable>
      </View>

      <WeatherNote
        forecast={t('shop.weatherForecast')}
        consequence={t('shop.weatherConsequence')}
      />

      <View style={styles.filterRow}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('shop.filters')}
          onPress={() => setFiltersOpen(true)}
          style={[styles.filterButton, { backgroundColor: colors.ink }]}
        >
          <Icon name="filter" size={18} color={colors.bg} />
          <Text variant="small" tone="inherit" style={{ color: colors.bg }}>
            {t('shop.filters')}
          </Text>
        </Pressable>

        {summary.map((label) => (
          <Pressable
            key={label}
            accessibilityRole="button"
            accessibilityLabel={t('shop.changeFilter', { filter: label })}
            onPress={() => setFiltersOpen(true)}
            style={[
              styles.summaryChip,
              { borderColor: colors.line, backgroundColor: colors.surface },
            ]}
          >
            <Text variant="small" numberOfLines={1}>
              {label}
            </Text>
          </Pressable>
        ))}
      </View>

      <Text
        variant="caption"
        tone="muted"
        accessibilityRole="text"
        accessibilityLiveRegion="polite"
      >
        {/* Two separate claims, joined only when both are true: how wide the
            results are, and that paid placements can be turned off. */}
        {[
          t('shop.countLine', { count: items.length, stores: storeCount }),
          hasSponsored ? t('shop.plusHidesSponsored') : null,
        ]
          .filter(Boolean)
          .join(' · ')}
      </Text>

      {items.length > 0 ? (
        <View style={styles.list}>
          {items.map((item) => (
            <ShopItemRow
              key={item.id}
              item={item}
              onPress={notConnected}
              saved={savedKeys.has(wishlistKey(item.name, item.store))}
              onToggleSave={() => void toggleSave(item)}
            />
          ))}
        </View>
      ) : null}

      <LooksFromPeopleRow twins={twins} onPress={notConnected} />

      {status === 'ready' && items.length === 0 ? (
        <View
          style={[styles.empty, { borderColor: colors.line, borderRadius: radius.md }]}
        >
          <Text variant="bodyStrong" style={styles.emptyTitle}>
            {t('shop.noMatchesTitle')}
          </Text>
          <Text variant="caption" tone="muted" style={styles.emptyTitle}>
            {t('shop.noMatchesBody')}
          </Text>
          <Button label={t('shop.showAnyPrice')} fullWidth onPress={() => void widenPrice()} />
        </View>
      ) : null}

      <WishlistSection />

      <ShopFiltersSheet
        visible={filtersOpen}
        onClose={() => setFiltersOpen(false)}
        resultCount={items.length}
        currency={currency}
      />
      <HowWePickSheet visible={infoOpen} onClose={() => setInfoOpen(false)} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.md2 },

  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    paddingTop: spacing.xl,
  },
  headerText: { flex: 1, minWidth: 0, gap: spacing.xxs },
  headerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs2,
    height: MIN_TOUCH_TARGET,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    borderWidth: 1,
    flexShrink: 0,
  },
  headerButton: {
    width: MIN_TOUCH_TARGET,
    height: MIN_TOUCH_TARGET,
    borderRadius: radius.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },

  filterRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs2, flexWrap: 'wrap' },
  filterButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs2,
    height: MIN_TOUCH_TARGET,
    paddingHorizontal: spacing.md2,
    borderRadius: radius.pill,
  },
  summaryChip: {
    height: MIN_TOUCH_TARGET,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    borderWidth: 1,
  },

  list: { gap: spacing.sm2 },

  empty: {
    borderWidth: 1,
    borderStyle: 'dashed',
    padding: spacing.lg,
    gap: spacing.md,
    alignItems: 'center',
  },
  emptyTitle: { textAlign: 'center' },
});

/** Matches a catalogue row to a wishlist entry: this piece, at this shop. */
function wishlistKey(title: string, shop: string | null): string {
  return `${title.trim().toLowerCase()}@${(shop ?? '').trim().toLowerCase()}`;
}
