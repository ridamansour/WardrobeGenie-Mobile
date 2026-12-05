/**
 * The Shop tab's filters.
 *
 * Everything is a chip except the price, which is a range — the one thing on
 * this screen that is genuinely continuous. The presets sit under the sliders
 * rather than instead of them, because "₪100–200" is how people actually
 * think about a budget, and dragging to an exact figure is the rarer case.
 *
 * The sheet writes straight to the store as the user chooses, so the count on
 * the button updates while the sheet is still open. There is no Apply step to
 * get wrong, and no second copy of the filters to keep in sync.
 */

import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Button, Label, RangeSlider, Sheet, Text } from '@/components/ui';
import { STORE_KINDS, type StoreKind } from '@/db/types';
import {
  isUncapped,
  PRICE_CEILING,
  PRICE_FLOOR,
  PRICE_PRESETS,
  PRICE_STEP,
  SHOP_OCCASIONS,
  useShopFilters,
  useShopStore,
} from '@/store/shop-store';
import { formatPrice } from './formatPrice';
import { useTheme } from '@/theme';
import { CHIP_HEIGHT, hitSlopFor, MIN_TOUCH_TARGET, radius, spacing } from '@/theme/tokens';

export type ShopFiltersSheetProps = {
  visible: boolean;
  onClose: () => void;
  /** How many pieces the current filters match, for the closing button. */
  resultCount: number;
  currency: string;
};

export function ShopFiltersSheet({
  visible,
  onClose,
  resultCount,
  currency,
}: ShopFiltersSheetProps) {
  const { t, i18n } = useTranslation();

  const filters = useShopFilters();
  const setFilters = useShopStore((state) => state.setFilters);
  const resetFilters = useShopStore((state) => state.resetFilters);

  const money = (amount: number) => formatPrice(amount, currency, i18n.language);

  const low = Math.min(filters.minPrice, filters.maxPrice);
  const high = Math.max(filters.minPrice, filters.maxPrice);

  // "Any price" and "₪100 and up" are different claims: the first says the
  // filter is off, the second that only a floor was set.
  const rangeLabel = isUncapped(high)
    ? low > PRICE_FLOOR
      ? t('shop.priceAndUp', { price: money(low) })
      : t('shop.anyPrice')
    : `${money(low)}–${money(high)}`;

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={t('shop.filters')}
      headerAction={
        <Pressable
          accessibilityRole="button"
          onPress={() => void resetFilters()}
          hitSlop={hitSlopFor(MIN_TOUCH_TARGET)}
          style={styles.reset}
        >
          <Text variant="small" tone="accent">
            {t('shop.reset')}
          </Text>
        </Pressable>
      }
      footer={
        <Button
          label={t('shop.showCount', { count: resultCount })}
          fullWidth
          onPress={onClose}
        />
      }
    >
      <Label>{t('shop.occasion')}</Label>
      <View style={styles.chips}>
        {SHOP_OCCASIONS.map((occasion) => (
          <FilterChip
            key={occasion}
            label={t(`occasions.${occasion}`)}
            selected={filters.occasion === occasion}
            onPress={() => void setFilters({ occasion })}
          />
        ))}
      </View>

      <Label>{t('shop.where')}</Label>
      <View style={styles.chips}>
        <FilterChip
          label={t('common.all')}
          selected={filters.storeKind === null}
          onPress={() => void setFilters({ storeKind: null })}
        />
        {STORE_KINDS.map((kind: StoreKind) => (
          <FilterChip
            key={kind}
            label={t(`shop.storeKind.${kind}`)}
            selected={filters.storeKind === kind}
            onPress={() => void setFilters({ storeKind: kind })}
          />
        ))}
      </View>

      <View style={styles.priceHead}>
        <Label style={styles.priceLabel}>{t('shop.priceRange')}</Label>
        <Text variant="small" style={styles.priceValue}>
          {rangeLabel}
        </Text>
      </View>

      <RangeSlider
        label={t('shop.from')}
        accessibilityLabel={t('shop.lowestPrice')}
        value={filters.minPrice}
        min={PRICE_FLOOR}
        max={PRICE_CEILING}
        step={PRICE_STEP}
        valueText={money(filters.minPrice)}
        onChange={(minPrice) => void setFilters({ minPrice })}
      />
      <RangeSlider
        label={t('shop.to')}
        accessibilityLabel={t('shop.highestPrice')}
        value={filters.maxPrice}
        min={PRICE_FLOOR}
        max={PRICE_CEILING}
        step={PRICE_STEP}
        valueText={isUncapped(filters.maxPrice) ? t('shop.anyPrice') : money(filters.maxPrice)}
        onChange={(maxPrice) => void setFilters({ maxPrice })}
      />

      <View accessibilityRole="radiogroup" style={styles.chips}>
        {PRICE_PRESETS.map((preset) => {
          const on = low === preset.min && high === preset.max;
          const label = isUncapped(preset.max)
            ? t('shop.anyPrice')
            : `${money(preset.min)}–${money(preset.max)}`;

          return (
            <FilterChip
              key={label}
              label={label}
              selected={on}
              onPress={() =>
                void setFilters({ minPrice: preset.min, maxPrice: preset.max })
              }
            />
          );
        })}
      </View>
    </Sheet>
  );
}

/**
 * A chip inside the sheet.
 *
 * Not the shared `Chip`: these are radio buttons, one choice per group, and
 * saying so is what lets a screen reader announce "2 of 4" rather than
 * leaving the user to work out that picking one unpicks the rest.
 */
function FilterChip({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();

  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected, checked: selected }}
      onPress={onPress}
      hitSlop={hitSlopFor(CHIP_HEIGHT)}
      style={[
        styles.chip,
        {
          backgroundColor: selected ? colors.accentSoft : colors.surface,
          borderColor: selected ? colors.accent : colors.line,
          borderRadius: radius.pill,
        },
      ]}
    >
      <Text
        variant="small"
        tone="inherit"
        numberOfLines={1}
        style={{ color: selected ? colors.onAccentSoft : colors.ink }}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  reset: { minHeight: MIN_TOUCH_TARGET, justifyContent: 'center', paddingHorizontal: spacing.xs },

  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs2 },
  chip: {
    height: CHIP_HEIGHT,
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },

  priceHead: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.sm },
  priceLabel: { flex: 1 },
  priceValue: { fontWeight: '700' },
});
