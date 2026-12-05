/**
 * The Firestore handle.
 *
 * Firestore holds what genuinely belongs in the cloud: things the user wants on
 * every device, and things that change while the app is open. The wardrobe
 * itself is *not* one of those — it lives in SQLite, where it is fast, works
 * offline and needs no account. Nothing in this app copies garment rows up to
 * Firestore.
 */

import { getFirestore, type Firestore } from 'firebase/firestore';

import { firebaseApp } from './app';

/** Firestore, or null when the project is not configured. */
export function firestore(): Firestore | null {
  const app = firebaseApp();
  return app ? getFirestore(app) : null;
}
