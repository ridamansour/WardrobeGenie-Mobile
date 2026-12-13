/**
 * A twin's initials on their own colour, as the prototype gives each person a
 * different pastel so a list of people is told apart at a glance. The colour
 * is picked from the name, so the same person is the same colour everywhere.
 */

import { Avatar } from '@/components/ui';

/** The prototype's person colours: background and initials. */
const PERSON_COLOURS: readonly [string, string][] = [
  ['#bfdcd8', '#174f4c'],
  ['#e3d5b8', '#4a3a1c'],
  ['#e3c8e0', '#4a2346'],
  ['#d6dcef', '#22315a'],
  ['#e3b2ae', '#5c2420'],
  ['#fbefc9', '#6b4a00'],
];

export function personColours(name: string): [string, string] {
  let hash = 0;
  for (const char of name) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return PERSON_COLOURS[hash % PERSON_COLOURS.length] ?? PERSON_COLOURS[0]!;
}

export function TwinAvatar({ name, size = 44 }: { name: string; size?: number }) {
  const [background, color] = personColours(name);
  return <Avatar name={name} size={size} background={background} color={color} />;
}
