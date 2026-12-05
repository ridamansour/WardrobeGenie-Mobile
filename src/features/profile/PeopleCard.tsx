/**
 * Friends and style twins, with the two ways of acting on them.
 *
 * Everyone here is read from the `style_twins` table, so an empty list is a
 * real state rather than a bug — the card says so instead of showing three
 * placeholder discs.
 */

import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Avatar, Button, Card, Text } from '@/components/ui';
import type { StyleTwin } from '@/db/types';
import { VisibilityButton } from './VisibilityButton';
import { useTheme } from '@/theme';
import { radius, spacing } from '@/theme/tokens';

export type PeopleCardProps = {
  twins: StyleTwin[];
  isOwner: boolean;
  onOpenTwin: (twin: StyleTwin) => void;
  onFindTwins: () => void;
  onPlanALook: () => void;
};

export function PeopleCard({
  twins,
  isOwner,
  onOpenTwin,
  onFindTwins,
  onPlanALook,
}: PeopleCardProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();

  const heading = t('profile.friendsAndTwins');

  return (
    <Card size="lg" padding={spacing.md} style={styles.card}>
      <View style={styles.header}>
        <Text variant="bodyStrong" accessibilityRole="header" style={styles.headerTitle}>
          {heading}
        </Text>
        {isOwner ? <VisibilityButton section="people" sectionLabel={heading} /> : null}
      </View>

      {twins.length > 0 ? (
        <View style={styles.row}>
          {twins.slice(0, 3).map((twin) => (
            <Pressable
              key={twin.id}
              accessibilityRole="button"
              accessibilityLabel={`${twin.name}, ${t('profile.twin')}, ${t('genie.twinMatch', {
                percent: twin.matchPercent,
              })}`}
              onPress={() => onOpenTwin(twin)}
              style={[styles.tile, { backgroundColor: colors.bg, borderRadius: radius.sm }]}
            >
              <Avatar
                name={twin.name}
                size={44}
                background={colors.accentSoft}
                color={colors.onAccentSoft}
              />
              <Text variant="small" numberOfLines={1}>
                {twin.name.split(' ')[0]}
              </Text>
              <Text variant="caption" tone="muted" style={styles.kind} numberOfLines={1}>
                {`${t('profile.twin')} · ${twin.matchPercent}%`}
              </Text>
            </Pressable>
          ))}
        </View>
      ) : (
        <Text variant="caption" tone="muted">
          {t('genie.noPlansYet')}
        </Text>
      )}

      {isOwner ? (
        <View style={styles.actions}>
          <Button
            label={t('profile.findTwins')}
            variant="secondary"
            compact
            onPress={onFindTwins}
            style={styles.action}
          />
          <Button
            label={t('profile.planALook')}
            variant="secondary"
            compact
            onPress={onPlanALook}
            style={styles.action}
          />
        </View>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.sm2 },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  headerTitle: { flex: 1, fontSize: 16 },
  row: { flexDirection: 'row', gap: spacing.sm },
  tile: {
    flex: 1,
    alignItems: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.xs,
  },
  kind: { fontSize: 11 },
  actions: { flexDirection: 'row', gap: spacing.sm },
  action: { flex: 1 },
});
