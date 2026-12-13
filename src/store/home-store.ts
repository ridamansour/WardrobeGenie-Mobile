/**
 * What the Genie tab shows above the ask box: the days coming up, and the
 * people whose wardrobe overlaps the user's.
 *
 * Kept out of the wardrobe store because it changes on a different clock. The
 * wardrobe is rewritten whenever a garment is edited; these two lists are read
 * once at launch and then only when a plan is settled. Sharing a store would
 * make every garment edit re-render the plans row for nothing.
 */

import { create } from 'zustand';

import { piecesFor } from '@/db/repositories/outfits';
import {
  createPlan,
  deletePlan,
  listStyleTwins,
  listUpcomingPlans,
  setPlanOutfit,
  type PlanDraft,
} from '@/db/repositories/plans';
import type { OutfitPiece, Plan, StyleTwin } from '@/db/types';

export type LoadStatus = 'idle' | 'loading' | 'ready' | 'error';

/**
 * The pieces of every plan that has a look settled, keyed by plan id.
 *
 * Read here rather than from the outfits store because that store's list is
 * whatever the Outfits tab is currently filtered to — a plan's look must show
 * its own pieces even when the user has that tab narrowed to one board.
 */
async function piecesByPlan(plans: Plan[]): Promise<Record<string, OutfitPiece[]>> {
  const ids = plans.map((plan) => plan.outfitId).filter((id): id is string => id !== null);
  const grouped = await piecesFor([...new Set(ids)]);

  const byPlan: Record<string, OutfitPiece[]> = {};
  for (const plan of plans) {
    if (plan.outfitId === null) continue;
    byPlan[plan.id] = grouped.get(plan.outfitId) ?? [];
  }
  return byPlan;
}

type HomeState = {
  plans: Plan[];
  twins: StyleTwin[];
  /** The settled look's pieces, by plan id. Plans with no look are absent. */
  plannedPieces: Record<string, OutfitPiece[]>;
  status: LoadStatus;
  error: string | null;

  load: () => Promise<void>;
  /** Fixes a plan to a chosen look, or clears it with null. */
  planOutfit: (id: string, outfitName: string | null) => Promise<void>;
  /** Re-reads the friends list, after the user answers a twin elsewhere. */
  reloadTwins: () => Promise<void>;
  /** Adds an event the user typed in. */
  addPlan: (draft: PlanDraft) => Promise<Plan>;
  /** Removes an event, returning it so the caller can offer undo. */
  removePlan: (id: string) => Promise<Plan | null>;
};

export const useHomeStore = create<HomeState>()((set, get) => ({
  plans: [],
  twins: [],
  plannedPieces: {},
  status: 'idle',
  error: null,

  load: async () => {
    // A second call while the first is in flight would read the same rows
    // twice; the tab mounts more than once during a cold start.
    if (get().status === 'loading') return;
    set({ status: 'loading', error: null });

    try {
      const [plans, twins] = await Promise.all([listUpcomingPlans(), listStyleTwins()]);
      set({ plans, twins, plannedPieces: await piecesByPlan(plans), status: 'ready' });
    } catch (error) {
      set({
        status: 'error',
        error: error instanceof Error ? error.message : 'Could not load your plans.',
      });
    }
  },

  planOutfit: async (id, outfitName) => {
    await setPlanOutfit(id, outfitName);
    // Re-read rather than patch in memory, so the row and the database agree
    // even if the write changed more than this one column.
    const plans = await listUpcomingPlans();
    set({ plans, plannedPieces: await piecesByPlan(plans) });
  },

  reloadTwins: async () => {
    set({ twins: await listStyleTwins() });
  },

  addPlan: async (draft) => {
    const plan = await createPlan(draft);
    const plans = await listUpcomingPlans();
    set({ plans, plannedPieces: await piecesByPlan(plans) });
    return plan;
  },

  removePlan: async (id) => {
    const plan = get().plans.find((candidate) => candidate.id === id) ?? null;
    await deletePlan(id);
    const plans = await listUpcomingPlans();
    set({ plans, plannedPieces: await piecesByPlan(plans) });
    return plan;
  },
}));

export const usePlans = () => useHomeStore((state) => state.plans);
export const usePlannedPieces = () => useHomeStore((state) => state.plannedPieces);
export const useStyleTwins = () => useHomeStore((state) => state.twins);
export const useHomeStatus = () => useHomeStore((state) => state.status);
