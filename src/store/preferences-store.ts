/**
 * App-wide preferences: appearance, language, feel, and which sections show on
 * the Genie home screen. Backs Settings › General.
 *
 * These are *settings*, not user data: they are edited in the UI, so they live
 * in AsyncStorage rather than in SQLite. Profile data (name, email, sizes) is
 * seeded by script and lives in the database — see `scripts/seed.ts`.
 *
 * Every selector is a separate subscription, so flipping the accent re-renders
 * only what reads the accent.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { DEFAULT_ACCENT, type AccentName } from '@/theme/palettes';
import {
  DEFAULT_ADS,
  DEFAULT_DATA,
  DEFAULT_NOTIFICATIONS,
  DEFAULT_PRIVACY,
  DEFAULT_PROFILE_DETAILS,
  DEFAULT_TRY_ON,
  type AdSettings,
  type DataSettings,
  type NotificationSettings,
  type OutfitRules,
  type PrivacySettings,
  type ProfileDetails,
  type TryOnSettings,
} from './settings-types';
import type { Density } from '@/theme/tokens';

/** "System" follows the phone, matching the platform default (Nielsen 4). */
export type ThemePreference = 'system' | 'light' | 'dark';

/** "System" follows the phone's language list. */
export type LanguagePreference = 'system' | 'en' | 'ar';

/**
 * Optional sections on Genie home. Turning one off removes it from home and
 * changes nothing else — the guidelines are explicit about that.
 */
export type HomeSection = 'weatherOutfit' | 'styleTwins' | 'localStores' | 'wornThisWeek';

export const DEFAULT_HOME_SECTIONS: Record<HomeSection, boolean> = {
  weatherOutfit: true,
  styleTwins: true,
  localStores: true,
  wornThisWeek: true,
};

/**
 * The parts of a profile whose audience the user chooses separately.
 *
 * Kept as its own list rather than a flag per card, so adding a section to
 * the profile forces a decision about who sees it.
 */
export type ProfileSection = 'style' | 'looks' | 'people' | 'opinions';

/** Who can see one section. Narrower to the right. */
export type Visibility = 'all' | 'friends' | 'me';

/** The order the eye button cycles through. */
export const VISIBILITY_ORDER: readonly Visibility[] = ['all', 'friends', 'me'];

/**
 * Defaults lean private where the content is about other people: who your
 * friends are, and what they said, start out visible to friends only.
 */
export const DEFAULT_PROFILE_VISIBILITY: Record<ProfileSection, Visibility> = {
  style: 'all',
  looks: 'all',
  people: 'friends',
  opinions: 'friends',
};

type PreferencesState = {
  theme: ThemePreference;
  accent: AccentName;
  density: Density;
  language: LanguagePreference;
  /** A light tap on save, like or swipe. */
  haptics: boolean;
  homeSections: Record<HomeSection, boolean>;
  /** Who sees each part of the profile. */
  profileVisibility: Record<ProfileSection, Visibility>;
  /** The groups behind the other Settings pages; see `settings-types`. */
  profileDetails: ProfileDetails;
  outfitRules: OutfitRules;
  tryOn: TryOnSettings;
  notifications: NotificationSettings;
  privacy: PrivacySettings;
  data: DataSettings;
  ads: AdSettings;
  /** False until AsyncStorage has been read; hold the splash until true. */
  hasHydrated: boolean;

  setTheme: (value: ThemePreference) => void;
  setAccent: (value: AccentName) => void;
  setDensity: (value: Density) => void;
  setLanguage: (value: LanguagePreference) => void;
  setHaptics: (value: boolean) => void;
  setHomeSection: (section: HomeSection, enabled: boolean) => void;
  /** Moves one section to the next audience in {@link VISIBILITY_ORDER}. */
  cycleVisibility: (section: ProfileSection) => Visibility;
  /** Merges a patch into one settings group. */
  update: <K extends SettingsGroup>(group: K, patch: Partial<PreferencesState[K]>) => void;
  /** Replaces the outfit rules whole, so a rule can be removed. */
  setOutfitRules: (rules: OutfitRules) => void;
  /** Restores factory defaults. Used by Settings › History & data. */
  reset: () => void;
};

