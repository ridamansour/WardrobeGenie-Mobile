/**
 * The wishlist, on the Shop tab.
 *
 * Shows one of four honest states rather than a single blank panel: no project
 * configured, nobody signed in, nothing saved, or the list. Each says what it
 * is and what would change it, because "empty" on its own is the least useful
 * thing a screen can say.
 */

import { Linking, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Button, Card, Chip, ListGroup, ListRow, SectionHeader } from '@/components/ui';
import { useWishlistItems, useWishlistStatus, useWishlistStore } from '@/store/wishlist-store';
import { spacing } from '@/theme/tokens';
import type { WishlistItem } from '@/services/firebase/wishlist';

/** How many saved pieces the Shop tab shows before "See all". */
const PREVIEW_COUNT = 3;

export type WishlistSectionProps = {
  /** Opens the full wishlist page. */
  onSeeAll: () => void;
};

export function WishlistSection({ onSeeAll }: WishlistSectionProps) {
  const { t } = useTranslation();
  const status = useWishlistStatus();
  const items = useWishlistItems();
  const error = useWishlistStore((state) => state.error);

  if (status === 'unconfigured' || status === 'signedOut' || status === 'error') {
    const copy = {
      unconfigured: {
        title: t('shop.wishlistOfflineTitle'),
        body: t('shop.wishlistOfflineBody'),
      },
      signedOut: {
        title: t('shop.wishlistSignedOutTitle'),
        body: t('shop.wishlistSignedOutBody'),
      },
      error: {
        title: t('shop.wishlistErrorTitle'),
        body: error ?? '',
      },
    }[status];

    return (
      <Card style={styles.card}>
        <SectionHeader title={copy.title} subtitle={copy.body} />
      </Card>
    );
  }

  return (
    <View style={styles.card}>
      <SectionHeader
        title={t('shop.wishlist')}
        subtitle={
          status === 'loading'
            ? t('common.loading')
            : items.length > 0
              ? t('shop.wishlistCount', { count: items.length })
              : t('shop.wishlistSubtitle')
        }
      />

      {status === 'ready' && items.length === 0 ? (
        <Card>
          <SectionHeader
            title={t('shop.wishlistEmptyTitle')}
            subtitle={t('shop.wishlistEmptyBody')}
          />
        </Card>
      ) : null}

      {items.length > 0 ? (
        <ListGroup>
          {items.slice(0, PREVIEW_COUNT).map((item) => (
            <WishlistRow key={item.id} item={item} />
          ))}
        </ListGroup>
      ) : null}

      {items.length > 0 ? (
        <Button
          variant="secondary"
          fullWidth
          label={
            items.length > PREVIEW_COUNT
              ? t('shop.seeWholeWishlist', { count: items.length })
              : t('shop.manageWishlist')
          }
          onPress={onSeeAll}
        />
      ) : null}
    </View>
  );
}

function WishlistRow({ item }: { item: WishlistItem }) {
  const { t } = useTranslation();

  const reasonLabel = t(
    `shop.reason${item.reason.charAt(0).toUpperCase()}${item.reason.slice(1)}`,
  );

  // Formatted in the user's own locale, so a price reads the way they expect.
  const price =
    item.price !== null && item.currency
      ? new Intl.NumberFormat(undefined, { style: 'currency', currency: item.currency }).format(
          item.price,
        )
      : item.price !== null
        ? String(item.price)
        : undefined;

  return (
    <ListRow
      title={item.title}
      subtitle={[item.shop, reasonLabel].filter(Boolean).join(' · ')}
      value={price}
      // Only rows with a link are pressable; the rest are plain text, so a
      // tap never does nothing.
      onPress={item.url ? () => void Linking.openURL(item.url as string) : undefined}
      trailing={
        item.priority === 'high' ? (
          <Chip label={t('shop.priorityHigh')} selected />
        ) : undefined
      }
    />
  );
}

const styles = StyleSheet.create({
  card: {
    marginTop: spacing.lg,
    gap: spacing.sm,
  },
});
