/**
 * Identifiers for locally created records.
 *
 * Deliberately not a UUID library: these ids only ever have to be unique within
 * one phone's SQLite file, and avoiding a crypto polyfill keeps the bundle and
 * the Expo Go story simple. The timestamp prefix also makes ids sort roughly by
 * creation order, which is handy when reading the database by hand.
 *
 * If records ever sync between devices, swap this for `expo-crypto`'s
 * `randomUUID()` — the call sites do not care what the string looks like.
 */

const ALPHABET = 'abcdefghijklmnopqrstuvwxyz0123456789';

function randomSuffix(length: number): string {
  let out = '';
  for (let i = 0; i < length; i += 1) {
    out += ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
  }
  return out;
}

/**
 * A sortable, collision-resistant id.
 *
 * @param prefix short tag naming the record kind, e.g. `grm` for a garment
 * @example createId('grm') // "grm_m4k2p1x_7fq3ab"
 */
export function createId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${randomSuffix(6)}`;
}
