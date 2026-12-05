/**
 * "You have N pieces you haven't worn in a month — want outfits that use
 * them?"
 *
 * Shown only on the unfiltered shelf view, because it is an observation about
 * the whole wardrobe; once the user has narrowed things down it would be
 * describing a set they are not looking at.
 */

import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Text } from '@/components/ui';
import { useTheme } from '@/theme';
import { MIN_TOUCH_TARGET, radius, spacing } from '@/theme/tokens';

export type StaleNudgeProps = {
  count: number;
  onShow: () => void;
};

export function StaleNudge({ count, onShow }: StaleNudgeProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();

  if (count === 0) return null;

  return (
    <View
      style={[styles.root, { backgroundColor: colors.sponsored, borderRadius: radius.lg }]}
      accessibilityRole="summary"
    >
      <View
        style={[styles.badge, { backgroundColor: colors.surface, borderRadius: radius.xs }]}
      >
        <Text variant="bodyStrong" tone="onSponsored">
          {count}
        </Text>
      </View>

      <Text variant="caption" tone="onSponsored" style={styles.copy}>
        {t('clothes.staleNudge')}
      </Text>

      <Pressable
        accessibilityRole="button"
        onPress={onShow}
        style={[
          styles.action,
          {
            backgroundColor: colors.surface,
            borderColor: colors.onSponsored,
            borderRadius: radius.xs,
          },
        ]}
      >
        <Text variant="small" tone="onSponsored">
          {t('clothes.show')}
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
  },
  badge: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  copy: { flex: 1, fontSize: 14, lineHeight: 19 },
  action: {
    height: MIN_TOUCH_TARGET,
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
});
