/**
 * People whose wardrobe overlaps the user's, and the way into planning a look
 * together.
 *
 * The match percentage is always spoken as well as shown, because "87%" beside
 * a name means nothing to a screen reader on its own.
 */

import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Avatar, Card, Icon, Text } from '@/components/ui';
import type { StyleTwin } from '@/db/types';
import { useTheme } from '@/theme';
import { hitSlopFor, MIN_TOUCH_TARGET, radius, spacing } from '@/theme/tokens';

export type StyleTwinsCardProps = {
  twins: StyleTwin[];
  onOpenTwin: (twin: StyleTwin) => void;
  onSeeAll: () => void;
  onPlanTogether: () => void;
};

export function StyleTwinsCard({
  twins,
  onOpenTwin,
  onSeeAll,
  onPlanTogether,
}: StyleTwinsCardProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();

  if (twins.length === 0) return null;

  return (
    <Card size="lg" padding={spacing.md} style={styles.card}>
      <View style={styles.header}>
        <Text variant="bodyStrong" accessibilityRole="header" style={styles.flex}>
          {t('genie.styleTwins')}
        </Text>
        <Pressable
          accessibilityRole="link"
          onPress={onSeeAll}
          hitSlop={hitSlopFor(MIN_TOUCH_TARGET)}
          style={styles.linkTap}
        >
          <Text variant="small" tone="accent">
            {t('genie.seeAll')}
          </Text>
        </Pressable>
      </View>

      <View style={styles.row}>
        {twins.slice(0, 2).map((twin) => (
          <Pressable
            key={twin.id}
            accessibilityRole="button"
            accessibilityLabel={`${twin.name}, ${t('genie.twinMatch', { percent: twin.matchPercent })}`}
            onPress={() => onOpenTwin(twin)}
            style={[styles.tile, { backgroundColor: colors.bg, borderRadius: radius.sm }]}
          >
            <Avatar
              name={twin.name}
              size={40}
              background={colors.accentSoft}
              color={colors.onAccentSoft}
            />
            <Text variant="small" numberOfLines={1}>
              {`${twin.name.split(' ')[0]} · ${twin.matchPercent}%`}
            </Text>
          </Pressable>
        ))}

        <Pressable
          accessibilityRole="button"
          onPress={onPlanTogether}
          style={[
            styles.tile,
            styles.planTile,
            { backgroundColor: colors.sponsored, borderRadius: radius.sm },
          ]}
        >
          <Icon name="people" size={22} color={colors.onSponsored} />
          <Text variant="small" tone="onSponsored" center style={styles.planLabel}>
            {t('genie.planMatchingLook')}
          </Text>
        </Pressable>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.sm2 },
  flex: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  linkTap: { minHeight: MIN_TOUCH_TARGET, justifyContent: 'center', paddingHorizontal: spacing.xs },
  row: { flexDirection: 'row', gap: spacing.sm },
  tile: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.xs,
    minHeight: 76,
  },
  // Wider than a twin tile: its label is two words, not one.
  planTile: { flex: 1.3 },
  planLabel: { fontSize: 12 },
});
