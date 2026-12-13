/**
 * The Outfits tab: saved outfits, the boards they sit in, and the log of
 * everything Genie has suggested.
 *
 * The two halves of the tab load separately. History is several times the size
 * of the saved list and most sessions never open it, so it is fetched the
 * first time that segment is shown rather than at launch.
 *
 * Every write goes to SQLite and then re-reads, rather than patching the list
 * in memory. Moving an outfit changes a board's count, wearing one changes its
 * position under two of the three sorts, and removing one changes the history
 * row that points at it — patching each of those by hand is how a list starts
 * disagreeing with the database.
 */

import { create } from 'zustand';

import {
  createBoard,
  createOutfit,
  deleteBoard,
  listBoards,
  listOutfitHistory,
  listOutfitIdsOnBoard,
  listOutfits,
  markOutfitWorn,
  moveOutfit,
  removeOutfit,
  renameBoard,
  saveTwinBoard,
  setOutfitHistoryState,
  shareBoard,
  unsaveTwinBoard,
} from '@/db/repositories/outfits';
import { setPlanOutfitId } from '@/db/repositories/plans';
import type {
  Board,
  Outfit,
  OutfitHistoryEntry,
  OutfitQuery,
  OutfitSort,
  OutfitState,
  TwinBoard,
} from '@/db/types';
import { useHomeStore } from './home-store';

export type LoadStatus = 'idle' | 'loading' | 'ready' | 'error';

/** Which half of the tab is showing. */
export type OutfitsSegment = 'saved' | 'history';

/** The History tab's filter. null means every outcome. */
export type HistoryFilter = OutfitState | null;

/** What deleting a board removed, so undo can put it back. */
export type BoardSnapshot = { name: string; outfitIds: string[] };

const DEFAULT_QUERY: OutfitQuery = { sort: 'recent' };

type OutfitsState = {
  outfits: Outfit[];
  boards: Board[];
  history: OutfitHistoryEntry[];

  query: OutfitQuery;
  segment: OutfitsSegment;
  historyFilter: HistoryFilter;

  status: LoadStatus;
  historyStatus: LoadStatus;
  error: string | null;

  load: () => Promise<void>;
  loadHistory: () => Promise<void>;

  setSegment: (segment: OutfitsSegment) => void;
  setBoard: (boardId: string | undefined) => Promise<void>;
  setSort: (sort: OutfitSort) => Promise<void>;
  setSearch: (search: string) => Promise<void>;
  setHistoryFilter: (filter: HistoryFilter) => Promise<void>;

  addBoard: (name: string) => Promise<Board | null>;
  renameCurrentBoard: (id: string, name: string) => Promise<boolean>;
  /** Deletes a board, keeping its outfits, and returns what undo needs. */
  removeBoard: (id: string) => Promise<BoardSnapshot | null>;
  /** Recreates a deleted board and puts its outfits back on it. */
  restoreBoard: (snapshot: BoardSnapshot) => Promise<void>;
  /** Shares a board with twins, or stops sharing it with an empty list. */
  setBoardSharing: (id: string, twinIds: string[], access: Board['shareAccess']) => Promise<void>;
  /** Keeps a twin's shared board among the user's boards, or lets it go. */
  keepTwinBoard: (twinId: string, twinName: string, board: TwinBoard) => Promise<boolean>;
  dropTwinBoard: (twinId: string, twinBoardId: string) => Promise<void>;
  /** Saves a new outfit built from the user's own pieces. */
  saveNewOutfit: (name: string, garmentIds: string[]) => Promise<Outfit>;

  /** `logHistory: false` when the caller keeps its own history row. */
  wearOutfit: (id: string, logHistory?: boolean) => Promise<void>;
  putOnBoard: (id: string, boardId: string | null) => Promise<void>;
  unsaveOutfit: (id: string) => Promise<void>;
  /** Settles a plan with an outfit, and refreshes the Genie tab's copy of it. */
  planOutfit: (planId: string, outfitId: string | null) => Promise<void>;
  setHistoryState: (id: string, state: OutfitState) => Promise<void>;
};

/** Which search is the newest; see `setSearch`. Kept outside React. */
let searchTicket = 0;

