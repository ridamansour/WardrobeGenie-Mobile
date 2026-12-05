/**
 * Firebase project configuration, read from the environment.
 *
 * Expo inlines any variable named `EXPO_PUBLIC_*` into the bundle, and only
 * when it is referenced as a literal property of `process.env` — so each one is
 * spelled out below rather than read from a loop or a destructure, which would
 * silently produce `undefined`.
 *
 * These values are not secrets. A Firebase web config is public by design: it
 * identifies the project, it does not authorise anything. What protects the
 * data is Firestore security rules and the signed-in user's own token, never
 * the obscurity of these strings. Real secrets (an API token for our own
 * backend, say) belong in `expo-secure-store`, never here.
 *
 * Copy `.env.example` to `.env.local` and fill it in; `.env.local` is ignored
 * by git.
 */

export type FirebaseConfig = {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
};

/** Raw values, any of which may be missing until the project is set up. */
const raw = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
};

/** Which configuration values are still missing. Empty means ready to go. */
export function missingConfigKeys(): string[] {
  return Object.entries(raw)
    .filter(([, value]) => value === undefined || value.length === 0)
    .map(([key]) => key);
}

/**
 * True when every value is present.
 *
 * The app is built to work without Firebase — the wardrobe lives in SQLite and
 * needs no account — so this is a normal state to be in, not an error.
 */
export function isFirebaseConfigured(): boolean {
  return missingConfigKeys().length === 0;
}

/**
 * The configuration, or null when it is incomplete.
 *
 * Returning null rather than throwing keeps the decision with the caller: the
 * services below turn it into a clear "not connected" result, and no screen
 * has to guard against a half-built config.
 */
export function firebaseConfig(): FirebaseConfig | null {
  if (!isFirebaseConfigured()) return null;
  return raw as FirebaseConfig;
}
