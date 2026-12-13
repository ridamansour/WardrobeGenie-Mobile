/**
 * The icon set.
 *
 * Line icons on a 24×24 grid, stroked in `currentColor` so they inherit the
 * theme and the accent. Drawn as SVG paths rather than an icon font or emoji:
 * the guidelines rule emoji out, and a font would not take the accent colour.
 *
 * The Genie sparkle is the path from the prototype itself, so the tab bar
 * matches the design exactly.
 */

import Svg, { Path } from 'react-native-svg';

/** 24×24 path data. Add new icons here, never inline in a screen. */
export const ICON_PATHS = {
  genie: [
    'M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z',
    'M19 15l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z',
  ],
  // Layers for outfits and a hanger for clothes, as the prototype's tab bar
  // draws them — a bag here would read as a second Shop.
  outfits: ['M12 3 3 8l9 5 9-5z', 'M3 13l9 5 9-5'],
  clothes: [
    'M10 6a2 2 0 1 1 3 1.7c-.7.4-1 1-1 1.8V10',
    'M12 10 3.4 16.4c-.8.6-.4 1.6.5 1.6h16.2c.9 0 1.3-1 .5-1.6z',
  ],
  shop: ['M5 8h14l-1.2 12H6.2z', 'M9 8V6a3 3 0 0 1 6 0v2'],
  profile: ['M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z', 'M4 21a8 8 0 0 1 16 0'],
  plus: ['M12 5v14', 'M5 12h14'],
  search: ['M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16z', 'M21 21l-4.3-4.3'],
  filter: ['M4 6h16', 'M7 12h10', 'M10 18h4'],
  chevronEnd: ['M9 5l7 7-7 7'],
  check: ['M4 12.5 9 17.5 20 6.5'],
  close: ['M6 6l12 12', 'M18 6 6 18'],
  heart: ['M12 20s-7-4.5-7-9.5A4 4 0 0 1 12 7a4 4 0 0 1 7 3.5C19 15.5 12 20 12 20z'],
  settings: [
    'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
    'M19.4 14a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-2.7 1.1V20a2 2 0 1 1-4 0v-.1A1.6 1.6 0 0 0 7.5 18.4l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1A1.6 1.6 0 0 0 4 12.9H4a2 2 0 1 1 0-4h.1A1.6 1.6 0 0 0 5.6 7.5l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.6 1.6 0 0 0 1.8.3H10a1.6 1.6 0 0 0 1-1.5V4a2 2 0 1 1 4 0v.1a1.6 1.6 0 0 0 2.7 1.1l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0-.3 1.8V10a1.6 1.6 0 0 0 1.5 1H20a2 2 0 1 1 0 4h-.1a1.6 1.6 0 0 0-1.5 1z',
  ],
  calendar: ['M4 6h16v14H4z', 'M4 10h16', 'M8 3v4', 'M16 3v4'],
  location: ['M12 21s7-6.2 7-11a7 7 0 1 0-14 0c0 4.8 7 11 7 11z', 'M12 13a3 3 0 1 0 0-6 3 3 0 0 0 0 6z'],
  camera: [
    'M4 8h3l1.5-2h7L17 8h3v12H4z',
    'M12 17a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z',
  ],
  laundry: ['M5 4h14v16H5z', 'M12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z', 'M8 7h.01'],
  /** Weather row on Genie. Circles are drawn as arc paths — `Icon` strokes paths only. */
  sun: [
    'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z',
    'M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4',
  ],
  /** "Check my outfit" — a clipboard with a tick. */
  clipboardCheck: [
    'M9 11l3 3 8-8',
    'M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9',
  ],
  /** "Plan a matching look" — two people. */
  people: [
    'M8 5a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
    'M16 5a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
    'M3 20a5 5 0 0 1 10 0M11 20a5 5 0 0 1 10 0',
  ],
  /** Occasion glyphs, in the order the prototype lists them. */
  cup: ['M4 8h12v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z', 'M16 9h2a2 2 0 0 1 0 4h-2', 'M8 3v2M12 3v2'],
  book: ['M4 19V5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z', 'M8 7h7'],
  dinner: ['M7 3v18M5 3v5a2 2 0 0 0 4 0V3', 'M17 3c-2 2-2 6 0 8v10'],
  work: ['M3 8h18v12H3z', 'M9 8V5h6v3', 'M3 13h18'],
  ring: [
    'M9 9a5 5 0 1 0 0 10 5 5 0 0 0 0-10z',
    'M15 9a5 5 0 1 0 0 10 5 5 0 0 0 0-10z',
    'M10 4l2-2 2 2',
  ],
  gym: ['M6 7v10M18 7v10M3 10v4M21 10v4M6 12h12'],
  /** Clothes toolbar: change the sort order. */
  sort: ['M7 4v16M3 16l4 4 4-4', 'M17 20V4M13 8l4-4 4 4'],
  /** The three wardrobe layouts. */
  shelves: ['M3 5h5v5H3zM10 5h5v5h-5zM17 5h4M3 14h5v5H3zM10 14h5v5h-5zM17 14h4'],
  grid: [
    'M4 4h4v4H4zM10 4h4v4h-4zM16 4h4v4h-4z',
    'M4 10h4v4H4zM10 10h4v4h-4zM16 10h4v4h-4z',
    'M4 16h4v4H4zM10 16h4v4h-4zM16 16h4v4h-4z',
  ],
  list: ['M4 6h3M10 6h10M4 12h3M10 12h10M4 18h3M10 18h10'],
  /** Who can see this — the visibility control on the Profile tab. */
  eye: ['M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z', 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z'],
  /** "How we pick these" on Shop. The dot is a 0-length stroke with a round cap. */
  info: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z', 'M12 11v5', 'M12 8h.01'],
  /** The "⋯" that opens an item's own menu. Three 0-length round-capped strokes. */
  more: ['M5 12h.01', 'M12 12h.01', 'M19 12h.01'],
  /** Sharing a board: three nodes joined by two lines. */
  share: [
    'M18 8a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
    'M6 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
    'M18 22a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
    'M8.6 13.5l6.8 4M15.4 6.5l-6.8 4',
  ],
  /** Undoing a "not for me": an arrow curling back on itself. */
  undo: ['M4 9h10a5 5 0 0 1 0 10H9', 'M4 9l4-4M4 9l4 4'],
} as const;

export type IconName = keyof typeof ICON_PATHS;

export type IconProps = {
  name: IconName;
  /** Width and height in dp. Default 22, the tab-bar size. */
  size?: number;
  color: string;
  strokeWidth?: number;
  /** Set when the icon is the only content of a control; otherwise hidden. */
  label?: string;
};

export function Icon({ name, size = 22, color, strokeWidth = 1.8, label }: IconProps) {
  const a11y = label
    ? ({ accessibilityRole: 'image' as const, accessibilityLabel: label })
    : ({ accessibilityElementsHidden: true, importantForAccessibility: 'no' as const });

  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" {...a11y}>
      {ICON_PATHS[name].map((d) => (
        <Path
          key={d}
          d={d}
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ))}
    </Svg>
  );
}
