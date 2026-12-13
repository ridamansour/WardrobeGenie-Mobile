/**
 * Turning upcoming calendar events into plans.
 *
 * Opened from Add event. Reads the next two weeks from every calendar on the
 * phone, shows them with what Genie guessed each one is (a meeting reads as
 * Work, a wedding as Wedding), ticks the ones it recognised, and imports the
 * ticked ones as plans — which
 * then appear in Coming up on Genie and Outfits, ready for "Find outfits".
 *
 * Events already imported are shown as such and cannot be ticked, so
 * importing again is always safe.
 */

import { useEffect, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Button, Icon, Sheet, Text } from '@/components/ui';
import { importedCalendarEventIds } from '@/db/repositories/plans';
import { fromDayString } from '@/lib/dates';
import { upcomingEvents, type CalendarEvent, type CalendarResult } from '@/services/calendar';
import { useTheme } from '@/theme';
import { radius, spacing } from '@/theme/tokens';

export type ImportCalendarSheetProps = {
  visible: boolean;
  onClose: () => void;
  onImport: (events: CalendarEvent[]) => Promise<void>;
};

export function ImportCalendarSheet({ visible, onClose, onImport }: ImportCalendarSheetProps) {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();

  const [result, setResult] = useState<CalendarResult | null>(null);
  const [already, setAlready] = useState<Set<string>>(new Set());
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!visible) return;
    let current = true;
    void (async () => {
      const next = await upcomingEvents(true);
      const imported = next.ok ? await importedCalendarEventIds(next.events.map((e) => e.id)) : new Set<string>();
      if (!current) return;
      setResult(next);
      setAlready(imported);
      // Ticked to start: the new events Genie recognised as an occasion. A
      // calendar is mostly reminders and holidays, and ticking all of them
      // would bury Coming up; the rest are one tap away.
      setPicked(
        new Set(
          next.ok
            ? next.events.filter((e) => !imported.has(e.id) && e.occasion !== null).map((e) => e.id)
            : [],
        ),
      );
    })();
    return () => {
      current = false;
    };
  }, [visible]);

  const events = result?.ok ? result.events : [];
  const chosen = events.filter((event) => picked.has(event.id));

  const toggle = (id: string) =>
    setPicked((previous) => {
      const next = new Set(previous);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const footer = result?.ok ? (
    <Button
      fullWidth
      busy={busy}
      label={chosen.length > 0 ? t('calendarImport.import', { count: chosen.length }) : t('calendarImport.pickSome')}
      missingReason={chosen.length === 0 ? t('calendarImport.pickSome') : undefined}
      onPress={async () => {
        if (chosen.length === 0 || busy) return;
        setBusy(true);
        try {
          await onImport(chosen);
          onClose();
        } finally {
          setBusy(false);
        }
      }}
    />
  ) : result && !result.ok && result.reason === 'noPermission' ? (
    <Button fullWidth variant="secondary" label={t('calendarImport.openSettings')} onPress={() => void Linking.openSettings()} />
  ) : undefined;

  return (
    <Sheet visible={visible} onClose={onClose} title={t('calendarImport.title')} footer={footer}>
      {result === null ? (
        <View style={styles.center}>
          <ActivityIndicator color={colors.accent} />
          <Text variant="caption" tone="muted">
            {t('calendarImport.reading')}
          </Text>
        </View>
      ) : !result.ok ? (
        <Text variant="body" tone="muted">
          {t(`calendarImport.error.${result.reason}`)}
        </Text>
      ) : events.length === 0 ? (
        <Text variant="body" tone="muted">
          {t('calendarImport.empty')}
        </Text>
      ) : (
        <View style={styles.list}>
          <Text variant="caption" tone="muted">
            {t('calendarImport.intro')}
          </Text>
          {events.map((event) => {
            const done = already.has(event.id);
            const on = picked.has(event.id);
            const when = [
              fromDayString(event.day).toLocaleDateString(i18n.language, { weekday: 'short', day: 'numeric', month: 'short' }),
              event.time,
            ]
              .filter(Boolean)
              .join(' · ');
            const meta = [
              event.occasion ? t(`occasions.${event.occasion}`) : null,
              event.calendarTitle || null,
            ]
              .filter(Boolean)
              .join(' · ');

            return (
              <Pressable
                key={event.id}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: on, disabled: done }}
                disabled={done}
                onPress={() => toggle(event.id)}
                style={[styles.row, { borderColor: colors.lineSoft, borderRadius: radius.md }]}
              >
                <View
                  style={[
                    styles.check,
                    {
                      borderRadius: radius.xs,
                      backgroundColor: on ? colors.accent : 'transparent',
                      borderColor: on ? colors.accent : colors.line,
                      opacity: done ? 0.4 : 1,
                    },
                  ]}
                >
                  {on ? <Icon name="check" size={16} color={colors.onAccent} /> : null}
                </View>
                <View style={styles.flex}>
                  <Text variant="bodyStrong" numberOfLines={1}>
                    {event.title}
                  </Text>
                  <Text variant="caption" tone="muted" numberOfLines={1}>
                    {when}
                  </Text>
                  <Text variant="caption" tone={done ? 'accent' : 'muted'} numberOfLines={1}>
                    {done ? t('calendarImport.already') : meta}
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </View>
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  center: { alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xl },
  list: { gap: spacing.sm },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderWidth: StyleSheet.hairlineWidth,
  },
  check: { width: 26, height: 26, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
});
