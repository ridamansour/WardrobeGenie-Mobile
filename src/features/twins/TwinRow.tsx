/**
 * One person on the Style twins page.
 *
 * The row opens the profile; the action, when there is one, is a separate
 * button beside it, so answering someone can never be mistaken for opening
 * them.
 */

import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Avatar, Text } from '@/components/ui';
import type { StyleTwin } from '@/db/types';
import { useTheme } from '@/theme';
import { MIN_TOUCH_TARGET, spacing } from '@/theme/tokens';

export type TwinRowProps = {
  twin: StyleTwin;
  /** The line under the name. Defaults to the handle and the match. */
  detail?: string;
  onPress: () => void;
  /** Buttons at the end of the row: Accept, Add friend. */
  action?: ReactNode;
  /** Puts the action on its own line under the name, for two buttons that
   *  would otherwise squeeze the name to a few letters. */
  actionBelow?: boolean;
};

export function TwinRow({ twin, detail, onPress, action, actionBelow = false }: TwinRowProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();

  const line =
    detail ??
    [twin.handle, t('twins.likeYou', { percent: twin.matchPercent })].filter(Boolean).join(' · ');

  return (
    <View style={[styles.row, actionBelow && styles.rowStacked]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${twin.name}, ${line}`}
        accessibilityHint={t('twins.openProfileHint')}
        onPress={onPress}
        style={({ pressed }) => [styles.main, pressed && styles.pressed]}
      >
        <Avatar
          name={twin.name}
          size={44}
          background={colors.accentSoft}
          color={colors.onAccentSoft}
        />
        <View style={styles.text}>
          <Text variant="bodyStrong" numberOfLines={1}>
            {twin.name}
          </Text>
          <Text variant="caption" tone="muted" numberOfLines={2}>
            {line}
          </Text>
        </View>
      </Pressable>
      {action ? (
        <View style={[styles.action, actionBelow && styles.actionBelow]}>{action}</View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    minHeight: 64,
  },
  main: {
    flex: 1,
    minWidth: 0,
    minHeight: MIN_TOUCH_TARGET,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  text: { flex: 1, minWidth: 0, gap: spacing.xxs },
  rowStacked: { flexDirection: 'column', alignItems: 'stretch' },
  action: { flexDirection: 'row', gap: spacing.xs, flexShrink: 0 },
  // Lined up with the name, past the avatar and its gap.
  actionBelow: { paddingStart: 44 + spacing.md },
  pressed: { opacity: 0.7 },
});
