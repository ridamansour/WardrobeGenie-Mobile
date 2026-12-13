/**
 * Saving a piece from its own page, with the two things worth saying about it.
 *
 * The Shop tab's heart saves in one tap with sensible defaults. From the item
 * page the user has already slowed down to look, so this asks why they want it
 * and how much — the two fields the wishlist page sorts and groups by. Both
 * start on an answer, so "Save" is still a single tap for someone who does not
 * care.
 *
 * The prototype also offers saving to an outfit board or a plan. Boards hold
 * outfits made of clothes the user owns, and a piece they have not bought is
 * not one of those, so the wishlist is the only destination here.
 */

import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Button, Chip, Label, SegmentedControl, Sheet, Text } from '@/components/ui';
import {
  WISHLIST_PRIORITIES,
  WISHLIST_REASONS,
  type WishlistPriority,
  type WishlistReason,
} from '@/services/firebase/wishlist';
import { spacing } from '@/theme/tokens';

const capitalise = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);

export type SaveToWishlistSheetProps = {
  visible: boolean;
  itemName: string;
  initialReason: WishlistReason;
  onClose: () => void;
  onSave: (choice: { reason: WishlistReason; priority: WishlistPriority }) => Promise<void>;
};

export function SaveToWishlistSheet({
  visible,
  itemName,
  initialReason,
  onClose,
  onSave,
}: SaveToWishlistSheetProps) {
  const { t } = useTranslation();
  const [reason, setReason] = useState<WishlistReason>(initialReason);
  const [priority, setPriority] = useState<WishlistPriority>('medium');
  const [busy, setBusy] = useState(false);

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={t('shopItem.saveTitle')}
      footer={
        <Button
          fullWidth
          busy={busy}
          label={t('shopItem.saveToWishlist')}
          onPress={async () => {
            if (busy) return;
            setBusy(true);
            await onSave({ reason, priority });
            setBusy(false);
            onClose();
          }}
        />
      }
    >
      <Text variant="caption" tone="muted">
        {itemName}
      </Text>

      <Label>{t('shopItem.whyWantIt')}</Label>
      <View accessibilityRole="radiogroup" style={styles.chips}>
        {WISHLIST_REASONS.map((value) => (
          <Chip
            key={value}
            label={t(`shop.reason${capitalise(value)}`)}
            selected={reason === value}
            onPress={() => setReason(value)}
          />
        ))}
      </View>

      <Label>{t('shopItem.howMuch')}</Label>
      <SegmentedControl
        value={priority}
        onChange={setPriority}
        options={WISHLIST_PRIORITIES.map((value) => ({
          value,
          label: t(`shop.priority${capitalise(value)}`),
        }))}
      />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs2 },
});
