/**
 * The controls above the wardrobe: search, filters, sort and layout.
 *
 * Split out of the Clothes screen because it is the one part that changes
 * often — a new filter lands here, not in the screen — and because the screen
 * is already responsible for turning a query into rows.
 */

import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Chip, Icon, Text } from '@/components/ui';
import type { WardrobeView } from '@/store/wardrobe-store';
import { useTheme } from '@/theme';
import { hitSlopFor, MIN_TOUCH_TARGET, radius, spacing } from '@/theme/tokens';

export type ToolbarChip = {
  id: string;
  label: string;
  count: number;
  selected: boolean;
  onPress: () => void;
};

export type WardrobeToolbarProps = {
  search: string;
  onSearch: (text: string) => void;
  onOpenFilters: () => void;
  categories: ToolbarChip[];
  quickFilters: ToolbarChip[];
  sortLabel: string;
  onNextSort: () => void;
  onSelectSeveral: () => void;
  view: WardrobeView;
  onChangeView: (view: WardrobeView) => void;
  /** Side inset to bleed the scrolling chip rows out to. */
  inset: number;
};

export function WardrobeToolbar({
  search,
  onSearch,
  onOpenFilters,
  categories,
  quickFilters,
  sortLabel,
  onNextSort,
  onSelectSeveral,
  view,
  onChangeView,
  inset,
}: WardrobeToolbarProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();

  const bleed = { marginHorizontal: -inset };
  const bleedContent = { paddingHorizontal: inset, gap: spacing.sm };

  return (
    <View style={styles.root}>
      <View style={styles.searchRow}>
        <View
          style={[
            styles.searchField,
            { backgroundColor: colors.surface, borderColor: colors.line, borderRadius: radius.sm },
          ]}
        >
          <Icon name="search" size={18} color={colors.inkMuted} />
          <TextInput
            value={search}
            onChangeText={onSearch}
            placeholder={t('clothes.searchPlaceholder')}
            placeholderTextColor={colors.inkMuted}
            accessibilityLabel={t('clothes.searchPlaceholder')}
            returnKeyType="search"
            clearButtonMode="while-editing"
            style={[styles.searchInput, { color: colors.ink }]}
          />
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('clothes.filter')}
          onPress={onOpenFilters}
          style={[
            styles.toolButton,
            { backgroundColor: colors.surface, borderColor: colors.line, borderRadius: radius.sm },
          ]}
        >
          <Icon name="filter" size={18} color={colors.ink} />
          <Text variant="small">{t('clothes.filter')}</Text>
        </Pressable>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={bleed}
        contentContainerStyle={bleedContent}
        accessibilityLabel={t('clothes.title')}
      >
        {categories.map((chip) => (
          <Chip
            key={chip.id}
            label={chip.label}
            count={chip.count}
            selected={chip.selected}
            onPress={chip.onPress}
          />
        ))}
      </ScrollView>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={bleed}
        contentContainerStyle={bleedContent}
      >
        {quickFilters.map((chip) => (
          <Chip
            key={chip.id}
            label={chip.label}
            count={chip.count}
            selected={chip.selected}
            onPress={chip.onPress}
          />
        ))}
      </ScrollView>

      <View style={styles.sortRow}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={sortLabel}
          accessibilityHint={t('clothes.sortHint')}
          onPress={onNextSort}
          style={styles.sortButton}
        >
          <Icon name="sort" size={18} color={colors.ink} />
          <Text variant="bodyStrong" style={styles.sortText} numberOfLines={1}>
            {sortLabel}
          </Text>
        </Pressable>

        <Pressable
          accessibilityRole="link"
          onPress={onSelectSeveral}
          hitSlop={hitSlopFor(MIN_TOUCH_TARGET)}
          style={styles.selectLink}
        >
          <Text variant="bodyStrong" tone="accent">
            {t('common.select')}
          </Text>
        </Pressable>

        <ViewSwitch value={view} onChange={onChangeView} />
      </View>
    </View>
  );
}

/** Shelves · grid · list, as a segmented track. */
function ViewSwitch({
  value,
  onChange,
}: {
  value: WardrobeView;
  onChange: (view: WardrobeView) => void;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();

  const options: { id: WardrobeView; icon: 'shelves' | 'grid' | 'list'; label: string }[] = [
    { id: 'shelf', icon: 'shelves', label: t('clothes.viewShelves') },
    { id: 'grid', icon: 'grid', label: t('clothes.viewGrid') },
    { id: 'list', icon: 'list', label: t('clothes.viewList') },
  ];

  return (
    <View
      accessibilityRole="radiogroup"
      style={[styles.track, { backgroundColor: colors.surfaceSunken, borderRadius: radius.sm }]}
    >
      {options.map((option) => {
        const on = option.id === value;
        return (
          <Pressable
            key={option.id}
            accessibilityRole="radio"
            accessibilityState={{ selected: on }}
            accessibilityLabel={option.label}
            onPress={() => onChange(option.id)}
            style={[
              styles.trackButton,
              { borderRadius: radius.xs },
              on && { backgroundColor: colors.surface },
            ]}
          >
            <Icon name={option.icon} size={18} color={on ? colors.ink : colors.inkMuted} />
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: spacing.md2 },

  searchRow: { flexDirection: 'row', gap: spacing.sm },
  searchField: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    height: MIN_TOUCH_TARGET,
    paddingHorizontal: spacing.md,
    borderWidth: 1,
  },
  searchInput: { flex: 1, minWidth: 0, fontSize: 15, padding: 0 },
  toolButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs2,
    height: MIN_TOUCH_TARGET,
    paddingHorizontal: spacing.md2,
    borderWidth: 1,
  },

  sortRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  sortButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs2,
    height: MIN_TOUCH_TARGET,
  },
  sortText: { flexShrink: 1, fontSize: 14 },
  selectLink: { minHeight: MIN_TOUCH_TARGET, justifyContent: 'center', paddingHorizontal: spacing.xs },

  track: { flexDirection: 'row', gap: spacing.xxs, padding: spacing.xs },
  trackButton: { width: 40, height: 36, alignItems: 'center', justifyContent: 'center' },
});
