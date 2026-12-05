/**
 * An outfit's own menu.
 *
 * Two states in one sheet: the list of actions, and the board picker that
 * "Move to another board" switches it into. A second sheet stacked on the
 * first would mean two dismiss gestures to get back to the list.
 *
 * "Remove from Saved" is the only destructive row, so it is last, it is drawn
 * in the danger colour, and its label says where the outfit goes instead of
 * just that it leaves — it stays in History, which is what makes the action
 * safe to take.
 */

import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Chip, Label, Sheet, Text } from '@/components/ui';
import type { Board, Outfit } from '@/db/types';
import { useTheme } from '@/theme';
import { radius, spacing } from '@/theme/tokens';

export type OutfitMenuSheetProps = {
  outfit: Outfit | null;
  boards: Board[];
  /** True while the sheet is showing the board picker. */
  moving: boolean;
  onStartMove: () => void;
  onMoveTo: (boardId: string | null) => void;
  onWearToday: () => void;
  onRemove: () => void;
  onClose: () => void;
};

export function OutfitMenuSheet({
  outfit,
  boards,
  moving,
  onStartMove,
  onMoveTo,
  onWearToday,
  onRemove,
  onClose,
}: OutfitMenuSheetProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();

  const meta = outfit
    ? [
        outfit.boardName ?? t('outfits.noBoard'),
        outfit.wornCount === 0
          ? t('outfits.neverWorn')
          : t('outfits.wornTimes', { count: outfit.wornCount }),
      ].join(' · ')
    : '';

  return (
    <Sheet visible={outfit !== null} onClose={onClose} title={outfit?.name ?? ''}>
      <Text variant="caption" tone="muted">
        {meta}
      </Text>

      {moving ? (
        <>
          <Label>{t('outfits.moveTo')}</Label>
          <View style={styles.chips}>
            {boards.map((board) => (
              <Chip
                key={board.id}
                label={board.name}
                selected={outfit?.boardId === board.id}
                onPress={() => onMoveTo(board.id)}
              />
            ))}
            {/* Taking an outfit out of every board is a real choice, not the
                absence of one, so it gets a chip of its own. */}
            <Chip
              label={t('outfits.noBoard')}
              selected={outfit?.boardId === null}
              onPress={() => onMoveTo(null)}
            />
          </View>
        </>
      ) : (
        <View style={styles.rows}>
          <MenuRow label={t('outfits.wearToday')} onPress={onWearToday} />
          <MenuRow label={t('outfits.moveToAnotherBoard')} onPress={onStartMove} />
          <MenuRow
            label={t('outfits.removeFromSaved')}
            detail={t('outfits.staysInHistory')}
            tone={colors.danger}
            last
            onPress={onRemove}
          />
        </View>
      )}
    </Sheet>
  );
}

/** One action in the sheet. 52dp tall, divided by a hairline. */
function MenuRow({
  label,
  detail,
  tone,
  last = false,
  onPress,
}: {
  label: string;
  detail?: string;
  tone?: string;
  last?: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();

  return (
    <Pressable
      accessibilityRole="menuitem"
      accessibilityLabel={detail ? `${label}. ${detail}` : label}
      onPress={onPress}
      style={[
        styles.row,
        !last && { borderBottomWidth: 1, borderBottomColor: colors.lineSoft },
      ]}
    >
      <Text variant="body" tone="inherit" style={{ color: tone ?? colors.ink }}>
        {label}
      </Text>
      {detail ? (
        <Text variant="caption" tone="muted">
          {` · ${detail}`}
        </Text>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  rows: { marginTop: spacing.xs },
  row: {
    flexDirection: 'row',
    alignItems: 'baseline',
    minHeight: 52,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.xs,
    borderRadius: radius.xs,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs2 },
});
