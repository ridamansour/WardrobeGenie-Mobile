/**
 * Sharing one of the user's boards with style-twin friends.
 *
 * Friends are ticked, not typed: a board is only ever shared with people the
 * user is already connected to. The access choice is the prototype's — look
 * only, or also add ideas — and the subtitle states the limit that matters:
 * they see these outfits, never the rest of the wardrobe.
 *
 * The prototype's "anyone with the link" needs a web page for the link to
 * open, which this project does not have, so it is not offered.
 */

import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Button, Icon, Label, SegmentedControl, Sheet, Text } from '@/components/ui';
import type { Board, StyleTwin } from '@/db/types';
import { TwinAvatar } from '@/features/twins/TwinAvatar';
import { useTheme } from '@/theme';
import { radius, spacing } from '@/theme/tokens';

export type ShareBoardSheetProps = {
  board: Board | null;
  friends: StyleTwin[];
  onClose: () => void;
  onSave: (twinIds: string[], access: Board['shareAccess']) => Promise<void>;
};

export function ShareBoardSheet({ board, friends, onClose, onSave }: ShareBoardSheetProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [chosen, setChosen] = useState<string[]>(board?.sharedWith ?? []);
  const [access, setAccess] = useState<Board['shareAccess']>(board?.shareAccess ?? 'view');
  const [busy, setBusy] = useState(false);

  const wasShared = (board?.sharedWith.length ?? 0) > 0;

  const save = async (ids: string[]) => {
    setBusy(true);
    await onSave(ids, access);
    setBusy(false);
    onClose();
  };

  return (
    <Sheet
      visible={board !== null}
      onClose={onClose}
      title={t('outfits.shareTitle', { name: board?.name ?? '' })}
      footer={
        <View style={styles.footer}>
          <Button
            fullWidth
            busy={busy}
            label={
              chosen.length === 0
                ? t('outfits.shareChoose')
                : t('outfits.shareWith', { count: chosen.length })
            }
            missingReason={chosen.length === 0 ? t('outfits.shareChoose') : undefined}
            onPress={() => {
              if (chosen.length > 0 && !busy) void save(chosen);
            }}
          />
          {wasShared ? (
            <Button
              fullWidth
              variant="text"
              label={t('outfits.stopSharing')}
              onPress={() => void save([])}
            />
          ) : null}
        </View>
      }
    >
      <Text variant="caption" tone="muted">
        {t('outfits.shareSubtitle', { count: board?.outfitCount ?? 0 })}
      </Text>

      <Label>{t('outfits.shareWithLabel')}</Label>
      {friends.length === 0 ? (
        <Text variant="caption" tone="muted">
          {t('outfits.shareNoFriends')}
        </Text>
      ) : (
        <View style={[styles.list, { backgroundColor: colors.surface }]}>
          {friends.map((friend, index) => {
            const on = chosen.includes(friend.id);
            return (
              <Pressable
                key={friend.id}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: on }}
                onPress={() =>
                  setChosen((ids) =>
                    on ? ids.filter((id) => id !== friend.id) : [...ids, friend.id],
                  )
                }
                style={[
                  styles.row,
                  index > 0 && { borderTopColor: colors.lineSoft, borderTopWidth: StyleSheet.hairlineWidth },
                ]}
              >
                <View
                  style={[
                    styles.box,
                    {
                      borderColor: on ? colors.accent : colors.line,
                      backgroundColor: on ? colors.accent : 'transparent',
                    },
                  ]}
                >
                  {on ? <Icon name="check" size={14} color={colors.onAccent} /> : null}
                </View>
                <TwinAvatar name={friend.name} size={36} />
                <View style={styles.flex}>
                  <Text variant="bodyStrong">{friend.name}</Text>
                  <Text variant="caption" tone="muted">
                    {t('twins.likeYou', { percent: friend.matchPercent })}
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </View>
      )}

      <Label>{t('outfits.theyCan')}</Label>
      <SegmentedControl<Board['shareAccess']>
        value={access}
        onChange={setAccess}
        options={[
          { value: 'view', label: t('outfits.accessView') },
          { value: 'add', label: t('outfits.accessAdd') },
        ]}
      />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  footer: { gap: spacing.xs },
  flex: { flex: 1, minWidth: 0 },
  list: { borderRadius: radius.md, overflow: 'hidden' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 56,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs2,
  },
  box: {
    width: 22,
    height: 22,
    borderRadius: radius.xs,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
