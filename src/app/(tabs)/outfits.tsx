/**
 * Outfits — the looks the user has saved, and what Genie has suggested.
 *
 * Two segments, because the two are different kinds of thing: Saved is a
 * library the user curates, History is a log they can correct. Keeping them
 * apart is what lets "not for me" be undoable without cluttering the library
 * with outfits nobody kept.
 *
 * Within Saved the order is deliberate: the days coming up first, because a
 * saved outfit is only worth anything applied to one; then the boards; then
 * the list. Searching collapses all of that to results, since boards and
 * events are navigation and a search has already said where to go.
 *
 * Everything is read from SQLite through the outfits store, so the counts on
 * the boards, the list and the Genie tab's plans cannot drift apart.
 */

import { useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import {
  Button,
  Chip,
  Icon,
  Label,
  Screen,
  SegmentedControl,
  Text,
  TextField,
  type ThumbPiece,
} from '@/components/ui';
import { BoardMenuSheet } from '@/features/outfits/BoardMenuSheet';
import { BoardTile } from '@/features/outfits/BoardTile';
import { ComingUpEvents } from '@/features/outfits/ComingUpEvents';
import { HistoryList } from '@/features/outfits/HistoryList';
import { NewBoardSheet } from '@/features/outfits/NewBoardSheet';
import { OutfitCard } from '@/features/outfits/OutfitCard';
import { OutfitMenuSheet } from '@/features/outfits/OutfitMenuSheet';
import { PickOutfitSheet } from '@/features/outfits/PickOutfitSheet';
import type { Board, Outfit, OutfitSort, OutfitState, Plan } from '@/db/types';
import { OUTFIT_SORTS, OUTFIT_STATES } from '@/db/types';
import { today } from '@/lib/dates';
import { useHomeStore, usePlans } from '@/store/home-store';
import type { OutfitsSegment } from '@/store/outfits-store';
import {
  useBoards,
  useOutfitHistory,
  useOutfits,
  useOutfitsQuery,
  useOutfitsSegment,
  useOutfitsStatus,
  useOutfitsStore,
} from '@/store/outfits-store';
import { useToastStore } from '@/store/toast-store';
import { useTheme } from '@/theme';
import { MIN_TOUCH_TARGET, radius, spacing } from '@/theme/tokens';

export default function OutfitsScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();

  const outfits = useOutfits();
  const boards = useBoards();
  const history = useOutfitHistory();
  const query = useOutfitsQuery();
  const segment = useOutfitsSegment();
  const status = useOutfitsStatus();

  const load = useOutfitsStore((state) => state.load);
  const setSegment = useOutfitsStore((state) => state.setSegment);
  const setBoard = useOutfitsStore((state) => state.setBoard);
  const setSort = useOutfitsStore((state) => state.setSort);
  const setSearch = useOutfitsStore((state) => state.setSearch);
  const historyFilter = useOutfitsStore((state) => state.historyFilter);
  const setHistoryFilter = useOutfitsStore((state) => state.setHistoryFilter);
  const addBoard = useOutfitsStore((state) => state.addBoard);
  const renameBoard = useOutfitsStore((state) => state.renameCurrentBoard);
  const removeBoard = useOutfitsStore((state) => state.removeBoard);
  const restoreBoard = useOutfitsStore((state) => state.restoreBoard);
  const wearOutfit = useOutfitsStore((state) => state.wearOutfit);
  const putOnBoard = useOutfitsStore((state) => state.putOnBoard);
  const unsaveOutfit = useOutfitsStore((state) => state.unsaveOutfit);
  const planOutfit = useOutfitsStore((state) => state.planOutfit);
  const setHistoryState = useOutfitsStore((state) => state.setHistoryState);

  const plans = usePlans();
  const loadHome = useHomeStore((state) => state.load);
  const showToast = useToastStore((state) => state.show);

  const [searchOpen, setSearchOpen] = useState(false);
  const [searchText, setSearchText] = useState('');
  const [boardSheetOpen, setBoardSheetOpen] = useState(false);
  const [boardMenuOpen, setBoardMenuOpen] = useState(false);
  const [renaming, setRenaming] = useState<Board | null>(null);
  const [menuOutfit, setMenuOutfit] = useState<Outfit | null>(null);
  const [moving, setMoving] = useState(false);
  const [pickFor, setPickFor] = useState<Plan | null>(null);
  const [pickingAll, setPickingAll] = useState(false);

  useEffect(() => {
    if (status === 'idle') void load();
  }, [status, load]);

  const searching = (query.search ?? '').length > 0;
  const openBoard = boards.find((board) => board.id === query.boardId) ?? null;

  /**
   * The outfit each plan was settled with.
   *
   * Built from the list already loaded rather than queried per plan: three
   * plans would be three more round trips for rows that are mostly here.
   */
  const outfitByPlanId = useMemo(() => {
    const byId = new Map(outfits.map((outfit) => [outfit.id, outfit]));
    const result: Record<string, Outfit | undefined> = {};
    for (const plan of plans) {
      if (plan.outfitId) result[plan.id] = byId.get(plan.outfitId);
    }
    return result;
  }, [outfits, plans]);

  /**
   * One piece from each of a board's first few outfits.
   *
   * A board's preview should say what kind of thing is in it, so it takes the
   * first piece of four different outfits rather than four pieces of one.
   */
  const previewFor = (boardId: string | null): ThumbPiece[] =>
    outfits
      .filter((outfit) => outfit.boardId === boardId || boardId === null)
      .map((outfit) => outfit.pieces[0])
      .filter((piece) => piece !== undefined)
      .slice(0, 4);

  const listTitle = searching
    ? t('outfits.resultsFor', { query: query.search })
    : openBoard
      ? openBoard.name
      : t('outfits.allSaved');

  const notConnected = () =>
    showToast({ message: t('common.comingSoon'), detail: t('common.serviceNotConnected') });

  return (
    <Screen withTabBar scroll contentStyle={styles.content}>
      <View style={styles.header}>
        <Text variant="display" accessibilityRole="header" style={styles.flex}>
          {t('outfits.title')}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('outfits.searchOutfits')}
          accessibilityState={{ expanded: searchOpen }}
          onPress={() => {
            const next = !searchOpen;
            setSearchOpen(next);
            // Closing the field clears the search: leaving a hidden filter in
            // place is the fastest way to make a list look broken.
            if (!next) {
              setSearchText('');
              void setSearch('');
            }
          }}
          style={styles.iconButton}
        >
          <Icon name={searchOpen ? 'close' : 'search'} size={22} color={colors.ink} />
        </Pressable>
      </View>

      {searchOpen ? (
        <TextField
          label={t('outfits.searchOutfits')}
          value={searchText}
          onChangeText={(text) => {
            setSearchText(text);
            void setSearch(text);
          }}
          placeholder={t('outfits.searchPlaceholder')}
          autoFocus
          returnKeyType="search"
        />
      ) : null}

      <SegmentedControl<OutfitsSegment>
        value={segment}
        options={[
          { value: 'saved', label: t('outfits.savedCount', { count: outfits.length }) },
          { value: 'history', label: t('outfits.history') },
        ]}
        onChange={setSegment}
      />

      {segment === 'saved' ? (
        <>
          {!searching ? (
            <>
              <ComingUpEvents
                plans={plans}
                outfitByPlanId={outfitByPlanId}
                onPick={(plan) => {
                  setPickFor(plan);
                  setPickingAll(false);
                }}
                onOpenGroup={notConnected}
                onDelete={notConnected}
                onAddEvent={notConnected}
              />

              <View style={styles.section}>
                <Label>{t('outfits.boards')}</Label>
                <View style={styles.boardGrid}>
                  <View style={styles.boardCell}>
                    <BoardTile
                      name={t('outfits.allSaved')}
                      countLabel={t('outfits.outfitCount', { count: outfits.length })}
                      preview={previewFor(null)}
                      selected={query.boardId === undefined}
                      onPress={() => void setBoard(undefined)}
                    />
                  </View>

                  {boards.map((board) => (
                    <View key={board.id} style={styles.boardCell}>
                      <BoardTile
                        name={board.name}
                        countLabel={t('outfits.outfitCount', { count: board.outfitCount })}
                        preview={previewFor(board.id)}
                        selected={query.boardId === board.id}
                        onPress={() => void setBoard(board.id)}
                      />
                    </View>
                  ))}

                  <View style={styles.boardCell}>
                    <Button
                      label={t('outfits.newBoard')}
                      variant="secondary"
                      onPress={() => setBoardSheetOpen(true)}
                      style={styles.newBoard}
                    />
                  </View>
                </View>
              </View>
            </>
          ) : null}

          <View style={styles.section}>
            <View style={styles.listHead}>
              <Text variant="heading" accessibilityRole="header" style={styles.flex}>
                {listTitle}
              </Text>
              <Text variant="caption" tone="muted">
                {t('outfits.outfitCount', { count: outfits.length })}
              </Text>
              {openBoard && !searching ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t('outfits.boardOptions', { name: openBoard.name })}
                  onPress={() => setBoardMenuOpen(true)}
                  style={styles.iconButton}
                >
                  <Icon name="more" size={22} color={colors.ink} />
                </Pressable>
              ) : null}
            </View>

            {!searching ? (
              <View accessibilityRole="radiogroup" style={styles.sorts}>
                {OUTFIT_SORTS.map((sort: OutfitSort) => (
                  <Chip
                    key={sort}
                    label={t(`outfits.sort${sort.charAt(0).toUpperCase()}${sort.slice(1)}`)}
                    selected={(query.sort ?? 'recent') === sort}
                    onPress={() => void setSort(sort)}
                  />
                ))}
              </View>
            ) : null}

            {outfits.map((outfit) => (
              <OutfitCard
                key={outfit.id}
                outfit={outfit}
                // The board is only worth repeating when the list spans more
                // than one; inside a board it would be on every row.
                showBoard={query.boardId === undefined || searching}
                wornToday={outfit.lastWornAt === today()}
                onPress={() => router.push(`/outfit/${outfit.id}`)}
                onOpenMenu={() => {
                  setMenuOutfit(outfit);
                  setMoving(false);
                }}
              />
            ))}

            {status === 'ready' && outfits.length === 0 ? (
              <View style={styles.empty}>
                <Text variant="caption" tone="muted" style={styles.emptyText}>
                  {searching
                    ? t('outfits.noResults', { query: query.search })
                    : query.sort === 'neverWorn'
                      ? t('outfits.allWorn')
                      : t('outfits.boardEmpty')}
                </Text>
                <Button
                  label={t('outfits.showAllSaved')}
                  variant="secondary"
                  compact
                  onPress={() => {
                    setSearchText('');
                    setSearchOpen(false);
                    void setSearch('');
                    void setBoard(undefined);
                    void setSort('recent');
                  }}
                />
              </View>
            ) : null}
          </View>
        </>
      ) : (
        <>
          <Text variant="caption" tone="muted" style={styles.historyNote}>
            {t('outfits.historyNote')}
          </Text>

          <View accessibilityRole="radiogroup" style={styles.sorts}>
            <Chip
              label={t('common.all')}
              selected={historyFilter === null}
              onPress={() => void setHistoryFilter(null)}
            />
            {OUTFIT_STATES.filter((state) => state !== 'shown').map((state: OutfitState) => (
              <Chip
                key={state}
                label={t(`outfits.state${state.charAt(0).toUpperCase()}${state.slice(1)}`)}
                selected={historyFilter === state}
                onPress={() => void setHistoryFilter(state)}
              />
            ))}
          </View>

          <HistoryList
            entries={history}
            onSetState={(entry, state) => {
              void setHistoryState(entry.id, state);
              showToast({
                message:
                  state === 'shown'
                    ? t('outfits.undoneToast', { name: entry.name })
                    : t('outfits.savedToast', { name: entry.name }),
              });
            }}
          />
        </>
      )}

      <NewBoardSheet
        // Keyed on being open, so each opening gets a fresh, empty field.
        key={boardSheetOpen ? 'board-sheet-open' : 'board-sheet-closed'}
        visible={boardSheetOpen}
        boards={boards}
        onClose={() => setBoardSheetOpen(false)}
        onCreate={async (name) => {
          const board = await addBoard(name);
          if (board) showToast({ message: t('outfits.boardCreated', { name: board.name }) });
          return board !== null;
        }}
      />

      <BoardMenuSheet
        board={boardMenuOpen ? openBoard : null}
        onClose={() => setBoardMenuOpen(false)}
        onRename={() => {
          setBoardMenuOpen(false);
          setRenaming(openBoard);
        }}
        onDelete={() => {
          if (!openBoard) return;
          const name = openBoard.name;
          setBoardMenuOpen(false);
          void removeBoard(openBoard.id).then((snapshot) => {
            if (!snapshot) return;
            showToast({
              message: t('outfits.boardDeleted', { name }),
              detail:
                snapshot.outfitIds.length > 0
                  ? t('outfits.boardDeletedKept', { count: snapshot.outfitIds.length })
                  : undefined,
              actionLabel: t('common.undo'),
              onAction: () => restoreBoard(snapshot),
            });
          });
        }}
      />

      <NewBoardSheet
        key={renaming ? `rename-${renaming.id}` : 'rename-closed'}
        visible={renaming !== null}
        board={renaming}
        boards={boards}
        onClose={() => setRenaming(null)}
        onCreate={async (name) => {
          if (!renaming) return false;
          const ok = await renameBoard(renaming.id, name);
          if (ok) showToast({ message: t('outfits.boardRenamed', { name: name.trim() }) });
          return ok;
        }}
      />

      <OutfitMenuSheet
        outfit={menuOutfit}
        boards={boards}
        moving={moving}
        onStartMove={() => setMoving(true)}
        onMoveTo={(boardId) => {
          if (!menuOutfit) return;
          const name = menuOutfit.name;
          void putOnBoard(menuOutfit.id, boardId);
          setMenuOutfit(null);
          setMoving(false);
          showToast({
            message: boardId
              ? t('outfits.movedToast', {
                  name,
                  board: boards.find((board) => board.id === boardId)?.name ?? '',
                })
              : t('outfits.movedOffBoardToast', { name }),
          });
        }}
        onWearToday={() => {
          if (!menuOutfit) return;
          const name = menuOutfit.name;
          void wearOutfit(menuOutfit.id);
          setMenuOutfit(null);
          showToast({ message: t('outfits.wornToast', { name }) });
        }}
        onRemove={() => {
          if (!menuOutfit) return;
          const name = menuOutfit.name;
          void unsaveOutfit(menuOutfit.id);
          setMenuOutfit(null);
          showToast({
            message: t('outfits.removedToast', { name }),
            detail: t('outfits.staysInHistory'),
          });
        }}
        onClose={() => {
          setMenuOutfit(null);
          setMoving(false);
        }}
      />

      <PickOutfitSheet
        plan={pickFor}
        outfits={outfits}
        showingAll={pickingAll}
        onShowAll={() => setPickingAll(true)}
        onChoose={(outfit) => {
          if (!pickFor) return;
          const title = pickFor.title;
          void planOutfit(pickFor.id, outfit.id).then(() => void loadHome());
          setPickFor(null);
          showToast({
            message: t('outfits.plannedToast', { name: outfit.name, title }),
          });
        }}
        onClose={() => setPickFor(null)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.lg },
  flex: { flex: 1 },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingTop: spacing.xl,
  },
  iconButton: {
    width: MIN_TOUCH_TARGET,
    height: MIN_TOUCH_TARGET,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.sm,
  },

  section: { gap: spacing.sm },

  boardGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  // Two to a row, accounting for the gap between them.
  boardCell: { width: '48.5%' },
  newBoard: { minHeight: 64 },

  listHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  sorts: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs2 },

  empty: { gap: spacing.md, alignItems: 'center', paddingVertical: spacing.lg },
  emptyText: { textAlign: 'center' },

  historyNote: { lineHeight: 18 },
});
