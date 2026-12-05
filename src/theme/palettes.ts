/**
 * Colour ramps for light and dark, plus the five selectable accents.
 *
 * Values are transcribed from the prototype's UI guidelines board and from
 * Settings › General › "Accent colour". Contrast ratios in the comments are the
 * ones the guidelines publish; every text pair here meets WCAG 2.2 AA (4.5:1).
 *
 * Dark is not inverted light: surfaces get *lighter* as they rise, the accent
 * gets brighter so it still passes, and garment photos keep their true colours.
 */

export type ColorScheme = 'light' | 'dark';

/** The five accents offered in Settings › General. */
export type AccentName = 'teal' | 'clay' | 'navy' | 'plum' | 'olive';

/** Order the swatches appear in the picker. */
export const ACCENT_ORDER = ['teal', 'clay', 'navy', 'plum', 'olive'] as const;

/** Brand default. Teal is WardrobeGenie's own colour. */
export const DEFAULT_ACCENT: AccentName = 'teal';

/**
 * One accent in one scheme.
 *
 * - `accent` — primary fill: buttons, the active tab, progress
 * - `onAccent` — text and icons drawn on `accent`
 * - `accentSoft` — quiet fill behind chips and highlights
 * - `onAccentSoft` — text drawn on `accentSoft`
 * - `accentWash` — the faintest accent fill: a selected card, an inline note.
 *   Lighter than `accentSoft`, so `ink` still reads on it at 4.5:1 and the two
 *   can sit side by side without the quieter one looking selected.
 * - `accentDeep` — pressed state, and accent-coloured text on a plain surface
 */
export type AccentRamp = {
  accent: string;
  onAccent: string;
  accentSoft: string;
  onAccentSoft: string;
  accentWash: string;
  accentDeep: string;
};

export const ACCENTS: Record<AccentName, Record<ColorScheme, AccentRamp>> = {
  teal: {
    light: {
      accent: '#1f6f6b', // 5.9:1 with white
      onAccent: '#ffffff',
      accentSoft: '#bfdcd8',
      onAccentSoft: '#174f4c', // 6.4:1
      accentWash: '#e7f1ef',
      accentDeep: '#174f4c',
    },
    dark: {
      accent: '#5fc2bb', // 7.2:1 with #0d2a28
      onAccent: '#0d2a28',
      accentSoft: '#2a4d4a',
      onAccentSoft: '#bfdcd8',
      accentWash: '#1b3330',
      accentDeep: '#8ad6d0',
    },
  },
  clay: {
    light: {
      accent: '#a4481c',
      onAccent: '#ffffff',
      accentSoft: '#f3d9c6',
      onAccentSoft: '#7d3615',
      accentWash: '#fbeee2',
      accentDeep: '#7d3615',
    },
    dark: {
      accent: '#f0a070',
      onAccent: '#2a1705',
      accentSoft: '#4a2f1c',
      onAccentSoft: '#f3d9c6',
      accentWash: '#33251a',
      accentDeep: '#f7bd97',
    },
  },
  navy: {
    light: {
      accent: '#2f4a8a',
      onAccent: '#ffffff',
      accentSoft: '#cfd9f2',
      onAccentSoft: '#233a6d',
      accentWash: '#e8edf9',
      accentDeep: '#233a6d',
    },
    dark: {
      accent: '#9db4f0',
      onAccent: '#131a2c',
      accentSoft: '#26304f',
      onAccentSoft: '#cfd9f2',
      accentWash: '#1b2233',
      accentDeep: '#bccbf6',
    },
  },
  plum: {
    light: {
      accent: '#6b3fa0',
      onAccent: '#ffffff',
      accentSoft: '#e0d0f2',
      onAccentSoft: '#512f7a',
      accentWash: '#f0e9f9',
      accentDeep: '#512f7a',
    },
    dark: {
      accent: '#c9a6f0',
      onAccent: '#1f1430',
      accentSoft: '#3a2a4f',
      onAccentSoft: '#e0d0f2',
      accentWash: '#271d33',
      accentDeep: '#dbc2f6',
    },
  },
  olive: {
    light: {
      accent: '#4f6228',
      onAccent: '#ffffff',
      accentSoft: '#dbe6bf',
      onAccentSoft: '#3c4a1e',
      accentWash: '#eef3e2',
      accentDeep: '#3c4a1e',
    },
    dark: {
      accent: '#b5c77a',
      onAccent: '#1b2110',
      accentSoft: '#333d1f',
      onAccentSoft: '#dbe6bf',
      accentWash: '#232a18',
      accentDeep: '#cbd99c',
    },
  },
};

/**
 * Everything that does not change with the accent.
 *
 * `sponsored` and `plus` are fixed brand signals: they stay recognisable
 * whichever accent is chosen, and neither is ever the only cue — a Sponsored
 * item always carries a text label too.
 */
export type BaseRamp = {
  /** Page background */
  bg: string;
  /** Raised card or sheet on `bg` */
  surface: string;
  /** Recessed fill: segment tracks, input wells, image placeholders */
  surfaceSunken: string;
  /** Hairline between sections */
  line: string;
  /** Lighter hairline inside a card or list */
  lineSoft: string;
  /** Primary text */
  ink: string;
  /** Labels and metadata */
  inkMuted: string;
  /** Destructive action; outlined, never the filled default */
  danger: string;
  onDanger: string;
  /** Quiet destructive fill, e.g. an error banner */
  dangerSoft: string;
  /** Sponsored chip fill */
  sponsored: string;
  onSponsored: string;
  /** Plus / paid-tier marker */
  plus: string;
  onPlus: string;
  /** Scrim behind a sheet or dialog */
  overlay: string;
  /** Loading skeleton fill */
  skeleton: string;
};

export const BASE: Record<ColorScheme, BaseRamp> = {
  light: {
    bg: '#f7f3ec', // 14.0:1 with ink
    surface: '#ffffff', // 6.3:1 with inkMuted
    surfaceSunken: '#ebe6dc',
    line: '#d9d2c5',
    lineSoft: '#efe9df',
    ink: '#1f2430',
    inkMuted: '#5a6072',
    danger: '#a3361f', // 6.8:1 on white
    onDanger: '#ffffff',
    dangerSoft: '#fbe5e3',
    sponsored: '#fbefc9',
    onSponsored: '#6b4a00', // 7.0:1
    plus: '#946017',
    onPlus: '#ffffff',
    overlay: 'rgba(31, 36, 48, 0.45)',
    skeleton: '#ebe6dc',
  },
  dark: {
    bg: '#15171c', // 15.4:1 with ink
    surface: '#1f232a', // 7.2:1 with inkMuted
    surfaceSunken: '#2a2f38',
    line: '#2f3540',
    lineSoft: '#262b33',
    ink: '#f1ede6',
    inkMuted: '#a9afbd',
    danger: '#ff8a7a', // 6.9:1 on surface
    onDanger: '#2b0f0a',
    dangerSoft: '#3a1f1b',
    sponsored: '#3a2f14',
    onSponsored: '#f3d98c',
    plus: '#e0b25f',
    onPlus: '#2a1c05',
    overlay: 'rgba(0, 0, 0, 0.6)',
    skeleton: '#2a2f38',
  },
};
