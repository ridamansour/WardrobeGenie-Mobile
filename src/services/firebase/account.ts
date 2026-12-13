/**
 * Account actions behind Settings › Security & login and History & data.
 *
 * Only what the Firebase client can honestly do from a phone: say whether the
 * email is verified and send the link, send a password-reset link, and delete
 * the account with its wishlist. Passkeys, authenticator apps and signing out
 * other devices need server support this project does not have, so they are
 * not offered.
 */

import {
  deleteUser,
  EmailAuthProvider,
  reauthenticateWithCredential,
  sendEmailVerification,
  sendPasswordResetEmail,
  updatePassword,
  updateProfile,
  verifyBeforeUpdateEmail,
  type User,
} from 'firebase/auth';
import { collection, deleteDoc, getDocs } from 'firebase/firestore';

import { currentUser, firebaseAuth, FirebaseNotConfiguredError } from './auth';
import { firestore } from './firestore';

export type AccountKind = 'unconfigured' | 'signedOut' | 'guest' | 'email';

/** What sort of sign-in this phone has. */
export function accountKind(user: User | null = currentUser()): AccountKind {
  if (!firebaseAuth()) return 'unconfigured';
  if (!user) return 'signedOut';
  return user.isAnonymous ? 'guest' : 'email';
}

/** Sends the verification link to the signed-in user's own address. */
export async function sendVerificationLink(): Promise<void> {
  const user = currentUser();
  if (!user) throw new FirebaseNotConfiguredError();
  await sendEmailVerification(user);
}

/** Sends a password-reset link to an address. */
export async function sendResetLink(email: string): Promise<void> {
  const auth = firebaseAuth();
  if (!auth) throw new FirebaseNotConfiguredError();
  await sendPasswordResetEmail(auth, email);
}

/**
 * Deletes the wishlist, then the account.
 *
 * The wishlist goes first: once the user is deleted, the security rules no
 * longer let anyone reach their documents, and they would be orphaned.
 * Firebase refuses to delete an account whose sign-in is old
 * (`auth/requires-recent-login`); that error is passed on for the caller to
 * explain, since only signing in again fixes it.
 */
export async function deleteAccountAndWishlist(): Promise<void> {
  const user = currentUser();
  if (!user) return;

  const db = firestore();
  if (db) {
    const snapshot = await getDocs(collection(db, 'users', user.uid, 'wishlist'));
    await Promise.all(snapshot.docs.map((entry) => deleteDoc(entry.ref)));
  }
  await deleteUser(user);
}

/**
 * Starts an email change. Firebase emails the new address a link, and the
 * address only changes once that link is opened — so a typo cannot lock the
 * user out of their own account.
 */
export async function requestEmailChange(newEmail: string): Promise<void> {
  const user = currentUser();
  if (!user) throw new FirebaseNotConfiguredError();
  await verifyBeforeUpdateEmail(user, newEmail);
}

/**
 * Changes the password, after proving the current one. Firebase would demand
 * a recent sign-in anyway; asking for the current password up front turns that
 * into an ordinary field instead of a surprise error.
 */
export async function changePassword(current: string, next: string): Promise<void> {
  const user = currentUser();
  if (!user?.email) throw new FirebaseNotConfiguredError();
  await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, current));
  await updatePassword(user, next);
}

/** Renames the signed-in account. */
export async function renameAccount(displayName: string): Promise<void> {
  const user = currentUser();
  if (!user) throw new FirebaseNotConfiguredError();
  await updateProfile(user, { displayName });
}

/** The Firebase error code, if the value is a Firebase error. */
export function errorCode(error: unknown): string | null {
  return typeof error === 'object' && error !== null && 'code' in error
    ? String((error as { code: unknown }).code)
    : null;
}
