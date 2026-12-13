/**
 * Filtering the wardrobe by category, colour and season.
 *
 * The button counts as the user taps — "Show 12 items" — by applying the
 * choices to the whole wardrobe in memory, so the number is exact and the
 * user never applies a filter that turns out to show nothing. "Clear all"
 * sits beside the title, where it is seen before it is needed.
 */

import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Button, Chip, GarmentGlyph, Label, Sheet } from '@/components/ui';
import { CATEGORIES, SEASONS, tKey, type CategoryId, type SeasonId } from '@/constants/taxonomy';
import type { Garment } from '@/db/types';
import { CATEGORY_ART } from '@/features/clothes/clothesArt';
import { colourFamilyOf, FILTER_COLOURS } from '@/lib/colour-family';
import { useTheme } from '@/theme';
import { spacing } from '@/theme/tokens';

export type ClothesFilters = {
  categories: CategoryId[];
  colours: string[];
  seasons: SeasonId[];
};

export type FilterSheetProps = {
  visible: boolean;
  wardrobe: Garment[];
  initial: ClothesFilters;
  onClose: () => void;
  onApply: (filters: ClothesFilters) => void;
};

function matches(garment: Garment, filters: ClothesFilters): boolean {
  if (filters.categories.length && !filters.categories.includes(garment.category)) return false;
  if (filters.colours.length && !filters.colours.includes(colourFamilyOf(garment.primaryColor) ?? ''))
    return false;
  if (filters.seasons.length && !garment.seasons.some((season) => filters.seasons.includes(season)))
    return false;
  return true;
}

const toggle = <T,>(list: T[], value: T): T[] =>
  list.includes(value) ? list.filter((item) => item !== value) : [...list, value];

export function FilterSheet({ visible, wardrobe, initial, onClose, onApply }: FilterSheetProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [filters, setFilters] = useState<ClothesFilters>(initial);

  const count = wardrobe.filter((garment) => matches(garment, filters)).length;
  const any = filters.categories.length + filters.colours.length + filters.seasons.length > 0;

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={t('clothes.filterTitle')}
      headerAction={
        any ? (
          <Button
            variant="text"
            compact
            label={t('common.clearAll')}
            onPress={() => setFilters({ categories: [], colours: [], seasons: [] })}
          />
        ) : undefined
      }
      footer={
        <Button
          fullWidth
          label={t('clothes.showItems', { count })}
          onPress={() => {
            onApply(filters);
            onClose();
          }}
        />
      }
    >
      <Label>{t('addItem.category')}</Label>
      <View style={styles.chips}>
        {CATEGORIES.map((category) => {
          const art = CATEGORY_ART[category];
          return (
            <Chip
              key={category}
              label={t(tKey.category(category))}
              selected={filters.categories.includes(category)}
              count={wardrobe.filter((garment) => garment.category === category).length}
              adornment={<GarmentGlyph shape={art.shape} color={art.fill} size={18} />}
              onPress={() =>
                setFilters((current) => ({
                  ...current,
                  categories: toggle(current.categories, category),
                }))
              }
            />
          );
        })}
      </View>

      <Label>{t('clothes.colour')}</Label>
      <View style={styles.dots}>
        {FILTER_COLOURS.map((colour) => {
          const on = filters.colours.includes(colour.id);
          return (
            <Pressable
              key={colour.id}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: on }}
              accessibilityLabel={t(`colours.${colour.id}`)}
              hitSlop={4}
              onPress={() =>
                setFilters((current) => ({ ...current, colours: toggle(current.colours, colour.id) }))
              }
              style={[
                styles.dot,
                {
                  backgroundColor: colour.hex,
                  borderColor: on ? colors.accent : colors.line,
                  borderWidth: on ? 3 : 1,
                },
              ]}
            />
          );
        })}
      </View>

      <Label>{t('addItem.seasons')}</Label>
      <View style={styles.chips}>
        {SEASONS.map((season) => (
          <Chip
            key={season}
            label={t(tKey.season(season))}
            selected={filters.seasons.includes(season)}
            onPress={() =>
              setFilters((current) => ({ ...current, seasons: toggle(current.seasons, season) }))
            }
          />
        ))}
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  dots: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  dot: { width: 40, height: 40, borderRadius: 20 },
});