/** The settings groups that `update` patches. */
export type SettingsGroup =
  | 'profileDetails'
  | 'tryOn'
  | 'notifications'
  | 'privacy'
  | 'data'
  | 'ads';

const DEFAULTS = {
  theme: 'system',
  accent: DEFAULT_ACCENT,
  density: 'comfortable',
  language: 'system',
  haptics: true,
  homeSections: DEFAULT_HOME_SECTIONS,
  profileVisibility: DEFAULT_PROFILE_VISIBILITY,
  profileDetails: DEFAULT_PROFILE_DETAILS,
  outfitRules: {} as OutfitRules,
  tryOn: DEFAULT_TRY_ON,
  notifications: DEFAULT_NOTIFICATIONS,
  privacy: DEFAULT_PRIVACY,
  data: DEFAULT_DATA,
  ads: DEFAULT_ADS,
} satisfies Omit<
  PreferencesState,
  | 'hasHydrated'
  | 'setTheme'
  | 'setAccent'
  | 'setDensity'
  | 'setLanguage'
  | 'setHaptics'
  | 'setHomeSection'
  | 'cycleVisibility'
  | 'update'
  | 'setOutfitRules'
  | 'reset'
>;

/** Groups stored as objects, which a newer version may have added keys to. */
const NESTED_GROUPS = [
  'homeSections',
  'profileVisibility',
  'profileDetails',
  'tryOn',
  'notifications',
  'privacy',
  'data',
  'ads',
] as const;

export const usePreferencesStore = create<PreferencesState>()(
  persist(
    (set, get) => ({
      ...DEFAULTS,
      hasHydrated: false,

      setTheme: (theme) => set({ theme }),
      setAccent: (accent) => set({ accent }),
      setDensity: (density) => set({ density }),
      setLanguage: (language) => set({ language }),
      setHaptics: (haptics) => set({ haptics }),
      setHomeSection: (section, enabled) =>
        set((state) => ({ homeSections: { ...state.homeSections, [section]: enabled } })),

      // Returns the new value so the caller can announce it without reading
      // the store back and racing its own write.
      cycleVisibility: (section) => {
        const current = get().profileVisibility[section];
        const next =
          VISIBILITY_ORDER[(VISIBILITY_ORDER.indexOf(current) + 1) % VISIBILITY_ORDER.length] ??
          'all';
        set((state) => ({
          profileVisibility: { ...state.profileVisibility, [section]: next },
        }));
        return next;
      },

      update: (group, patch) =>
        set((state) => ({ [group]: { ...state[group], ...patch } }) as Partial<PreferencesState>),
      setOutfitRules: (outfitRules) => set({ outfitRules }),

      reset: () => set({ ...DEFAULTS }),
    }),
    {
      name: 'wardrobegenie.preferences',
      storage: createJSONStorage(() => AsyncStorage),
      /** `hasHydrated` is runtime-only and must never be written to storage. */
      partialize: ({ hasHydrated: _hasHydrated, ...rest }) => rest,
      /**
       * One level deeper than the default shallow merge: preferences saved by
       * an older version lack keys added since, and those must come from the
       * defaults rather than read as undefined.
       */
      merge: (persisted, current) => {
        const saved = (persisted ?? {}) as Partial<PreferencesState>;
        const merged = { ...current, ...saved } as PreferencesState;
        for (const group of NESTED_GROUPS) {
          merged[group] = { ...current[group], ...(saved[group] ?? {}) } as never;
        }
        return merged;
      },
      /**
       * Runs after storage is read (and also on read failure, with an error).
       * Either way the app must proceed, so `hasHydrated` is set regardless —
       * a failed read simply leaves the defaults in place.
       */
      onRehydrateStorage: () => () => {
        usePreferencesStore.setState({ hasHydrated: true });
      },
    },
  ),
);

/** Resolves the "system" option against the phone's current scheme. */
export function resolveScheme(
  preference: ThemePreference,
  systemScheme: 'light' | 'dark' | null | undefined,
): 'light' | 'dark' {
  if (preference !== 'system') return preference;
  return systemScheme === 'dark' ? 'dark' : 'light';
}
