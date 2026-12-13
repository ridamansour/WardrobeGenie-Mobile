/**
 * Clothes — the wardrobe.
 *
 * This tab is the app's SQLite surface: everything shown here is read from the
 * local database, and adding, editing or deleting a piece writes to it.
 *
 * Three layouts, because browsing and searching are different jobs. Shelves
 * group by category and scroll sideways — that is how you look at a wardrobe
 * when you do not know what you want. Grid and list are for when you do, so
 * the moment a search or a filter narrows things the tab switches to the grid
 * on its own rather than showing shelves with one item on them.
 *
 * Search, filters, sort and layout all live in the shared store, so coming
 * back from a garment's details puts you exactly where you were.
 */

import { useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Button, EmptyState, Icon, Screen, Text } from '@/components/ui';
import { CATEGORIES, tKey, type CategoryId } from '@/constants/taxonomy';
import { FilterSheet } from '@/features/clothes/FilterSheet';
import { GarmentListRow } from '@/features/clothes/GarmentListRow';
import { GarmentTile } from '@/features/clothes/GarmentTile';
import { StaleNudge } from '@/features/clothes/StaleNudge';
import { WardrobeToolbar, type ToolbarChip } from '@/features/clothes/WardrobeToolbar';
import type { Garment, GarmentSort } from '@/db/types';
import { daysAgo } from '@/lib/dates';
import {
  useGarmentQuery,
  useGarments,
  useWardrobeStats,
  useWardrobeStatus,
  useWardrobeStore,
  useWardrobeView,
  useWholeWardrobe,
} from '@/store/wardrobe-store';
import { useTheme } from '@/theme';
import { radius, spacing } from '@/theme/tokens';

/** Pieces untouched for this long count as "not worn lately". */
const STALE_AFTER_DAYS = 30;

/** Side inset, so the chip rows know how far to bleed. */
const INSET = spacing.xl;

/** Shelf tile width from the prototype. */
const SHELF_TILE = 108;

/** The sort order the button cycles through, in order. */
const SORTS: { id: GarmentSort; labelKey: string }[] = [
  { id: 'recent', labelKey: 'clothes.sortRecent' },
  { id: 'mostWorn', labelKey: 'clothes.sortMostWorn' },
  { id: 'notWornYet', labelKey: 'clothes.sortLeastWorn' },
  { id: 'name', labelKey: 'clothes.sortName' },
];

/** Whether a piece has gone unworn long enough to nudge about. */
function isStale(piece: Garment): boolean {
  if (piece.wornCount === 0 || piece.lastWornAt === null) return true;
  return daysAgo(piece.lastWornAt) >= STALE_AFTER_DAYS;
}

