/**
 * Mirrors Firebase Auth into the session store, and opens the wishlist
 * listener for whoever is signed in.
 *
 * Mounted once, in the root layout. Firebase restores a persisted session
 * asynchronously, so the first report is usually "signed out" and the real
 * answer arrives a moment later — which is why this is a subscription and not
 * a one-off read.
 *
 * Nothing about the user is invented here: the display name is whatever the
 * account carries, and an anonymous guest simply has none.
 */

import { useEffect } from 'react';

import { watchUser } from '@/services/firebase/auth';
import { useSessionStore } from '@/store/session-store';
import { useWishlistStore } from '@/store/wishlist-store';

export function useAuthSync(): void {
  useEffect(() => {
    const stop = watchUser((user) => {
      useSessionStore.getState().setUser(
        user ? { userId: user.uid, displayName: user.displayName } : null,
      );
      useWishlistStore.getState().subscribe(user?.uid ?? null);
    });

    return () => {
      stop();
      useWishlistStore.getState().unsubscribe();
    };
  }, []);
}
