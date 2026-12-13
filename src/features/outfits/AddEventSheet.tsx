/**
 * Adding an event the user knows is coming: what it is, which day, and what
 * kind of occasion, so Genie can pick for it.
 *
 * The days offered are the coming week, because that is the window Genie
 * plans for and a list of seven is one row of taps rather than a date picker.
 * The button says what is still missing instead of greying out.
 *
 * Events already in a calendar app can be imported instead (`onImportCalendar`,
 * offered only when this build has the calendar module).
 */

import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Button, ChipGroup, Icon, Sheet, TextField } from '@/components/ui';
import { useTheme } from '@/theme';
import type { OccasionId } from '@/constants/taxonomy';
import { dayOffset, fromDayString } from '@/lib/dates';
import { spacing } from '@/theme/tokens';

/** The occasions offered, in the prototype's order. */
const EVENT_OCCASIONS: readonly OccasionId[] = [
  'casual',
  'work',
  'university',
  'dateNight',
  'formal',
  'wedding',
];

export type AddEventSheetProps = {
  visible: boolean;
  onClose: () => void;
  onAdd: (event: { title: string; plannedOn: string; occasion: OccasionId | null }) => Promise<void>;
  /** Opens the calendar import instead; absent when there is no calendar module. */
  onImportCalendar?: () => void;
};

export function AddEventSheet({ visible, onClose, onAdd, onImportCalendar }: AddEventSheetProps) {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const [title, setTitle] = useState('');
  const [day, setDay] = useState<string | null>(null);
  const [occasion, setOccasion] = useState<OccasionId | null>(null);
  const [busy, setBusy] = useState(false);

  const days = Array.from({ length: 7 }, (_, index) => {
    const value = dayOffset(index);
    const label =
      index === 0
        ? t('outfits.today')
        : index === 1
          ? t('outfits.tomorrow')
          : fromDayString(value).toLocaleDateString(i18n.language, {
              weekday: 'short',
              day: 'numeric',
            });
    return { value, label };
  });

  const trimmed = title.trim();
  const missing =
    !trimmed && !day
      ? t('outfits.eventNeedsBoth')
      : !trimmed
        ? t('outfits.eventNeedsName')
        : !day
          ? t('outfits.eventNeedsDay')
          : undefined;

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={t('outfits.addEventTitle')}
      footer={
        <Button
          fullWidth
          busy={busy}
          label={missing ?? t('outfits.addEvent')}
          missingReason={missing}
          onPress={async () => {
            if (missing || busy || !day) return;
            setBusy(true);
            await onAdd({ title: trimmed, plannedOn: day, occasion });
            setBusy(false);
            onClose();
          }}
        />
      }
    >
      {onImportCalendar ? (
        <Button
          variant="secondary"
          fullWidth
          icon={<Icon name="calendar" size={18} color={colors.ink} />}
          label={t('calendarImport.fromCalendar')}
          onPress={() => {
            onClose();
            onImportCalendar();
          }}
        />
      ) : null}
      <TextField
        label={t('outfits.eventWhat')}
        value={title}
        onChangeText={setTitle}
        placeholder={t('outfits.eventPlaceholder')}
        autoCapitalize="sentences"
      />
      <View style={styles.group}>
        <ChipGroup
          label={t('outfits.eventWhen')}
          value={day}
          onChange={setDay}
          options={days}
        />
      </View>
      <View style={styles.group}>
        <ChipGroup
          label={t('outfits.eventKind')}
          value={occasion}
          clearable
          onChange={setOccasion}
          options={EVENT_OCCASIONS.map((value) => ({ value, label: t(`occasions.${value}`) }))}
        />
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  group: { gap: spacing.xs },
});
