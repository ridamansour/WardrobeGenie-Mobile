/**
 * Naming a new board.
 *
 * The suggestions are there because a blank field is the hardest kind of
 * question: picking "Date night" is one tap, and the user can still type
 * anything. Suggestions already in use are filtered out rather than shown
 * disabled — offering something that cannot be chosen is worse than not
 * offering it.
 *
 * The button's own label says why it is unavailable ("Type a name", "Choose
 * another name") instead of greying out silently, so the reason is never
 * something the user has to guess.
 *
 * Given a `board`, the same sheet renames it: the field starts on the current
 * name, the board's own name does not count as taken, and the suggestions are
 * left out — someone renaming already knows roughly what they want.
 */

import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Button, Chip, Sheet, TextField } from '@/components/ui';
import type { Board } from '@/db/types';
import { spacing } from '@/theme/tokens';

/** Starting points, filtered against the boards that already exist. */
const IDEAS = ['boardDateNight', 'boardTravel', 'boardEid', 'boardInterviews'] as const;

export type NewBoardSheetProps = {
  visible: boolean;
  boards: Board[];
  /** The board being renamed. Omitted when creating one. */
  board?: Board | null;
  onClose: () => void;
  /** Creates or renames. Resolves false when the name is already taken. */
  onCreate: (name: string) => Promise<boolean>;
};

export function NewBoardSheet({
  visible,
  boards,
  board = null,
  onClose,
  onCreate,
}: NewBoardSheetProps) {
  const { t } = useTranslation();

  // Each opening starts clean, which the caller arranges by keying this
  // component on whether it is open: a name left over from last time would be
  // mistaken for one the user just typed, and resetting it in an effect would
  // mean an extra render every time the sheet appears.
  const [name, setName] = useState(board?.name ?? '');
  const [busy, setBusy] = useState(false);

  const trimmed = name.trim();
  const taken = boards.some(
    (other) => other.id !== board?.id && other.name.toLowerCase() === trimmed.toLowerCase(),
  );
  const unchanged = board !== null && trimmed === board.name;
  const ok = trimmed.length > 0 && !taken && !unchanged;

  const ideas = board
    ? []
    : IDEAS.map((key) => t(`outfits.${key}`)).filter(
        (idea) => !boards.some((other) => other.name.toLowerCase() === idea.toLowerCase()),
      );

  const label = ok
    ? board
      ? t('outfits.saveBoardName')
      : t('outfits.createBoard')
    : unchanged
      ? t('outfits.typeANewName')
    : trimmed.length === 0
      ? t('outfits.typeAName')
      : t('outfits.chooseAnotherName');

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={board ? t('outfits.renameBoard') : t('outfits.newBoard')}
      footer={
        <Button
          label={label}
          fullWidth
          busy={busy}
          // Not `disabled`: the kit reserves that for "cannot act at all". A
          // name that is missing or taken is something the user can fix, and
          // the field says which.
          missingReason={ok ? undefined : label}
          onPress={async () => {
            if (!ok || busy) return;
            setBusy(true);
            const created = await onCreate(trimmed);
            setBusy(false);
            if (created) onClose();
          }}
        />
      }
    >
      <TextField
        label={t('outfits.boardName')}
        value={name}
        onChangeText={setName}
        placeholder={t('outfits.boardNamePlaceholder')}
        problem={taken ? t('outfits.boardTaken', { name: trimmed }) : undefined}
        autoFocus
      />

      {ideas.length > 0 ? (
        <View style={styles.chips}>
          {ideas.map((idea) => (
            <Chip key={idea} label={idea} onPress={() => setName(idea)} />
          ))}
        </View>
      ) : null}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs2 },
});