export const useOutfitsStore = create<OutfitsState>()((set, get) => ({
  outfits: [],
  boards: [],
  history: [],

  query: DEFAULT_QUERY,
  segment: 'saved',
  historyFilter: null,

  status: 'idle',
  historyStatus: 'idle',
  error: null,

  load: async () => {
    if (get().status === 'loading') return;
    set({ status: 'loading', error: null });

    try {
      const [outfits, boards] = await Promise.all([
        listOutfits(get().query),
        listBoards(),
      ]);
      set({ outfits, boards, status: 'ready' });
    } catch (error) {
      set({
        status: 'error',
        error: error instanceof Error ? error.message : 'Could not load your outfits.',
      });
    }
  },

  loadHistory: async () => {
    if (get().historyStatus === 'loading') return;
    set({ historyStatus: 'loading' });

    try {
      set({
        history: await listOutfitHistory(get().historyFilter ?? undefined),
        historyStatus: 'ready',
      });
    } catch (error) {
      set({
        historyStatus: 'error',
        error: error instanceof Error ? error.message : 'Could not load your history.',
      });
    }
  },

  setSegment: (segment) => {
    set({ segment });
    // Fetched on first sight rather than at launch: most sessions never open
    // History, and it is the larger of the two lists.
    if (segment === 'history' && get().historyStatus === 'idle') void get().loadHistory();
  },

  setBoard: async (boardId) => {
    const query = { ...get().query, boardId };
    set({ query, outfits: await listOutfits(query) });
  },

  setSort: async (sort) => {
    const query = { ...get().query, sort };
    set({ query, outfits: await listOutfits(query) });
  },

  setSearch: async (search) => {
    const trimmed = search.trim();
    // A search spans every board — restricting it to the open one would hide
    // the match the user is looking for and say nothing about why.
    const query: OutfitQuery = trimmed
      ? { search: trimmed, sort: get().query.sort }
      : { ...get().query, search: undefined };

    // One query per keystroke, and they do not finish in order: a one-letter
    // search matches more and can land after the full word. Only the newest
    // may write, or the list shows results for "C" under a field reading
    // "Coat".
    const ticket = ++searchTicket;
    const outfits = await listOutfits(query);
    if (ticket !== searchTicket) return;
    set({ query, outfits });
  },

  setHistoryFilter: async (historyFilter) => {
    set({ historyFilter });
    set({
      history: await listOutfitHistory(historyFilter ?? undefined),
      historyStatus: 'ready',
    });
  },

  addBoard: async (name) => {
    const board = await createBoard(name);
    // Null means the name was taken; the sheet says so, and nothing moved.
    if (board) set({ boards: await listBoards() });
    return board;
  },

  renameCurrentBoard: async (id, name) => {
    const ok = await renameBoard(id, name);
    if (ok) {
      set({ boards: await listBoards(), outfits: await listOutfits(get().query) });
    }
    return ok;
  },

  removeBoard: async (id) => {
    const board = get().boards.find((candidate) => candidate.id === id);
    if (!board) return null;
    const snapshot: BoardSnapshot = { name: board.name, outfitIds: await listOutfitIdsOnBoard(id) };

    await deleteBoard(id);

    // The open board has just ceased to exist, so the list falls back to all
    // saved outfits rather than filtering by a board that is gone.
    const query =
      get().query.boardId === id ? { ...get().query, boardId: undefined } : get().query;

    set({ query, boards: await listBoards(), outfits: await listOutfits(query) });
    return snapshot;
  },

  restoreBoard: async (snapshot) => {
    // A new id, since the old row is gone; the name is what the user knew it
    // by. Should the name have been taken in the meantime, the outfits stay
    // where they are rather than landing on someone else's board.
    const board = await createBoard(snapshot.name);
    if (!board) return;
    for (const outfitId of snapshot.outfitIds) await moveOutfit(outfitId, board.id);
    set({ boards: await listBoards(), outfits: await listOutfits(get().query) });
  },

  setBoardSharing: async (id, twinIds, access) => {
    await shareBoard(id, twinIds, access);
    set({ boards: await listBoards() });
  },

  keepTwinBoard: async (twinId, twinName, board) => {
    const saved = await saveTwinBoard(twinId, twinName, board);
    set({ boards: await listBoards() });
    return saved !== null;
  },

  dropTwinBoard: async (twinId, twinBoardId) => {
    await unsaveTwinBoard(twinId, twinBoardId);
    set({ boards: await listBoards() });
  },

  saveNewOutfit: async (name, garmentIds) => {
    const outfit = await createOutfit({ name, garmentIds });
    set({ outfits: await listOutfits(get().query), boards: await listBoards() });
    return outfit;
  },

  wearOutfit: async (id, logHistory = true) => {
    await markOutfitWorn(id, undefined, logHistory);
    set({ outfits: await listOutfits(get().query) });
    // Wearing something writes a history row, so a History list already read
    // is now out of date.
    if (get().historyStatus !== 'idle') await get().loadHistory();
  },

  putOnBoard: async (id, boardId) => {
    await moveOutfit(id, boardId);
    set({ outfits: await listOutfits(get().query), boards: await listBoards() });
  },

  unsaveOutfit: async (id) => {
    await removeOutfit(id);
    set({ outfits: await listOutfits(get().query), boards: await listBoards() });
    // The outfit is gone but its history rows remain, now without thumbnails.
    if (get().historyStatus !== 'idle') await get().loadHistory();
  },

  planOutfit: async (planId, outfitId) => {
    await setPlanOutfitId(planId, outfitId);
    // The Genie tab holds the plans. Reloading it here keeps both tabs showing
    // the same answer without either one owning the other's data.
    await useHomeStore.getState().load();
  },

  setHistoryState: async (id, state) => {
    await setOutfitHistoryState(id, state);
    await get().loadHistory();
  },
}));

export const useOutfits = () => useOutfitsStore((state) => state.outfits);
export const useBoards = () => useOutfitsStore((state) => state.boards);
export const useOutfitHistory = () => useOutfitsStore((state) => state.history);
export const useOutfitsQuery = () => useOutfitsStore((state) => state.query);
export const useOutfitsSegment = () => useOutfitsStore((state) => state.segment);
export const useOutfitsStatus = () => useOutfitsStore((state) => state.status);
