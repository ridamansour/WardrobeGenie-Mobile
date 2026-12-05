/**
 * The wishlist, kept live from Firestore.
 *
 * Unlike the wardrobe store, this one is a *subscription*: it opens a listener
 * while someone is signed in and closes it when they are not, so an item added
 * on another device shows up here without a refresh and an idle app is not
 * paying for reads.
 *
 * The status is deliberately specific. "Not configured" is the developer's
 * problem, "signed out" is something to ask the user about, and an error is
 * neither — collapsing all three into one empty state would tell the user
 * nothing about what to do.
 */

import { create } from 'zustand';

import {
  addWishlistItem,
  removeWishlistItem,
  updateWishlistItem,
  watchWishlist,
  type WishlistDraft,
  type WishlistItem,
} from '@/services/firebase/wishlist';
import { isFirebaseConfigured } from '@/services/firebase/config';

export type WishlistStatus =
  /** No Firebase project in this build. */
  | 'unconfigured'
  /** A project, but nobody signed in. */
  | 'signedOut'
  /** Listener open, first snapshot not in yet. */
  | 'loading'
  | 'ready'
  | 'error';

type WishlistState = {
  items: WishlistItem[];
  status: WishlistStatus;
  error: string | null;

  /** Opens the listener for the signed-in user. Safe to call repeatedly. */
  subscribe: (userId: string | null) => void;
  /** Closes the listener and clears the list. */
  unsubscribe: () => void;

  add: (draft: WishlistDraft) => Promise<void>;
  update: (id: string, patch: Partial<Omit<WishlistItem, 'id' | 'addedAt'>>) => Promise<void>;
  remove: (id: string) => Promise<void>;
};

/** The live listener, and who it belongs to, kept outside React. */
let stop: (() => void) | null = null;
let watchedUserId: string | null = null;

function initialStatus(): WishlistStatus {
  return isFirebaseConfigured() ? 'signedOut' : 'unconfigured';
}

export const useWishlistStore = create<WishlistState>()((set) => ({
  items: [],
  status: initialStatus(),
  error: null,

  subscribe: (userId) => {
    // Already watching this user: nothing to do. Re-subscribing would drop a
    // warm listener and pay for the whole collection again.
    if (stop && watchedUserId === userId) return;

    stop?.();
    stop = null;
    watchedUserId = userId;

    if (!isFirebaseConfigured()) {
      set({ items: [], status: 'unconfigured', error: null });
      return;
    }
    if (!userId) {
      set({ items: [], status: 'signedOut', error: null });
      return;
    }

    set({ status: 'loading', error: null });
    stop = watchWishlist(
      (items) => set({ items, status: 'ready', error: null }),
      (error) => set({ status: 'error', error: error.message }),
    );
  },

  unsubscribe: () => {
    stop?.();
    stop = null;
    watchedUserId = null;
    set({ items: [], status: initialStatus(), error: null });
  },

  // The writes do not touch `items`: the listener reports the change, so the
  // list has exactly one source and cannot show a write that did not land.
  add: async (draft) => {
    await addWishlistItem(draft);
  },
  update: async (id, patch) => {
    await updateWishlistItem(id, patch);
  },
  remove: async (id) => {
    await removeWishlistItem(id);
  },
}));

export const useWishlistItems = () => useWishlistStore((state) => state.items);
export const useWishlistStatus = () => useWishlistStore((state) => state.status);
