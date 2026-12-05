/**
 * The part of the profile nobody else ever sees.
 *
 * Drawn with a dashed outline and labelled in words, because "private" has to
 * be obvious at a glance on a screen whose whole point is choosing what to
 * share. Everything inside is either a count of the user's own wardrobe or a
 * control over their own account.
 */

import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Icon, Text } from '@/components/ui';
import { useTheme } from '@/theme';
import { MIN_TOUCH_TARGET, radius, spacing } from '@/theme/tokens';

export type OnlyYouStat = {
  id: string;
  label: string;
  value: number;
  onPress: () => void;
};

export type OnlyYouCardProps = {
  stats: OnlyYouStat[];
  /** Searches left today, for the plan row. */
  searchesLeft: number;
  searchesTotal: number;
  onOpenPlus: () => void;
  onOpenPrivacy: () => void;
};

export function OnlyYouCard({
  stats,
  searchesLeft,
  searchesTotal,
  onOpenPlus,
  onOpenPrivacy,
}: OnlyYouCardProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();

  return (
    <View
      accessibilityLabel={t('profile.onlyYouSeeThis')}
      style={[styles.root, { borderColor: colors.line, borderRadius: radius.lg }]}
    >
      <View style={styles.badge}>
        <Icon name="eye" size={14} color={colors.inkMuted} />
        <Text variant="caption" tone="muted" style={styles.badgeText}>
          {t('profile.onlyYouSeeThis')}
        </Text>
      </View>

      <View style={styles.statsRow}>
        {stats.map((stat) => (
          <Pressable
            key={stat.id}
            accessibilityRole="button"
            accessibilityLabel={`${stat.label}, ${stat.value}`}
            onPress={stat.onPress}
            style={[styles.stat, { backgroundColor: colors.surface, borderRadius: radius.sm }]}
          >
            <Text variant="heading">{String(stat.value)}</Text>
            <Text variant="caption" tone="muted" numberOfLines={1} style={styles.statLabel}>
              {stat.label}
            </Text>
          </Pressable>
        ))}
      </View>

      <Pressable
        accessibilityRole="link"
        onPress={onOpenPlus}
        style={[styles.planRow, { backgroundColor: colors.surface, borderRadius: radius.sm }]}
      >
        <View style={[styles.freeTag, { backgroundColor: colors.plus, borderRadius: radius.pill }]}>
          <Text variant="caption" style={[styles.freeText, { color: colors.onPlus }]}>
            {t('profile.free')}
          </Text>
        </View>
        <Text variant="caption" style={styles.planText}>
          {t('profile.planRow', { count: searchesLeft, total: searchesTotal })}
        </Text>
        <Icon name="chevronEnd" size={16} color={colors.inkMuted} />
      </Pressable>

      <Pressable accessibilityRole="link" onPress={onOpenPrivacy} style={styles.privacyRow}>
        <Text variant="small" tone="accent">
          {`${t('profile.whoCanFindMe')}: ${t('profile.byLinkOnly')} · ${t('profile.change')}`}
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    borderWidth: 1,
    borderStyle: 'dashed',
    padding: spacing.md,
    gap: spacing.sm2,
  },
  badge: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs2 },
  badgeText: { fontSize: 12 },

  statsRow: { flexDirection: 'row', gap: spacing.sm },
  stat: { flex: 1, alignItems: 'center', paddingVertical: spacing.sm, gap: spacing.xxs },
  statLabel: { fontSize: 12 },

  planRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm2,
    minHeight: 52,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  freeTag: { paddingHorizontal: spacing.sm, paddingVertical: spacing.xxs },
  freeText: { fontSize: 11, fontWeight: '700' },
  planText: { flex: 1, lineHeight: 18 },

  privacyRow: { minHeight: MIN_TOUCH_TARGET, justifyContent: 'center' },
});
