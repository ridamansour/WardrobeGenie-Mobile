/**
 * A board saved from a style twin, listed under the user's own boards rather
 * than among them — its outfits are the twin's clothes, not the user's, so it
 * should never read as one of the user's own boards.
 */

import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Icon, Text } from '@/components/ui';
import type { Board } from '@/db/types';
import { BoardThumb } from '@/features/twins/SharedPieces';
import { useTheme } from '@/theme';
import { radius, spacing } from '@/theme/tokens';

export function SavedFromFriendRow({ board, onPress }: { board: Board; onPress: () => void }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const snapshot = board.fromSnapshot;

  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        { backgroundColor: colors.surface },
        pressed && styles.pressed,
      ]}
    >
      <BoardThumb pieces={snapshot?.thumbs ?? []} />
      <View style={styles.text}>
        <Text variant="bodyStrong" numberOfLines={1} style={styles.name}>
          {t('outfits.savedFromFriends', { name: board.name })}
        </Text>
        <Text variant="caption" tone="muted" numberOfLines={1}>
          {t('outfits.outfitCount', { count: snapshot?.outfitCount ?? 0 })}
        </Text>
      </View>
      <Icon name="chevronEnd" size={16} color={colors.inkMuted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm2,
    minHeight: 56,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
  },
  text: { flex: 1, minWidth: 0 },
  name: { fontSize: 14 },
  pressed: { opacity: 0.75 },
});
