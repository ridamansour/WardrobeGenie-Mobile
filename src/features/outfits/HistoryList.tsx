/**
 * History — everything Genie has suggested, and what became of it.
 *
 * The tab exists so that "not for me" is reversible. Teaching a recommender
 * what to stop showing is only safe if the user can see what they taught it
 * and take it back, so a refused outfit stays here, dimmed, with Undo beside
 * it — it is never deleted.
 *
 * Rows are grouped by week rather than dated individually: the useful question
 * is "did I turn a lot down lately", not which Tuesday it was.
 */

import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Button, Card, Label, OutfitThumbs, Text } from '@/components/ui';
import type { OutfitHistoryEntry, OutfitState } from '@/db/types';
import { daysAgo, shortDate } from '@/lib/dates';
import { useTheme } from '@/theme';
import { spacing } from '@/theme/tokens';

/** The bucket a day falls into. */
type Bucket = 'thisWeek' | 'lastWeek' | 'earlier';

const BUCKET_ORDER: readonly Bucket[] = ['thisWeek', 'lastWeek', 'earlier'];

function bucketFor(day: string): Bucket {
  const age = daysAgo(day);
  if (age <= 7) return 'thisWeek';
  if (age <= 14) return 'lastWeek';
  return 'earlier';
}

/** Which tone each outcome is written in. */
const STATE_TONE: Record<OutfitState, 'accent' | 'muted' | 'danger'> = {
  saved: 'accent',
  worn: 'accent',
  shown: 'muted',
  notForMe: 'danger',
};

export type HistoryListProps = {
  entries: OutfitHistoryEntry[];
  /** Changes an outcome: undoing a refusal, or saving something offered. */
  onSetState: (entry: OutfitHistoryEntry, state: OutfitState) => void;
};

export function HistoryList({ entries, onSetState }: HistoryListProps) {
  const { t } = useTranslation();

  if (entries.length === 0) {
    return (
      <Text variant="caption" tone="muted">
        {t('outfits.historyEmpty')}
      </Text>
    );
  }

  const groups = BUCKET_ORDER.map((bucket) => ({
    bucket,
    rows: entries.filter((entry) => bucketFor(entry.happenedOn) === bucket),
  })).filter((group) => group.rows.length > 0);

  return (
    <View style={styles.list}>
      {groups.map((group) => (
        <View key={group.bucket} style={styles.group}>
          <Label>{t(`outfits.${group.bucket}`)}</Label>
          {group.rows.map((entry) => (
            <HistoryRow key={entry.id} entry={entry} onSetState={onSetState} />
          ))}
        </View>
      ))}
    </View>
  );
}

function HistoryRow({
  entry,
  onSetState,
}: {
  entry: OutfitHistoryEntry;
  onSetState: (entry: OutfitHistoryEntry, state: OutfitState) => void;
}) {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();

  const refused = entry.state === 'notForMe';

  // Refused rows read as past: dimmed, but never below the contrast floor,
  // and the words say so too — the dimming is a second cue, not the only one.
  const stateText = refused
    ? `${t('outfits.stateNotForMe')} · ${t('outfits.showsFewer')}`
    : t(`outfits.state${entry.state.charAt(0).toUpperCase()}${entry.state.slice(1)}`);

  // Only two outcomes leave something to do: a refusal can be undone, and
  // something merely shown can still be saved.
  const action = refused
    ? { label: t('common.undo'), next: 'shown' as OutfitState }
    : entry.state === 'shown'
      ? { label: t('common.save'), next: 'saved' as OutfitState }
      : null;

  return (
    <Card size="lg" padding={spacing.sm2} style={styles.row}>
      <View style={[styles.thumb, refused && styles.dim]}>
        {entry.pieces.length > 0 ? (
          // Sliced rather than capped with `max`, which would add a "+2"
          // badge. This is one representative piece standing for the look, not
          // a truncated list the reader is owed the rest of.
          <OutfitThumbs pieces={entry.pieces.slice(0, 1)} width={52} height={52} />
        ) : (
          <View
            // The outfit has been removed from Saved, so there is nothing to
            // draw. An empty well is honest; a borrowed thumbnail would not be.
            style={[styles.well, { backgroundColor: colors.surfaceSunken }]}
          />
        )}
      </View>

      <View style={styles.body}>
        <Text variant="bodyStrong" numberOfLines={1} style={styles.name}>
          {entry.name}
        </Text>
        <Text variant="caption" tone="muted" numberOfLines={1}>
          {[entry.context, shortDate(entry.happenedOn, i18n.language)]
            .filter(Boolean)
            .join(' · ')}
        </Text>
        <Text variant="caption" tone={STATE_TONE[entry.state]} numberOfLines={2}>
          {stateText}
        </Text>
      </View>

      {action ? (
        <Button
          label={action.label}
          variant="secondary"
          compact
          accessibilityHint={t('outfits.changesWhatGenieShows')}
          onPress={() => onSetState(entry, action.next)}
        />
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.lg },
  group: { gap: spacing.sm },

  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  thumb: { flexShrink: 0 },
  dim: { opacity: 0.55 },
  well: { width: 52, height: 52, borderRadius: 8 },

  body: { flex: 1, minWidth: 0, gap: spacing.xxs },
  name: { fontSize: 15 },
});
