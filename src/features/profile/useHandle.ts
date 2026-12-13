/**
 * The user's @handle, as the Profile tab shows it: their first name, lower
 * case. Shared so the Profile tab and Style twins can never print two
 * different handles for the same person.
 */

import { useDisplayName } from './useDisplayName';

export function useHandle(): string {
  const name = useDisplayName();
  return `@${(name ?? 'you').split(' ')[0]?.toLowerCase() ?? 'you'}`;
}
