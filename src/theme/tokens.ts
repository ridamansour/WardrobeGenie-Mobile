/**
 * Design tokens — the single source of truth for every screen.
 *
 * Transcribed from the "WardrobeGenie · Design system v1.1 · Final" UI
 * guidelines board in the prototype canvas. Nothing here depends on React or on
 * the active theme: these are the raw, mode-independent scales.
 *
 * Colours live in `./palettes.ts` because they change with light/dark and with
 * the chosen accent.
 */

/**
 * 4-point spacing grid.
 *
 * Guideline: screen edges 20 · between sections 16–20 · inside cards 12 ·
 * related items 8 (Gestalt proximity). The half-steps (2/6/10/14) are for dense
 * areas only: chip rows, list rows, toasts.
 */
export const spacing = {
  /** 2 — dense only */
  xxs: 2,
  /** 4 */
  xs: 4,
  /** 6 — dense only */
  xs2: 6,
  /** 8 — related items */
  sm: 8,
  /** 10 — dense only */
  sm2: 10,
  /** 12 — inside cards */
  md: 12,
  /** 14 — dense only */
  md2: 14,
  /** 16 — between sections */
  lg: 16,
  /** 20 — screen edges */
  xl: 20,
  /** 24 */
  xxl: 24,
  /** 32 */
  xxxl: 32,
} as const;

/**
 * Corner radii.
 *
 * Nested-corners rule: `inner radius = outer radius − padding`. A 20-radius card
 * with 12 padding holds an 8-radius picture. Equal radii make the gap look thick
 * at the corners and thin along the sides, so use {@link nestedRadius} whenever
 * one shape sits inside another.
 */
export const radius = {
  /** 8 — pictures and buttons inside cards, active segment */
  xs: 8,
  /** 12 — buttons, inputs, segment tracks (padding 4) */
  sm: 12,
  /** 16 — lists, settings groups, grid cards, toasts (padding 8) */
  md: 16,
  /** 20 — cards holding pictures or buttons (padding 12) */
  lg: 20,
  /** 24 — bottom sheets (top corners) */
  xl: 24,
  /** 40 — phone frame */
  xxl: 40,
  /** 999 — chips, tags, avatars, switches, progress bars */
  pill: 999,
} as const;

/**
 * Radius for a shape nested inside another, per the nested-corners rule.
 * Never returns a negative radius.
 *
 * @example nestedRadius(radius.lg, spacing.md) // 20 − 12 = 8
 */
export function nestedRadius(outer: number, padding: number): number {
  return Math.max(0, outer - padding);
}

/**
 * Minimum interactive size in dp — WCAG 2.2 AA target size plus Fitts's law.
 *
 * Chips and segments may *look* 36 tall, but their touch area must still reach
 * 44. Use {@link hitSlopFor} to pad a short control out to the minimum.
 */
export const MIN_TOUCH_TARGET = 44;

/** Height of a primary action button. Guideline: 52, never squashed. */
export const BUTTON_HEIGHT = 52;

/** Drawn height of a chip or segment; its touch area is still 44. */
export const CHIP_HEIGHT = 36;

/** Height of the bottom tab bar, excluding the safe-area inset. */
export const TAB_BAR_HEIGHT = 62;

/**
 * Vertical hit-slop that grows a short control to the 44dp minimum.
 *
 * @param drawnHeight the control's visual height, e.g. {@link CHIP_HEIGHT}
 */
export function hitSlopFor(drawnHeight: number) {
  const grow = Math.max(0, (MIN_TOUCH_TARGET - drawnHeight) / 2);
  return { top: grow, bottom: grow, left: 2, right: 2 };
}

/** Which font family a type variant is set in. */
export type FontRole = 'display' | 'sans';

export type TypeStyle = {
  fontSize: number;
  lineHeight: number;
  family: FontRole;
  /** Maps to a concrete font file in `fontFamily`; RN cannot synthesise weight. */
  weight: 'regular' | 'medium' | 'bold' | 'heavy';
  letterSpacing?: number;
  uppercase?: boolean;
};

/**
 * Type scale. Fraunces for headings, Figtree for everything you read or tap.
 *
 * Guideline: nothing below 11, body never below 15. Arabic uses the same sizes
 * with a right-to-left layout.
 */
export const typeScale = {
  /** 30/36 Fraunces — page titles: "Where are you going today?" */
  display: { fontSize: 30, lineHeight: 36, family: 'display', weight: 'bold' },
  /** 22/28 Fraunces — sheet and dialog titles: "Delete Olive jacket?" */
  title: { fontSize: 22, lineHeight: 28, family: 'display', weight: 'bold' },
  /** 18/24 Figtree — section headings */
  heading: { fontSize: 18, lineHeight: 24, family: 'sans', weight: 'bold' },
  /** 15/22 Figtree — body copy */
  body: { fontSize: 15, lineHeight: 22, family: 'sans', weight: 'regular' },
  /** 15/22 Figtree — emphasised body, list-row titles */
  bodyStrong: { fontSize: 15, lineHeight: 22, family: 'sans', weight: 'bold' },
  /** 13/19 Figtree — captions and metadata, usually inkMuted */
  caption: { fontSize: 13, lineHeight: 19, family: 'sans', weight: 'regular' },
  /** 13/19 Figtree — chips and small buttons */
  small: { fontSize: 13, lineHeight: 19, family: 'sans', weight: 'bold' },
  /** 16 Figtree — button labels */
  button: { fontSize: 16, lineHeight: 20, family: 'sans', weight: 'bold' },
  /** 11/16 Figtree +0.08em uppercase — field labels and eyebrows */
  label: {
    fontSize: 11,
    lineHeight: 16,
    family: 'sans',
    weight: 'bold',
    letterSpacing: 0.88,
    uppercase: true,
  },
  /** 11/16 Figtree — tab bar labels */
  tab: { fontSize: 11, lineHeight: 16, family: 'sans', weight: 'bold' },
} as const satisfies Record<string, TypeStyle>;

export type TypeVariant = keyof typeof typeScale;

/**
 * Font family names exactly as the `@expo-google-fonts` packages register them.
 * Loaded by `useAppFonts`; see `src/theme/fonts.ts`.
 */
export const fontFamily = {
  display: {
    regular: 'Fraunces_500Medium',
    medium: 'Fraunces_500Medium',
    bold: 'Fraunces_600SemiBold',
    heavy: 'Fraunces_600SemiBold',
  },
  sans: {
    regular: 'Figtree_400Regular',
    medium: 'Figtree_500Medium',
    bold: 'Figtree_600SemiBold',
    heavy: 'Figtree_700Bold',
  },
} as const satisfies Record<FontRole, Record<TypeStyle['weight'], string>>;

/**
 * Compact layout multiplier.
 *
 * Settings › General › "Compact layout — show more items with less spacing"
 * scales vertical gaps only. Touch targets and type never shrink.
 */
export const DENSITY_SCALE = { comfortable: 1, compact: 0.75 } as const;

export type Density = keyof typeof DENSITY_SCALE;

/** Motion durations. Guideline: visible feedback within 100ms. */
export const duration = {
  /** Press states, toggles */
  instant: 100,
  /** Sheets, toasts */
  normal: 220,
  /** Deliberate reveals, such as result cards appearing */
  slow: 360,
} as const;

/** How long a toast carrying an Undo action stays on screen. */
export const UNDO_TIMEOUT_MS = 6000;
