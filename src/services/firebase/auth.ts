/**
 * Authentication.
 *
 * Sessions are kept in AsyncStorage, so a signed-in user stays signed in across
 * launches; without an explicit persistence the Firebase JS SDK falls back to
 * in-memory and silently signs the user out every time the app restarts.
 *
 * Nothing about the user is hard-coded here or anywhere else in the UI: the
 * display name and id come from the signed-in account, or from the seed script
 * for local work.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  createUserWithEmailAndPassword,
  getReactNativePersistence,
  initializeAuth,
  onAuthStateChanged,
  signInAnonymously,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  type Auth,
  type User,
} from 'firebase/auth';

import { firebaseApp } from './app';

let instance: Auth | null = null;

/**
 * The Auth instance, or null when Firebase is not configured.
 *
 * `initializeAuth` is used instead of `getAuth` because only the former takes
 * a persistence, and it must be called before anything else touches auth.
 */
export function firebaseAuth(): Auth | null {
  if (instance) return instance;

  const app = firebaseApp();
  if (!app) return null;

  instance = initializeAuth(app, {
    persistence: getReactNativePersistence(AsyncStorage),
  });
  return instance;
}

/** Thrown when a screen asks for an account and there is no project behind it. */
export class FirebaseNotConfiguredError extends Error {
  constructor() {
    super('Firebase is not configured. Fill in EXPO_PUBLIC_FIREBASE_* in .env.local.');
    this.name = 'FirebaseNotConfiguredError';
  }
}

function requireAuth(): Auth {
  const auth = firebaseAuth();
  if (!auth) throw new FirebaseNotConfiguredError();
  return auth;
}

/** The signed-in user, or null. Synchronous: does not wait for restore. */
export function currentUser(): User | null {
  return firebaseAuth()?.currentUser ?? null;
}

/**
 * Subscribes to sign-in changes.
 *
 * Returns an unsubscribe function. When Firebase is not configured it reports
 * "nobody is signed in" once and then does nothing, so a caller needs no
 * special case.
 */
export function watchUser(onChange: (user: User | null) => void): () => void {
  const auth = firebaseAuth();
  if (!auth) {
    onChange(null);
    return () => {};
  }
  return onAuthStateChanged(auth, onChange);
}

/** Signs in without an account, for trying the app out. */
export async function signInAsGuest(): Promise<User> {
  const { user } = await signInAnonymously(requireAuth());
  return user;
}

export async function signInWithEmail(email: string, password: string): Promise<User> {
  const { user } = await signInWithEmailAndPassword(requireAuth(), email, password);
  return user;
}

/** Creates an account. The display name is set in the same step. */
export async function registerWithEmail(
  email: string,
  password: string,
  displayName: string,
): Promise<User> {
  const { user } = await createUserWithEmailAndPassword(requireAuth(), email, password);
  if (displayName.length > 0) {
    await updateProfile(user, { displayName });
  }
  return user;
}

export async function signOutUser(): Promise<void> {
  const auth = firebaseAuth();
  if (!auth) return;
  await signOut(auth);
}
