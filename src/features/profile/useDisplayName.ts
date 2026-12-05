/**
 * The name to greet the user by, or null for a greeting without one.
 *
 * Two sources, in order: the signed-in account, then the seed file. Nothing is
 * hardcoded and there is no screen for typing a name — a developer sets the
 * local one with `node scripts/seed.mjs --name "…"`, and a real user's name
 * comes from their Firebase account.
 *
 * The session store deliberately holds only the *account's* name, so the
 * fallback lives here rather than being written into the store, where it would
 * look like someone had signed in.
 */

import { seedProfile } from '@/db/seed';
import { useSessionStore } from '@/store/session-store';

export function useDisplayName(): string | null {
  const accountName = useSessionStore((state) => state.displayName);
  return accountName ?? seedProfile().displayName;
}
