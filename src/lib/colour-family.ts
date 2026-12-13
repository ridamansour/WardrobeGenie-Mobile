/**
 * Which named colour a piece's exact colour is closest to, for the Clothes
 * filter. A wardrobe's colours come from photos and are never exactly "blue",
 * so filtering by name has to mean "nearest to blue" rather than "equal to".
 */

/** The filter's colours, from the prototype. */
export const FILTER_COLOURS = [
  { id: 'white', hex: '#ffffff' },
  { id: 'black', hex: '#2b2f36' },
  { id: 'blue', hex: '#6f8fbf' },
  { id: 'green', hex: '#556b2f' },
  { id: 'brown', hex: '#7a5230' },
  { id: 'beige', hex: '#e3d5b8' },
] as const;

function rgb(hex: string): [number, number, number] | null {
  const match = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!match?.[1]) return null;
  const value = parseInt(match[1], 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

/** The id of the nearest filter colour, or null when the colour is unknown. */
export function colourFamilyOf(hex: string | null): string | null {
  if (!hex) return null;
  const target = rgb(hex);
  if (!target) return null;
  let best: string | null = null;
  let bestDistance = Number.POSITIVE_INFINITY;
  for (const colour of FILTER_COLOURS) {
    const candidate = rgb(colour.hex);
    if (!candidate) continue;
    // Weighted RGB distance: close enough to how people group colours for a
    // filter, without pulling in a colour-science library.
    const distance =
      2 * (target[0] - candidate[0]) ** 2 +
      4 * (target[1] - candidate[1]) ** 2 +
      3 * (target[2] - candidate[2]) ** 2;
    if (distance < bestDistance) {
      bestDistance = distance;
      best = colour.id;
    }
  }
  return best;
}
