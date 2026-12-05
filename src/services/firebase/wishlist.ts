/**
 * The shop wishlist: pieces the user wants but does not own.
 *
 * This is the app's cloud-stored entity, and it is deliberately *not* a copy of
 * anything in SQLite. A wishlist item is a shop listing — a retailer, a link, a
 * price, and the reason it caught the user's eye. A garment is a thing they own
 * — a type, a material, a warmth rating, a wear count. The two share almost no
 * fields, and nothing here is synchronised from the local database.
 *
 * It lives in Firestore for two reasons that SQLite cannot serve: the user
 * expects a wishlist to follow them to a new phone, and `watchWishlist` keeps
 * the Shop tab live, so an item added on one device appears on another without
 * a refresh.
 *
 * Stored at `users/{uid}/wishlist/{itemId}` — a per-user subcollection, so a
 * security rule can be exactly "you may read and write your own, and nobody
 * else's".
 */

import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  type CollectionReference,
  type DocumentData,
  type QueryDocumentSnapshot,
  type Timestamp,
} from 'firebase/firestore';

import { currentUser, FirebaseNotConfiguredError } from './auth';
import { firestore } from './firestore';

/** Why a piece is on the list. Shapes how the Shop tab groups it. */
export const WISHLIST_REASONS = ['fillsGap', 'replacement', 'justWanted'] as const;
export type WishlistReason = (typeof WISHLIST_REASONS)[number];

export const WISHLIST_PRIORITIES = ['low', 'medium', 'high'] as const;
export type WishlistPriority = (typeof WISHLIST_PRIORITIES)[number];

export type WishlistItem = {
  /** The Firestore document id. */
  id: string;
  /** What the user wants, in their words: "Cream linen shirt". */
  title: string;
  /** Where they saw it. */
  shop: string | null;
  /** Link to the listing. */
  url: string | null;
  /** Asking price, in whole currency units. Null when they did not note one. */
  price: number | null;
  /** ISO 4217 code, e.g. "GBP". Null when the price is null. */
  currency: string | null;
  reason: WishlistReason;
  priority: WishlistPriority;
  note: string | null;
  /** When it was added, as an ISO instant. Null for a moment after adding,
   *  while the server timestamp is still on its way back. */
  addedAt: string | null;
};

export type WishlistDraft = {
  title: string;
  shop?: string | null;
  url?: string | null;
  price?: number | null;
  currency?: string | null;
  reason?: WishlistReason;
  priority?: WishlistPriority;
  note?: string | null;
};

/** Thrown when a wishlist call is made with nobody signed in. */
export class NotSignedInError extends Error {
  constructor() {
    super('The wishlist belongs to an account. Sign in first.');
    this.name = 'NotSignedInError';
  }
}

/**
 * The signed-in user's wishlist collection.
 *
 * Both failure modes are distinct on purpose: "no project configured" is a
 * setup problem for the developer, "not signed in" is something the UI should
 * ask the user to fix.
 */
function wishlistCollection(): CollectionReference<DocumentData> {
  const db = firestore();
  if (!db) throw new FirebaseNotConfiguredError();

  const user = currentUser();
  if (!user) throw new NotSignedInError();

  return collection(db, 'users', user.uid, 'wishlist');
}

/** Turns a Firestore document into a `WishlistItem`, filling in any gaps. */
function toItem(snapshot: QueryDocumentSnapshot<DocumentData>): WishlistItem {
  const data = snapshot.data();
  // A document written by an older version of the app, or by hand in the
  // console, may be missing anything — so every field is defaulted rather
  // than trusted.
  const addedAt = data.addedAt as Timestamp | null | undefined;

  return {
    id: snapshot.id,
    title: typeof data.title === 'string' ? data.title : '',
    shop: typeof data.shop === 'string' ? data.shop : null,
    url: typeof data.url === 'string' ? data.url : null,
    price: typeof data.price === 'number' ? data.price : null,
    currency: typeof data.currency === 'string' ? data.currency : null,
    reason: WISHLIST_REASONS.includes(data.reason as WishlistReason)
      ? (data.reason as WishlistReason)
      : 'justWanted',
    priority: WISHLIST_PRIORITIES.includes(data.priority as WishlistPriority)
      ? (data.priority as WishlistPriority)
      : 'medium',
    note: typeof data.note === 'string' ? data.note : null,
    addedAt: addedAt ? addedAt.toDate().toISOString() : null,
  };
}

/** Newest first, which is how the Shop tab lists them. */
function wishlistQuery() {
  return query(wishlistCollection(), orderBy('addedAt', 'desc'));
}

/** Reads the wishlist once. */
export async function listWishlist(): Promise<WishlistItem[]> {
  const snapshot = await getDocs(wishlistQuery());
  return snapshot.docs.map(toItem);
}

/**
 * Subscribes to the wishlist and keeps it current.
 *
 * Returns an unsubscribe function — call it when the screen goes away, or the
 * listener keeps costing reads. Errors are reported rather than thrown, since
 * there is no call stack to throw into once the listener is running.
 */
export function watchWishlist(
  onChange: (items: WishlistItem[]) => void,
  onError: (error: Error) => void,
): () => void {
  try {
    return onSnapshot(
      wishlistQuery(),
      (snapshot) => onChange(snapshot.docs.map(toItem)),
      onError,
    );
  } catch (error) {
    onError(error instanceof Error ? error : new Error(String(error)));
    return () => {};
  }
}

/** Adds an item. `addedAt` is set by the server, not the phone's clock. */
export async function addWishlistItem(draft: WishlistDraft): Promise<string> {
  const reference = await addDoc(wishlistCollection(), {
    title: draft.title,
    shop: draft.shop ?? null,
    url: draft.url ?? null,
    price: draft.price ?? null,
    currency: draft.currency ?? null,
    reason: draft.reason ?? 'justWanted',
    priority: draft.priority ?? 'medium',
    note: draft.note ?? null,
    addedAt: serverTimestamp(),
  });
  return reference.id;
}

export async function updateWishlistItem(
  id: string,
  patch: Partial<Omit<WishlistItem, 'id' | 'addedAt'>>,
): Promise<void> {
  await updateDoc(doc(wishlistCollection(), id), patch);
}

export async function removeWishlistItem(id: string): Promise<void> {
  await deleteDoc(doc(wishlistCollection(), id));
}
