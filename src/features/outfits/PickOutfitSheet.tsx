/**
 * Choosing which saved outfit a day gets.
 *
 * Opens on the outfits least recently worn rather than the newest, which is
 * the opposite of the list's default order and deliberate: the question here
 * is "what have I not used", not "what did I just save". "Show all" widens it
 * to everything, so the shortlist never traps the user.
 *
 * It offers no way out through Genie yet — asking for new ideas needs the
 * recommender — so the sheet says what it has and stops there rather than
 * showing a button that cannot work.
 */

import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Label, OutfitThumbs, Sheet, Text } from '@/components/ui';
import type { Outfit, Plan } from '@/db/types';
import { useTheme } from '@/theme';
import { MIN_TOUCH_TARGET, radius, spacing } from '@/theme/tokens';

/** How many to show before "Show all". Five fits without scrolling. */
export const SHORTLIST = 5;

export type PickOutfitSheetProps = {
  plan: Plan | null;
  outfits: Outfit[];
  /** True once the user has asked for the whole list. */
  showingAll: boolean;
  onShowAll: () => void;
  onChoose: (outfit: Outfit) => void;
  onClose: () => void;
};

export function PickOutfitSheet({
  plan,
  outfits,
  showingAll,
  onShowAll,
  onChoose,
  onClose,
}: PickOutfitSheetProps) {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();

  // Least worn first: the shortlist is meant to surface what is going unused.
  const ordered = [...outfits].sort((a, b) => a.wornCount - b.wornCount);
  const shown = showingAll ? ordered : ordered.slice(0, SHORTLIST);

  const when = plan
    ? new Date(`${plan.plannedOn}T00:00:00`).toLocaleDateString(i18n.language, {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
      })
    : '';

  return (
    <Sheet
      visible={plan !== null}
      onClose={onClose}
      title={plan?.title ?? t('outfits.pickOutfit')}
    >
      <Label>{when}</Label>
      <Text variant="caption" tone="muted">
        {t('outfits.pickHint')}
      </Text>

      {shown.length === 0 ? (
        <Text variant="caption" tone="muted">
          {t('outfits.noOutfitsToPick')}
        </Text>
      ) : null}

      {shown.map((outfit) => {
        const chosen = plan?.outfitId === outfit.id;

        return (
          <Pressable
            key={outfit.id}
            accessibilityRole="button"
            accessibilityState={{ selected: chosen }}
            accessibilityLabel={`${outfit.name}. ${
              outfit.wornCount === 0
                ? t('outfits.neverWorn')
                : t('outfits.wornTimes', { count: outfit.wornCount })
            }`}
            onPress={() => onChoose(outfit)}
            style={[
              styles.option,
              {
                backgroundColor: chosen ? colors.accentWash : colors.surface,
                borderColor: chosen ? colors.accent : colors.line,
                borderWidth: chosen ? 2 : 1,
                borderRadius: radius.md,
              },
            ]}
          >
            <OutfitThumbs pieces={outfit.pieces} max={3} width={36} height={36} />

            <View style={styles.optionText}>
              <Text variant="bodyStrong" numberOfLines={1} style={styles.optionName}>
                {outfit.name}
              </Text>
              <Text variant="caption" tone="muted" numberOfLines={1}>
                {outfit.boardName ?? t('outfits.noBoard')}
              </Text>
            </View>

            <View
              style={[
                styles.fit,
                { backgroundColor: colors.accentWash, borderRadius: radius.pill },
              ]}
            >
              <Text variant="caption" style={[styles.fitText, { color: colors.accentDeep }]}>
                {outfit.wornCount === 0
                  ? t('outfits.fresh')
                  : t('outfits.wornShort', { count: outfit.wornCount })}
              </Text>
            </View>
          </Pressable>
        );
      })}

      {!showingAll && ordered.length > SHORTLIST ? (
        <Pressable accessibilityRole="button" onPress={onShowAll} style={styles.showAll}>
          <Text variant="small" tone="accent">
            {t('outfits.showAllCount', { count: ordered.length })}
          </Text>
        </Pressable>
      ) : null}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm2,
    minHeight: 64,
    padding: spacing.sm,
  },
  optionText: { flex: 1, minWidth: 0 },
  optionName: { fontSize: 15 },

  fit: { paddingHorizontal: spacing.sm, paddingVertical: spacing.xxs, flexShrink: 0 },
  fitText: { fontSize: 12, fontWeight: '700' },

  showAll: { minHeight: MIN_TOUCH_TARGET, alignItems: 'center', justifyContent: 'center' },
});
