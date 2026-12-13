/**
 * The Shop tab's catalogue and its filters.
 *
 * The filters live in the store rather than in the screen so that leaving the
 * tab and coming back does not throw away what the user narrowed to — the same
 * reason the Clothes tab keeps its query here. They are deliberately *not*
 * persisted across launches: a price range chosen for one shopping session
 * should not quietly hide half the catalogue a week later.
 *
 * Changing a filter re-queries SQLite instead of filtering in JavaScript. The
 * catalogue is small enough that either would work, but doing it in SQL means
 * the same code path still holds when the catalogue comes from the service and
 * is far larger.
 */

import { create } from 'zustand';

import type { OccasionId } from '@/constants/taxonomy';
import { listShopItems } from '@/db/repositories/shop';
import type { ShopItem, ShopQuery, StoreKind } from '@/db/types';
import { usePreferencesStore } from './preferences-store';

/**
 * The catalogue for a filter, less the sponsored pieces of any store the user
 * hid in Settings › Ad controls. A hidden store's ordinary listings stay: the
 * user turned off its paid placements, not the shop.
 */
async function listVisible(query: ShopQuery): Promise<ShopItem[]> {
  const hidden = usePreferencesStore.getState().ads.hiddenSponsorStores;
  const items = await listShopItems(query);
  return hidden.length === 0
    ? items
    : items.filter((item) => !(item.isSponsored && hidden.includes(item.store)));
}

export type LoadStatus = 'idle' | 'loading' | 'ready' | 'error';

/** The occasions the Shop tab offers, in the prototype's order. */
export const SHOP_OCCASIONS: readonly OccasionId[] = [
  'university',
  'work',
  'dateNight',
  'casual',
];

/** Lowest and highest price the range control can reach, in whole units. */
export const PRICE_FLOOR = 0;
export const PRICE_CEILING = 600;

/** The jump between steps. Matches the prototype's slider. */
export const PRICE_STEP = 20;

/**
 * The preset ranges, as chips.
 *
 * The last one reaches the ceiling, which the screen reads as "any price"
 * rather than as a cap — see {@link isUncapped}.
 */
export const PRICE_PRESETS: readonly { min: number; max: number }[] = [
  { min: 0, max: 100 },
  { min: 100, max: 200 },
  { min: 200, max: 400 },
  { min: 0, max: PRICE_CEILING },
];

/** The filters as the user set them, before they become a query. */
export type ShopFilters = {
  occasion: OccasionId;
  /** null means every kind of store. */
  storeKind: StoreKind | null;
  minPrice: number;
  maxPrice: number;
};

export const DEFAULT_FILTERS: ShopFilters = {
  occasion: 'university',
  storeKind: null,
  minPrice: PRICE_FLOOR,
  maxPrice: 400,
};

/**
 * Whether a top price means "no upper limit".
 *
 * At the ceiling the control has run out of room, so treating it as a cap
 * would hide anything dearer with no way to ask for it.
 */
export function isUncapped(maxPrice: number): boolean {
  return maxPrice >= PRICE_CEILING;
}

/** The filters as a database query. */
function toQuery(filters: ShopFilters): ShopQuery {
  // The two handles are independent, so the user can drag "from" past "to".
  // Reading them as a range rather than as two numbers means that is simply
  // the same range typed backwards, not an empty result.
  const low = Math.min(filters.minPrice, filters.maxPrice);
  const high = Math.max(filters.minPrice, filters.maxPrice);

  return {
    occasion: filters.occasion,
    storeKind: filters.storeKind ?? undefined,
    minPrice: low,
    maxPrice: isUncapped(high) ? undefined : high,
  };
}

type ShopState = {
  items: ShopItem[];
  filters: ShopFilters;
  status: LoadStatus;
  error: string | null;

  load: () => Promise<void>;
  setFilters: (patch: Partial<ShopFilters>) => Promise<void>;
  resetFilters: () => Promise<void>;
  /** Clears the price cap, for the "show any price" way out of an empty list. */
  widenPrice: () => Promise<void>;
};

export const useShopStore = create<ShopState>()((set, get) => ({
  items: [],
  filters: DEFAULT_FILTERS,
  status: 'idle',
  error: null,

  load: async () => {
    if (get().status === 'loading') return;
    set({ status: 'loading', error: null });

    try {
      set({ items: await listVisible(toQuery(get().filters)), status: 'ready' });
    } catch (error) {
      set({
        status: 'error',
        error: error instanceof Error ? error.message : 'Could not load the shop.',
      });
    }
  },

  setFilters: async (patch) => {
    const filters = { ...get().filters, ...patch };
    // The list is replaced in the same tick as the filters so the count and
    // the rows can never disagree, even for one frame.
    set({ filters, items: await listVisible(toQuery(filters)), status: 'ready' });
  },

  resetFilters: async () => {
    await get().setFilters(DEFAULT_FILTERS);
  },

  widenPrice: async () => {
    await get().setFilters({ minPrice: PRICE_FLOOR, maxPrice: PRICE_CEILING });
  },
}));

export const useShopItems = () => useShopStore((state) => state.items);
export const useShopFilters = () => useShopStore((state) => state.filters);
export const useShopStatus = () => useShopStore((state) => state.status);

/**
 * How many distinct stores the current list draws from.
 *
 * Part of the count line, because "6 pieces from 5 stores" is the claim that
 * the results are not one shop's window dressed up as a recommendation.
 */
export function useShopStoreCount(): number {
  return useShopStore((state) => new Set(state.items.map((item) => item.store)).size);
}
