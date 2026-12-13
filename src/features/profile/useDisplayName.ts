/**
 * The name to greet the user by, or null for a greeting without one.
 *
 * Three sources, in order: the signed-in account, the name typed in
 * Settings › Personal details when there is no account to hold it, then the
 * seed file (`node scripts/seed.mjs --name "…"`). Nothing is hardcoded.
 *
 * The session store deliberately holds only the *account's* name, so the
 * fallback lives here rather than being written into the store, where it would
 * look like someone had signed in.
 */

import { seedProfile } from '@/db/seed';
import { usePreferencesStore } from '@/store/preferences-store';
import { useSessionStore } from '@/store/session-store';

export function useDisplayName(): string | null {
  const accountName = useSessionStore((state) => state.displayName);
  const localName = usePreferencesStore((state) => state.profileDetails.name);
  return accountName ?? localName ?? seedProfile().displayName;
}
