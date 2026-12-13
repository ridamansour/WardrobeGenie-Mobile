/**
 * Saving a catalogue piece to the wishlist, and taking it off again.
 *
 * Shared by the Shop tab's heart and the item page, so the two can never
 * disagree about whether a piece is saved or about what happens when nobody
 * is signed in.
 *
 * A catalogue row and a wishlist entry have no shared id — the wishlist is the
 * user's own list in Firestore, not a mirror of the shop — so they are matched
 * on what the user actually sees: this piece, at this shop.
 */

import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';

import type { ShopItem } from '@/db/types';
import type {
  WishlistDraft,
  WishlistItem,
  WishlistPriority,
  WishlistReason,
} from '@/services/firebase/wishlist';
import { useSessionStore } from '@/store/session-store';
import { useToastStore } from '@/store/toast-store';
import { useWishlistItems, useWishlistStore } from '@/store/wishlist-store';

/** Matches a catalogue row to a wishlist entry: this piece, at this shop. */
export function wishlistKey(title: string, shop: string | null): string {
  return `${title.trim().toLowerCase()}@${(shop ?? '').trim().toLowerCase()}`;
}

/** The wishlist entry for a catalogue piece, if it is saved. */
export function findSaved(items: WishlistItem[], item: ShopItem): WishlistItem | undefined {
  const key = wishlistKey(item.name, item.store);
  return items.find((entry) => wishlistKey(entry.title, entry.shop) === key);
}

/** Why a piece is worth saving, read from what the catalogue already knows. */
export function defaultReason(item: ShopItem): WishlistReason {
  return item.newOutfits > 0 ? 'fillsGap' : 'justWanted';
}

/** A wishlist entry's fields, as a draft that would recreate it. */
export function toDraft(entry: WishlistItem): WishlistDraft {
  return {
    title: entry.title,
    shop: entry.shop,
    url: entry.url,
    price: entry.price,
    currency: entry.currency,
    reason: entry.reason,
    priority: entry.priority,
    note: entry.note,
  };
}

export function useWishlistToggle() {
  const { t } = useTranslation();
  const router = useRouter();
  const wishlist = useWishlistItems();
  const add = useWishlistStore((state) => state.add);
  const remove = useWishlistStore((state) => state.remove);
  const userId = useSessionStore((state) => state.userId);
  const showToast = useToastStore((state) => state.show);

  /** True when saving is possible; otherwise says why and offers a way in. */
  const ensureSignedIn = (): boolean => {
    if (userId !== null) return true;
    // The wishlist belongs to an account; saying so beats a failed write.
    showToast({
      message: t('shop.signInToSave'),
      actionLabel: t('account.signIn'),
      onAction: () => router.push('/settings/account'),
    });
    return false;
  };

  const save = async (
    item: ShopItem,
    options: { reason?: WishlistReason; priority?: WishlistPriority } = {},
  ) => {
    if (!ensureSignedIn()) return;
    try {
      await add({
        title: item.name,
        shop: item.store,
        price: item.price,
        currency: item.currency,
        reason: options.reason ?? defaultReason(item),
        priority: options.priority ?? 'medium',
      });
      showToast({ message: t('shop.savedToWishlist', { name: item.name }) });
    } catch {
      showToast({ message: t('shop.wishlistWriteFailed'), tone: 'error' });
    }
  };

  /** Takes an entry off the list, with an undo that puts it back. */
  const unsave = async (entry: WishlistItem) => {
    try {
      await remove(entry.id);
      showToast({
        message: t('shop.removedFromWishlist', { name: entry.title }),
        actionLabel: t('common.undo'),
        // Re-added as a new document: Firestore has no undelete, and the
        // entry's fields are all that made it this entry.
        onAction: () => add(toDraft(entry)),
      });
    } catch {
      showToast({ message: t('shop.wishlistWriteFailed'), tone: 'error' });
    }
  };

  /** The Shop tab's one-tap heart. */
  const toggle = async (item: ShopItem) => {
    const existing = findSaved(wishlist, item);
    if (existing) await unsave(existing);
    else await save(item);
  };

  return { wishlist, save, unsave, toggle, ensureSignedIn };
}