export default function ClothesScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();

  const garments = useGarments();
  const all = useWholeWardrobe();
  const stats = useWardrobeStats();
  const status = useWardrobeStatus();
  const query = useGarmentQuery();
  const view = useWardrobeView();
  const setQuery = useWardrobeStore((state) => state.setQuery);
  const resetQuery = useWardrobeStore((state) => state.resetQuery);
  const setView = useWardrobeStore((state) => state.setView);

  const openGarment = useCallback(
    (id: string) => router.push({ pathname: '/garment/[id]', params: { id } }),
    [router],
  );
  const openAdd = useCallback(() => router.push('/add'), [router]);
  const startSelecting = useCallback(
    (id: string) => router.push({ pathname: '/select', params: { first: id } }),
    [router],
  );
  const [filtersOpen, setFiltersOpen] = useState(false);

  const activeCategory = query.categories?.[0] ?? null;
  const search = query.search ?? '';

  const anyFilter =
    search.trim().length > 0 ||
    activeCategory !== null ||
    query.favouritesOnly === true ||
    query.inLaundryOnly === true ||
    query.notWornInDays !== undefined ||
    (query.categories?.length ?? 0) > 1 ||
    (query.colours?.length ?? 0) > 0 ||
    (query.seasons?.length ?? 0) > 0;

  /**
   * Shelves only make sense across the whole wardrobe. As soon as anything is
   * narrowed the tab shows the grid instead, without changing the user's
   * stored preference — clearing the filter puts the shelves back.
   */
  const effectiveView = view === 'shelf' && anyFilter ? 'grid' : view;

  const categoryChips: ToolbarChip[] = useMemo(() => {
    const everything: ToolbarChip = {
      id: 'all',
      label: t('common.all'),
      count: all.length,
      selected: activeCategory === null,
      onPress: () => void setQuery({ categories: undefined }),
    };

    const perCategory = CATEGORIES.filter(
      (category) => (stats?.byCategory[category] ?? 0) > 0,
    ).map<ToolbarChip>((category) => ({
      id: category,
      label: t(tKey.category(category)),
      count: stats?.byCategory[category] ?? 0,
      selected: activeCategory === category,
      onPress: () =>
        void setQuery({ categories: activeCategory === category ? undefined : [category] }),
    }));

    return [everything, ...perCategory];
  }, [all.length, activeCategory, stats, setQuery, t]);

  const quickChips: ToolbarChip[] = useMemo(() => {
    // Counts describe the current category, so narrowing to Tops and then
    // reading "Favourites 3" means three favourite tops, not three overall.
    const scope = activeCategory
      ? all.filter((piece) => piece.category === activeCategory)
      : all;

    return [
      {
        id: 'favourites',
        label: t('clothes.quickFavourites'),
        count: scope.filter((piece) => piece.isFavourite).length,
        selected: query.favouritesOnly === true,
        onPress: () => void setQuery({ favouritesOnly: query.favouritesOnly ? undefined : true }),
      },
      {
        id: 'laundry',
        label: t('clothes.quickInLaundry'),
        count: scope.filter((piece) => piece.inLaundry).length,
        selected: query.inLaundryOnly === true,
        onPress: () => void setQuery({ inLaundryOnly: query.inLaundryOnly ? undefined : true }),
      },
      {
        id: 'stale',
        label: t('clothes.quickNotWornLately'),
        count: scope.filter(isStale).length,
        selected: query.notWornInDays !== undefined,
        onPress: () =>
          void setQuery({
            notWornInDays: query.notWornInDays === undefined ? STALE_AFTER_DAYS : undefined,
          }),
      },
    ];
  }, [activeCategory, all, query, setQuery, t]);

  const sortIndex = Math.max(
    0,
    SORTS.findIndex((entry) => entry.id === (query.sort ?? 'recent')),
  );
  const sortLabel = t('clothes.sortLabel', { sort: t(SORTS[sortIndex]!.labelKey) });

  /** Garments grouped by category, for the shelf layout. */
  const shelves = useMemo(
    () =>
      CATEGORIES.map((category) => ({
        category,
        items: all.filter((piece) => piece.category === category),
      })).filter((shelf) => shelf.items.length > 0),
    [all],
  );

  const staleCount = useMemo(() => all.filter(isStale).length, [all]);

  const wardrobeIsEmpty = all.length === 0;

  const countLabel = anyFilter
    ? t('clothes.shownOf', { shown: garments.length, total: all.length })
    : t('clothes.countAndCategories', { count: all.length, categories: shelves.length });

  return (
    <Screen withTabBar bleed scroll contentStyle={styles.content}>
      <View style={styles.header}>
        <View style={styles.headerText}>
          <Text variant="display" accessibilityRole="header">
            {t('clothes.title')}
          </Text>
          <Text variant="caption" tone="muted" accessibilityLiveRegion="polite">
            {countLabel}
          </Text>
        </View>

        <Button
          label={t('common.add')}
          onPress={openAdd}
          compact
          icon={<Icon name="plus" size={18} color={colors.onAccent} />}
        />
      </View>

      <WardrobeToolbar
        search={search}
        onSearch={(text) => void setQuery({ search: text.length > 0 ? text : undefined })}
        onOpenFilters={() => setFiltersOpen(true)}
        categories={categoryChips}
        quickFilters={quickChips}
        sortLabel={sortLabel}
        onNextSort={() => void setQuery({ sort: SORTS[(sortIndex + 1) % SORTS.length]!.id })}
        onSelectSeveral={() => router.push('/select')}
        view={effectiveView}
        onChangeView={setView}
        inset={INSET}
      />

      {!anyFilter && effectiveView === 'shelf' ? (
        <StaleNudge
          count={staleCount}
          onShow={() => void setQuery({ notWornInDays: STALE_AFTER_DAYS })}
        />
      ) : null}

      {status === 'loading' && all.length === 0 ? (
        <Text tone="muted" center style={styles.centre}>
          {t('common.loading')}
        </Text>
      ) : wardrobeIsEmpty ? (
        <EmptyState
          title={t('clothes.emptyTitle')}
          body={t('clothes.emptyBody')}
          actionLabel={t('clothes.emptyAction')}
          onAction={openAdd}
        />
      ) : effectiveView === 'shelf' ? (
        <View style={styles.shelves}>
          {shelves.map((shelf) => (
            <Shelf
              key={shelf.category}
              category={shelf.category}
              items={shelf.items}
              onOpen={openGarment}
              onSeeAll={() => void setQuery({ categories: [shelf.category] })}
            />
          ))}
        </View>
      ) : garments.length === 0 ? (
        <EmptyState
          title={
            search.trim().length > 0
              ? t('clothes.noMatchesFor', { query: search.trim() })
              : t('clothes.noMatches')
          }
          body={t('clothes.emptyBody')}
          actionLabel={t('clothes.clearSearchAndFilters')}
          onAction={() => void resetQuery()}
        />
      ) : effectiveView === 'grid' ? (
        <View style={styles.grid}>
          {garments.map((garment) => (
            <View key={garment.id} style={styles.gridCell}>
              <GarmentTile
                garment={garment}
                onPress={openGarment}
                onLongPress={startSelecting}
                pictureHeight={92}
              />
            </View>
          ))}
        </View>
      ) : (
        <View
          style={[styles.list, { backgroundColor: colors.surface, borderRadius: radius.md }]}
        >
          {garments.map((garment, index) => (
            <GarmentListRow
              key={garment.id}
              garment={garment}
              onPress={openGarment}
              first={index === 0}
            />
          ))}
        </View>
      )}

      <FilterSheet
        key={filtersOpen ? 'filters-open' : 'filters-closed'}
        visible={filtersOpen}
        wardrobe={all}
        initial={{
          categories: query.categories ?? [],
          colours: query.colours ?? [],
          seasons: query.seasons ?? [],
        }}
        onClose={() => setFiltersOpen(false)}
        onApply={(filters) =>
          void setQuery({
            categories: filters.categories.length ? filters.categories : undefined,
            colours: filters.colours.length ? filters.colours : undefined,
            seasons: filters.seasons.length ? filters.seasons : undefined,
          })
        }
      />
    </Screen>
  );
}

