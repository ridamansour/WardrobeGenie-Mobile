/**
 * The Firebase app instance.
 *
 * Created on first use rather than at import time, so a project that has not
 * been configured yet costs nothing and breaks nothing. `getApps()` is checked
 * first because Fast Refresh re-runs this module, and initialising twice with
 * the same name throws.
 */

import { getApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app';

import { firebaseConfig } from './config';

/** The app, or null when the project is not configured. */
export function firebaseApp(): FirebaseApp | null {
  if (getApps().length > 0) return getApp();

  const config = firebaseConfig();
  if (!config) return null;

  return initializeApp(config);
}
