/**
 * The current set of recommended looks, and what the user did with each.
 *
 * Results and the look detail page both read from here, so opening a look and
 * coming back shows the same looks in the same states instead of searching
 * again. A search only runs when the request changes or the user asks for
 * different outfits.
 *
 * Every look shown is written to History as "shown", the moment it is shown —
 * the History tab's "Shown" filter exists for exactly that. Saving, wearing
 * and "not for me" then move that same row along, and Undo moves it back, so
 * one decision is always one row.
 */

import { create } from 'zustand';

import { createOutfitHistory, updateOutfitHistory } from '@/db/repositories/outfits';
import { today } from '@/lib/dates';
import { recommend, type RecommendRequest, type RecommendResult } from '@/services/recommend';
import { useOutfitsStore } from './outfits-store';

export type LookState =
  | { kind: 'open' }
  | { kind: 'saved'; outfitId: string }
  | { kind: 'worn'; outfitId: string }
  | { kind: 'skipped' };

type RecommendState = {
  /** Identifies the request the current result answers. */
  requestKey: string | null;
  /** How the request reads to a person: "Work", "Coffee with friends". */
  requestLabel: string;
  result: RecommendResult | null;
  /** History row per look, in the same order as `result.looks`. */
  historyIds: string[];
  states: Record<number, LookState>;
  /** Names per look, decided once so Results and detail agree. */
  names: string[];
  error: string | null;

  /** Runs the search unless this request has already been answered. */
  run: (
    key: string,
    label: string,
    request: RecommendRequest,
    nameFor: (leadName: string) => string,
    force?: boolean,
  ) => Promise<void>;
  save: (index: number) => Promise<void>;
  wear: (index: number) => Promise<void>;
  skip: (index: number) => Promise<void>;
  undo: (index: number) => Promise<void>;
};

let generation = 0;
let inFlightKey: string | null = null;

export const useRecommendStore = create<RecommendState>()((set, get) => ({
  requestKey: null,
  requestLabel: '',
  result: null,
  historyIds: [],
  states: {},
  names: [],
  error: null,

  run: async (key, label, request, nameFor, force = false) => {
    // The same request already answered — or already being answered — is not
    // searched again unless asked. Without the in-flight check, an effect run
    // twice (React's development mode does this) logs every look twice.
    if (!force && get().requestKey === key && (get().result !== null || inFlightKey === key)) return;

    inFlightKey = key;
    const mine = (generation += 1);
    set({ requestKey: key, requestLabel: label, result: null, historyIds: [], states: {}, names: [], error: null });

    try {
      const result = await recommend(request);
      if (mine !== generation) return;

      const names = result.ok ? result.looks.map((look) => nameFor(look.pieces[0].name)) : [];
      const historyIds = result.ok
        ? await Promise.all(
            result.looks.map((look, index) =>
              createOutfitHistory({
                name: names[index],
                context: label,
                state: 'shown',
                happenedOn: today(),
                garmentIds: look.pieces.map((piece) => piece.id),
              }),
            ),
          )
        : [];
      if (mine !== generation) return;

      set({ result, names, historyIds });
      inFlightKey = null;
      // History now has rows the tab may have read already.
      void useOutfitsStore.getState().loadHistory();
    } catch (error) {
      if (mine !== generation) return;
      inFlightKey = null;
      set({
        result: { ok: false, reason: 'noModels' },
        error: error instanceof Error ? error.message : String(error),
      });
    }
  },

  save: async (index) => {
    const { result, names, historyIds } = get();
    if (!result?.ok) return;
    const look = result.looks[index];

    const outfit = await useOutfitsStore.getState().saveNewOutfit(
      names[index],
      look.pieces.map((piece) => piece.id),
    );
    await updateOutfitHistory(historyIds[index], { state: 'saved', outfitId: outfit.id });
    set({ states: { ...get().states, [index]: { kind: 'saved', outfitId: outfit.id } } });
    void useOutfitsStore.getState().loadHistory();
  },

  wear: async (index) => {
    const { result, names, historyIds, states } = get();
    if (!result?.ok) return;
    const look = result.looks[index];
    const current = states[index];

    // Wearing a look already saved from here reuses that outfit.
    const outfitId =
      current?.kind === 'saved'
        ? current.outfitId
        : (
            await useOutfitsStore.getState().saveNewOutfit(
              names[index],
              look.pieces.map((piece) => piece.id),
            )
          ).id;

    await useOutfitsStore.getState().wearOutfit(outfitId, false);
    await updateOutfitHistory(historyIds[index], { state: 'worn', outfitId });
    set({ states: { ...get().states, [index]: { kind: 'worn', outfitId } } });
    void useOutfitsStore.getState().loadHistory();
  },

  skip: async (index) => {
    const { result, historyIds } = get();
    if (!result?.ok) return;
    await updateOutfitHistory(historyIds[index], { state: 'notForMe', outfitId: null });
    set({ states: { ...get().states, [index]: { kind: 'skipped' } } });
    void useOutfitsStore.getState().loadHistory();
  },

  undo: async (index) => {
    const { states, historyIds } = get();
    const current = states[index];
    if (current?.kind === 'saved' || current?.kind === 'worn') {
      // The outfit goes; its history row's link is cleared by the foreign
      // key, and the row goes back to "shown".
      await useOutfitsStore.getState().unsaveOutfit(current.outfitId);
    }
    await updateOutfitHistory(historyIds[index], { state: 'shown', outfitId: null });
    set({ states: { ...get().states, [index]: { kind: 'open' } } });
    void useOutfitsStore.getState().loadHistory();
  },
}));

