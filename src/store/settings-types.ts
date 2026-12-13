/**
 * The shapes and defaults of the settings pages beyond General.
 *
 * Kept apart from the store so the pages can import the option lists without
 * pulling in AsyncStorage, and so each group's defaults sit beside its type.
 *
 * Several of these are read by the app today — location, history retention,
 * hidden sponsored stores, the try-on photo. The rest are preferences the
 * recommendation service reads once it is connected; until then they are kept
 * and shown back, and the pages say so rather than pretend they act.
 */

import type { GarmentTypeId } from '@/constants/taxonomy';

// ── Personal details & sizes ────────────────────────────────────────────────

export const AGE_RANGES = ['18-24', '25-34', '35-44', '45-54', '55+', 'unsaid'] as const;
export type AgeRange = (typeof AGE_RANGES)[number];

export const CUTS = ['womens', 'mens', 'both'] as const;
export type Cut = (typeof CUTS)[number];

export const SIZE_SYSTEMS = ['eu', 'us', 'uk'] as const;
export type SizeSystem = (typeof SIZE_SYSTEMS)[number];

export const TOP_SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL'] as const;
export const WAIST_SIZES = ['26', '28', '30', '32', '34', '36'] as const;
export const LENGTH_SIZES = ['30', '32', '34'] as const;
export const SHOE_SIZES = ['37', '38', '39', '40', '41', '42', '43', '44'] as const;

export const FITS = ['slim', 'regular', 'oversized'] as const;
export type Fit = (typeof FITS)[number];

export const COVERAGES = ['any', 'more'] as const;
export type Coverage = (typeof COVERAGES)[number];

/** Usual spend per item, in whole currency units; null means any. */
export const BUDGETS = [100, 200, 400, null] as const;
export type Budget = (typeof BUDGETS)[number];

export const AVOIDABLE_COLOURS = ['mustard', 'neon', 'pink', 'orange', 'purple'] as const;
export const AVOIDABLE_MATERIALS = ['wool', 'polyester', 'leather', 'linen'] as const;

export type ProfileDetails = {
  /** The name typed here when there is no account to keep it in. */
  name: string | null;
  ageRange: AgeRange | null;
  cut: Cut;
  sizeSystem: SizeSystem;
  top: string | null;
  waist: string | null;
  length: string | null;
  shoe: string | null;
  fit: Fit;
  coverage: Coverage;
  budget: Budget;
  avoidColours: string[];
  avoidMaterials: string[];
  comfortFirst: boolean;
  avoidRepeats: boolean;
};

export const DEFAULT_PROFILE_DETAILS: ProfileDetails = {
  name: null,
  ageRange: null,
  cut: 'both',
  sizeSystem: 'eu',
  top: null,
  waist: null,
  length: null,
  shoe: null,
  fit: 'regular',
  coverage: 'any',
  budget: null,
  avoidColours: [],
  avoidMaterials: [],
  comfortFirst: true,
  avoidRepeats: true,
};

// ── Outfit rules ────────────────────────────────────────────────────────────

/** Optional is the absence of a rule, so it is not stored. */
export type OutfitRule = 'always' | 'never';
export type OutfitRules = Partial<Record<GarmentTypeId, OutfitRule>>;

/**
 * Types that cannot be "always": an outfit is either a top and a bottom or a
 * one-piece, so demanding a dress in every outfit would forbid trousers.
 */
export const NEVER_ALWAYS: readonly GarmentTypeId[] = ['dress', 'jumpsuit'];

// ── Try-on ──────────────────────────────────────────────────────────────────

export const BODY_SHAPES = [
  'hourglass',
  'pear',
  'invertedTriangle',
  'rectangle',
  'apple',
  'unsaid',
] as const;
export type BodyShape = (typeof BODY_SHAPES)[number];

export const SIZE_PREVIEWS = ['mine', 'up', 'down'] as const;
export type SizePreview = (typeof SIZE_PREVIEWS)[number];

export const BACKGROUNDS = ['plain', 'room', 'street'] as const;
export type TryOnBackground = (typeof BACKGROUNDS)[number];

export type TryOnSettings = {
  /** A file in the app's own documents folder, or null. */
  photoUri: string | null;
  photoUpdatedAt: string | null;
  heightCm: number | null;
  bodyShape: BodyShape;
  sizePreview: SizePreview;
  background: TryOnBackground;
  showLabels: boolean;
  shareWithTwins: boolean;
};

export const DEFAULT_TRY_ON: TryOnSettings = {
  photoUri: null,
  photoUpdatedAt: null,
  heightCm: null,
  bodyShape: 'unsaid',
  sizePreview: 'mine',
  background: 'plain',
  showLabels: true,
  shareWithTwins: false,
};

// ── Notifications ───────────────────────────────────────────────────────────

export const MORNING_TIMES = ['07:00', '07:30', '08:00', '08:30'] as const;
export type MorningTime = (typeof MORNING_TIMES)[number];

/** Every kind of notification, in the order the page lists them. */
export const NOTIFICATION_KINDS = [
  'morning',
  'weather',
  'opinion',
  'replies',
  'plans',
  'picks',
  'drops',
  'tips',
  'news',
] as const;
export type NotificationKind = (typeof NOTIFICATION_KINDS)[number];

export type NotificationSettings = {
  all: boolean;
  morningTime: MorningTime;
  quietHours: boolean;
} & Record<NotificationKind, boolean>;

export const DEFAULT_NOTIFICATIONS: NotificationSettings = {
  all: true,
  morningTime: '07:30',
  quietHours: true,
  morning: true,
  weather: true,
  opinion: true,
  replies: true,
  plans: true,
  picks: false,
  drops: true,
  tips: false,
  news: false,
};

// ── Privacy ─────────────────────────────────────────────────────────────────

export type OutfitsAudience = 'friends' | 'me';

export type PrivacySettings = {
  searchable: boolean;
  outfitsAudience: OutfitsAudience;
  shareStyleMix: boolean;
  /** When false, the app never reads the phone's location. */
  nearbyStores: boolean;
};

export const DEFAULT_PRIVACY: PrivacySettings = {
  searchable: false,
  outfitsAudience: 'friends',
  shareStyleMix: true,
  nearbyStores: true,
};

// ── History & data ──────────────────────────────────────────────────────────

export const RETENTIONS = ['forever', 'year', 'month'] as const;
export type Retention = (typeof RETENTIONS)[number];

/** Days of outfit history each retention keeps; null keeps everything. */
export const RETENTION_DAYS: Record<Retention, number | null> = {
  forever: null,
  year: 365,
  month: 30,
};

export type DataSettings = {
  improveRecommendations: boolean;
  historyRetention: Retention;
};

export const DEFAULT_DATA: DataSettings = {
  improveRecommendations: true,
  historyRetention: 'forever',
};

// ── Ads ─────────────────────────────────────────────────────────────────────

export type AdSettings = {
  personalised: boolean;
  /** Interests the user took away; never used again. */
  removedInterests: string[];
  /** Stores whose sponsored pieces the user does not want shown. */
  hiddenSponsorStores: string[];
};

export const DEFAULT_ADS: AdSettings = {
  personalised: true,
  removedInterests: [],
  hiddenSponsorStores: [],
};