/** One category's shelf: a heading and a sideways row of tiles. */
function Shelf({
  category,
  items,
  onOpen,
  onSeeAll,
}: {
  category: CategoryId;
  items: Garment[];
  onOpen: (id: string) => void;
  onSeeAll: () => void;
}) {
  const { t } = useTranslation();

  const wornThisMonth = items.filter(
    (piece) => piece.lastWornAt !== null && daysAgo(piece.lastWornAt) < 30,
  ).length;

  return (
    <View accessibilityLabel={t(tKey.category(category))} style={styles.shelf}>
      <View style={styles.shelfHeader}>
        <Text variant="heading" accessibilityRole="header" style={styles.shelfTitle}>
          {t(tKey.category(category))}
        </Text>
        <Text variant="caption" tone="muted" style={styles.shelfMeta} numberOfLines={1}>
          {`${items.length} · ${t('clothes.wornThisMonth', { count: wornThisMonth })}`}
        </Text>
        <Button label={t('clothes.seeAll')} variant="text" onPress={onSeeAll} />
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.shelfBleed}
        contentContainerStyle={styles.shelfRow}
      >
        {items.map((garment) => (
          <GarmentTile
            key={garment.id}
            garment={garment}
            onPress={onOpen}
            width={SHELF_TILE}
          />
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.md2, paddingHorizontal: INSET },

  header: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.md,
    paddingTop: spacing.xl,
  },
  headerText: { flex: 1, gap: spacing.xxs },

  centre: { paddingVertical: spacing.xxxl },

  shelves: { gap: spacing.lg + spacing.xxs },
  shelf: { gap: spacing.sm },
  shelfHeader: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.sm },
  shelfTitle: { fontSize: 17, lineHeight: 22 },
  shelfMeta: { flex: 1 },
  shelfBleed: { marginHorizontal: -INSET },
  shelfRow: { gap: spacing.sm, paddingHorizontal: INSET, paddingBottom: spacing.xxs },

  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  // Three columns with two 8dp gaps between them.
  gridCell: { width: '31.5%' },

  list: { overflow: 'hidden' },
});
