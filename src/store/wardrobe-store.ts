/**
 * The wardrobe, loaded once and shared by every tab.
 *
 * Clothes lists it, Genie builds outfits from it, Profile counts it and the
 * Dashboard derives statistics from it. Holding it in one store means moving
 * between tabs re-reads nothing: SQLite is touched when something actually
 * changes, not when a screen mounts.
 *
 * Writes go to SQLite first and update memory from what the database returned,
 * so the two can never drift. Nothing here is optimistic — a local SQLite write
 * is fast enough that a pending state would only flicker.
 */

import { create } from 'zustand';

import {
  createGarment,
  deleteGarments,
  deleteGarment,
  getWardrobeStats,
  listGarments,
  markWorn,
  restoreGarment,
  setFavourite,
  updateGarment,
  type GarmentSnapshot,
  type WardrobeStats,
} from '@/db/repositories/garments';
import type { Garment, GarmentDraft, GarmentPatch, GarmentQuery } from '@/db/types';

export type LoadStatus = 'idle' | 'loading' | 'ready' | 'error';

/**
 * How the Clothes tab lays the wardrobe out.
 *
 * Shelves group by category and scroll sideways, which is how you browse when
 * you are not looking for anything in particular. Grid and list are for when
 * you are: the moment a filter or a search narrows things, shelves stop making
 * sense and the tab falls back to the grid.
 */
export type WardrobeView = 'shelf' | 'grid' | 'list';

/** Clothes opens on everything, newest first. */
const DEFAULT_QUERY: GarmentQuery = { sort: 'recent' };

type WardrobeState = {
  /** Garments matching the current query. */
  garments: Garment[];
  /**
   * The whole wardrobe, unfiltered and in insertion order.
   *
   * The chip counts and the category shelves both describe the wardrobe as a
   * whole, so they cannot be derived from `garments` — narrowing a filter must
   * not change the number printed on the filter's own chip.
   */
  all: Garment[];
  /** Always the whole wardrobe, ignoring filters — counters must not change
   *  when the user narrows a filter. */
  stats: WardrobeStats | null;
  status: LoadStatus;
  error: string | null;
  query: GarmentQuery;
  /** Shared so leaving the tab and coming back keeps the layout you chose. */
  view: WardrobeView;

  load: () => Promise<void>;
  refreshStats: () => Promise<void>;
  setQuery: (patch: Partial<GarmentQuery>) => Promise<void>;
  resetQuery: () => Promise<void>;
  setView: (view: WardrobeView) => void;

  addGarment: (draft: GarmentDraft) => Promise<Garment>;
  editGarment: (id: string, patch: GarmentPatch) => Promise<Garment>;
  /** Deletes and returns a snapshot the caller keeps for Undo. */
  removeGarment: (id: string) => Promise<GarmentSnapshot | null>;
  undoRemove: (snapshot: GarmentSnapshot) => Promise<void>;
  wear: (id: string) => Promise<void>;
  toggleFavourite: (id: string) => Promise<void>;
  /** Applies one edit to several pieces; returns them as they were, for undo. */
  editMany: (ids: string[], patch: GarmentPatch) => Promise<Garment[]>;
  /** Puts edited pieces back exactly as they were. */
  restoreMany: (previous: Garment[]) => Promise<void>;
  /** Deletes several pieces; returns snapshots for undo. */
  removeMany: (ids: string[]) => Promise<GarmentSnapshot[]>;
  undoRemoveMany: (snapshots: GarmentSnapshot[]) => Promise<void>;
};

export const useWardrobeStore = create<WardrobeState>()((set, get) => {
  /** Re-reads the list and the statistics after any write. */
  async function sync(): Promise<void> {
    const [garments, all, stats] = await Promise.all([
      listGarments(get().query),
      listGarments(DEFAULT_QUERY),
      getWardrobeStats(),
    ]);
    set({ garments, all, stats, status: 'ready', error: null });
  }

  function fail(error: unknown): never {
    const message = error instanceof Error ? error.message : String(error);
    set({ status: 'error', error: message });
    throw error;
  }

  return {
    garments: [],
    all: [],
    stats: null,
    status: 'idle',
    error: null,
    query: DEFAULT_QUERY,
    view: 'shelf',

    load: async () => {
      if (get().status === 'loading') return;
      set({ status: 'loading', error: null });
      try {
        await sync();
      } catch (error) {
        fail(error);
      }
    },

    refreshStats: async () => {
      set({ stats: await getWardrobeStats() });
    },

    setQuery: async (patch) => {
      const query = { ...get().query, ...patch };
      set({ query });
      set({ garments: await listGarments(query) });
    },

    resetQuery: async () => {
      set({ query: DEFAULT_QUERY });
      set({ garments: await listGarments(DEFAULT_QUERY) });
    },

    setView: (view) => set({ view }),

    addGarment: async (draft) => {
      const garment = await createGarment(draft);
      await sync();
      return garment;
    },

    editGarment: async (id, patch) => {
      const garment = await updateGarment(id, patch);
      await sync();
      return garment;
    },

    removeGarment: async (id) => {
      const snapshot = await deleteGarment(id);
      await sync();
      return snapshot;
    },

    undoRemove: async (snapshot) => {
      await restoreGarment(snapshot);
      await sync();
    },

    wear: async (id) => {
      await markWorn(id);
      await sync();
    },

    toggleFavourite: async (id) => {
      const garment = get().garments.find((item) => item.id === id);
      if (!garment) return;
      await setFavourite(id, !garment.isFavourite);
      await sync();
    },

    editMany: async (ids, patch) => {
      const previous = get().all.filter((garment) => ids.includes(garment.id));
      for (const id of ids) await updateGarment(id, patch);
      await sync();
      return previous;
    },

    restoreMany: async (previous) => {
      for (const garment of previous) {
        const { id, createdAt: _createdAt, updatedAt: _updatedAt, ...fields } = garment;
        await updateGarment(id, fields);
      }
      await sync();
    },

    removeMany: async (ids) => {
      const snapshots = await deleteGarments(ids);
      await sync();
      return snapshots;
    },

    undoRemoveMany: async (snapshots) => {
      for (const snapshot of snapshots) await restoreGarment(snapshot);
      await sync();
    },
  };
});

/* -------------------------------------------------------------------------
 * Selectors
 *
 * Each is its own subscription. A screen that only shows the count does not
 * re-render when a garment's notes change.
 * ---------------------------------------------------------------------- */

export const useGarments = () => useWardrobeStore((state) => state.garments);
export const useWholeWardrobe = () => useWardrobeStore((state) => state.all);
export const useWardrobeStats = () => useWardrobeStore((state) => state.stats);
export const useWardrobeStatus = () => useWardrobeStore((state) => state.status);
export const useGarmentQuery = () => useWardrobeStore((state) => state.query);
export const useWardrobeView = () => useWardrobeStore((state) => state.view);

export const useGarmentById = (id: string | undefined) =>
  useWardrobeStore((state) => (id ? state.garments.find((garment) => garment.id === id) : undefined));
