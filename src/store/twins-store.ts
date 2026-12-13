/**
 * Every style twin the app knows about, for the Style twins page.
 *
 * The home store keeps only friends, because that is all the Genie card and
 * the Profile tab show. This one keeps everybody — requests, suggestions and
 * people the user has asked — so the page can group them. When the user
 * answers someone here, the home store is told to re-read its friends, so a
 * request accepted on this page is on the Genie card when the user gets back.
 */

import { create } from 'zustand';

import { listAllStyleTwins, setTwinRelation } from '@/db/repositories/plans';
import type { StyleTwin, TwinRelation } from '@/db/types';
import { useHomeStore } from './home-store';

export type LoadStatus = 'idle' | 'loading' | 'ready' | 'error';

type TwinsState = {
  twins: StyleTwin[];
  status: LoadStatus;
  error: string | null;

  load: () => Promise<void>;
  /** Moves a twin to a new relation and returns the one it had, for undo. */
  setRelation: (id: string, relation: TwinRelation) => Promise<TwinRelation | null>;
};

export const useTwinsStore = create<TwinsState>()((set, get) => ({
  twins: [],
  status: 'idle',
  error: null,

  load: async () => {
    if (get().status === 'loading') return;
    set({ status: 'loading', error: null });
    try {
      set({ twins: await listAllStyleTwins(), status: 'ready' });
    } catch (error) {
      set({
        status: 'error',
        error: error instanceof Error ? error.message : 'Could not load your style twins.',
      });
    }
  },

  setRelation: async (id, relation) => {
    const previous = get().twins.find((twin) => twin.id === id)?.relation ?? null;
    await setTwinRelation(id, relation);
    set({ twins: await listAllStyleTwins() });
    await useHomeStore.getState().reloadTwins();
    return previous;
  },
}));

export const useAllTwins = () => useTwinsStore((state) => state.twins);
export const useTwinsStatus = () => useTwinsStore((state) => state.status);
export const useTwinById = (id: string | undefined) =>
  useTwinsStore((state) => state.twins.find((twin) => twin.id === id) ?? null);
