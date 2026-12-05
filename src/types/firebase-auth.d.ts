/**
 * Declares `getReactNativePersistence`, which firebase@13 ships but does not
 * type on this platform.
 *
 * Why this file exists. `firebase/auth` is a bare `export * from
 * '@firebase/auth'`, and that package's `exports` map lists its conditions in
 * this order:
 *
 *     { "types": "./dist/auth-public.d.ts",
 *       "node":         { ... },
 *       "react-native": { "types": "./dist/rn/index.rn.d.ts", ... },
 *       ... }
 *
 * Export conditions are matched in order and the first hit wins. TypeScript
 * always matches `"types"`, so it takes the generic declarations and never
 * reaches the `react-native` branch — the only branch that declares this
 * function. Metro, which does not match `"types"`, resolves the same import to
 * `dist/rn/index.js`, where the function is genuinely exported and is what
 * Expo's own setup guide tells you to use.
 *
 * So the runtime is right and only the compiler's view is wrong. Rather than
 * cast at the call site and hide that, the missing export is declared here with
 * the exact signature from `dist/rn/.../react_native.d.ts`. Setting
 * `customConditions` cannot fix this: Expo's base tsconfig already sets
 * `["react-native"]`, and the `"types"` key still shadows it.
 *
 * Delete this file once firebase moves `"types"` below its platform
 * conditions, or once the umbrella package gains a `react-native` entry.
 */

import type { Persistence, ReactNativeAsyncStorage } from 'firebase/auth';

declare module 'firebase/auth' {
  /**
   * Stores the signed-in session in AsyncStorage, so it survives a restart.
   * Pass the result as `initializeAuth`'s `persistence`.
   */
  export function getReactNativePersistence(storage: ReactNativeAsyncStorage): Persistence;
}
