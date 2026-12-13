/**
 * The whole wishlist, as a page.
 *
 * The Shop tab shows the first few entries; this is where the list is sorted,
 * walked to and pruned. The header line says how many pieces and what they
 * add up to, because "what would all this cost" is the question a wishlist is
 * for. The total is only shown when every priced entry is in one currency —
 * adding shekels to pounds would print a number that means nothing.
 *
 * The prototype's distance sort and price-drop alerts need stock and location
 * data from the stores, which the app does not have. Sorting is by what the
 * entries do carry: when they were added, their price, and how much the user
 * wants them.
 */

import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import {
  Button,
  Card,
  Chip,
  EmptyState,
  Icon,
  Screen,
  SectionHeader,
  SegmentedControl,
  Text,
} from '@/components/ui';
import { formatPrice } from '@/features/shop/formatPrice';
import { openDirections } from '@/features/shop/openDirections';
import { useWishlistToggle } from '@/features/shop/useWishlistToggle';
import type { WishlistItem, WishlistPriority } from '@/services/firebase/wishlist';
import { useToastStore } from '@/store/toast-store';
import { useWishlistStatus, useWishlistStore } from '@/store/wishlist-store';
import { useTheme } from '@/theme';
import { spacing } from '@/theme/tokens';

type WishlistSort = 'newest' | 'price' | 'priority';

const PRIORITY_RANK: Record<WishlistPriority, number> = { high: 0, medium: 1, low: 2 };

const capitalise = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);

function sorted(items: WishlistItem[], sort: WishlistSort): WishlistItem[] {
  const list = [...items];
  switch (sort) {
    case 'newest':
      // The store already holds them newest first; an entry whose server
      // timestamp is still on its way is the newest of all.
      return list;
    case 'price':
      // Unpriced entries last: there is nothing to compare them on.
      return list.sort(
        (a, b) => (a.price ?? Number.POSITIVE_INFINITY) - (b.price ?? Number.POSITIVE_INFINITY),
      );
    case 'priority':
      return list.sort((a, b) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority]);
  }
}

export default function WishlistScreen() {
  const { t, i18n } = useTranslation();
  const router = useRouter();

  const status = useWishlistStatus();
  const error = useWishlistStore((state) => state.error);
  const { wishlist, unsave } = useWishlistToggle();
  const [sort, setSort] = useState<WishlistSort>('newest');

  if (status === 'unconfigured' || status === 'signedOut' || status === 'error') {
    const copy = {
      unconfigured: { title: t('shop.wishlistOfflineTitle'), body: t('shop.wishlistOfflineBody') },
      signedOut: { title: t('shop.wishlistSignedOutTitle'), body: t('shop.wishlistSignedOutBody') },
      error: { title: t('shop.wishlistErrorTitle'), body: error ?? '' },
    }[status];

    return (
      <Screen underHeader>
        <EmptyState
          title={copy.title}
          body={copy.body}
          actionLabel={status === 'signedOut' ? t('account.signIn') : undefined}
          onAction={status === 'signedOut' ? () => router.push('/settings/account') : undefined}
        />
      </Screen>
    );
  }

  if (status === 'ready' && wishlist.length === 0) {
    return (
      <Screen underHeader>
        <EmptyState
          title={t('shop.wishlistEmptyTitle')}
          body={t('shop.wishlistEmptyBody')}
          actionLabel={t('wishlist.browseShop')}
          onAction={() => router.back()}
        />
      </Screen>
    );
  }

  const priced = wishlist.filter((item) => item.price !== null && item.currency !== null);
  const currencies = new Set(priced.map((item) => item.currency));
  const total =
    priced.length > 0 && currencies.size === 1
      ? formatPrice(
          priced.reduce((sum, item) => sum + (item.price ?? 0), 0),
          priced[0]?.currency ?? 'ILS',
          i18n.language,
        )
      : null;

  const countLine = [t('wishlist.pieces', { count: wishlist.length }), total
    ? t('wishlist.inTotal', { total })
    : null]
    .filter(Boolean)
    .join(' · ');

  return (
    <Screen scroll underHeader contentStyle={styles.content}>
      <Text variant="caption" tone="muted" accessibilityLiveRegion="polite">
        {status === 'loading' ? t('common.loading') : countLine}
      </Text>

      <SegmentedControl<WishlistSort>
        value={sort}
        onChange={setSort}
        options={[
          { value: 'newest', label: t('wishlist.sortNewest') },
          { value: 'price', label: t('wishlist.sortPrice') },
          { value: 'priority', label: t('wishlist.sortPriority') },
        ]}
      />

      <View style={styles.list}>
        {sorted(wishlist, sort).map((item) => (
          <WishlistCard key={item.id} item={item} onRemove={() => void unsave(item)} />
        ))}
      </View>

      <Text variant="caption" tone="muted">
        {t('wishlist.privacyNote')}
      </Text>
    </Screen>
  );
}

function WishlistCard({ item, onRemove }: { item: WishlistItem; onRemove: () => void }) {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const showToast = useToastStore((state) => state.show);

  const price =
    item.price !== null && item.currency
      ? formatPrice(item.price, item.currency, i18n.language)
      : null;

  return (
    <Card style={styles.card}>
      <View style={styles.cardHead}>
        <View style={styles.flex}>
          <SectionHeader
            title={item.title}
            subtitle={[item.shop, t(`shop.reason${capitalise(item.reason)}`)]
              .filter(Boolean)
              .join(' · ')}
          />
        </View>
        {price ? (
          <Text variant="bodyStrong" style={styles.price}>
            {price}
          </Text>
        ) : null}
      </View>

      <View style={styles.tags}>
        <Chip
          label={t('wishlist.priorityLabel', {
            priority: t(`shop.priority${capitalise(item.priority)}`),
          })}
          selected={item.priority === 'high'}
        />
      </View>

      {item.note ? (
        <Text variant="caption" tone="muted">
          {item.note}
        </Text>
      ) : null}

      <View style={[styles.actions, { borderTopColor: colors.lineSoft }]}>
        {item.shop ? (
          <Button
            compact
            variant="secondary"
            label={t('shopItem.directions')}
            icon={<Icon name="location" size={16} color={colors.accentDeep} />}
            onPress={async () => {
              if (!(await openDirections(item.shop ?? ''))) {
                showToast({ message: t('shopItem.mapsFailed'), tone: 'error' });
              }
            }}
            style={styles.flex}
          />
        ) : null}
        <Button
          compact
          variant="text"
          label={t('common.remove')}
          accessibilityHint={t('wishlist.removeHint', { name: item.title })}
          onPress={onRemove}
        />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.md },
  list: { gap: spacing.sm2 },
  flex: { flex: 1, minWidth: 0 },
  card: { gap: spacing.sm },
  cardHead: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  price: { fontSize: 16 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs2 },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingTop: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
