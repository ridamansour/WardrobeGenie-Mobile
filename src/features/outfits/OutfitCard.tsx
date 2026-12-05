/**
 * One saved outfit in the list.
 *
 * The meta line is the whole reason this screen is useful: an outfit the user
 * has never worn says so in the accent colour, because a wardrobe full of
 * looks nobody wears is the problem the app exists to fix. Everything else —
 * how often, how recently, which board — is muted.
 *
 * The "⋯" button is a sibling of the card's own press target rather than
 * inside it, so opening the menu can never be mistaken for opening the outfit.
 */

import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Card, Icon, OutfitThumbs, Text } from '@/components/ui';
import type { Outfit } from '@/db/types';
import { shortDate } from '@/lib/dates';
import { useTheme } from '@/theme';
import { MIN_TOUCH_TARGET, radius, spacing } from '@/theme/tokens';

export type OutfitCardProps = {
  outfit: Outfit;
  /** Shows the board name in the meta line, for lists that span boards. */
  showBoard: boolean;
  /** True when it was worn today, which gets its own tag. */
  wornToday: boolean;
  onPress: () => void;
  onOpenMenu: () => void;
};

export function OutfitCard({
  outfit,
  showBoard,
  wornToday,
  onPress,
  onOpenMenu,
}: OutfitCardProps) {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();

  const neverWorn = outfit.wornCount === 0;
  const board = outfit.boardName ?? t('outfits.noBoard');

  const meta = neverWorn
    ? [t('outfits.neverWorn'), showBoard ? board : null].filter(Boolean).join(' · ')
    : [
        t('outfits.wornTimes', { count: outfit.wornCount }),
        outfit.lastWornAt
          ? t('outfits.lastWorn', { when: shortDate(outfit.lastWornAt, i18n.language) })
          : null,
        showBoard ? board : null,
      ]
        .filter(Boolean)
        .join(' · ');

  return (
    <Card size="lg" padding={spacing.sm2} style={styles.card}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${outfit.name}. ${meta}`}
        onPress={onPress}
        style={styles.body}
      >
        <OutfitThumbs pieces={outfit.pieces} max={3} width={40} height={40} />

        <Text variant="bodyStrong" numberOfLines={1} style={styles.name}>
          {outfit.name}
        </Text>

        {/* Never-worn is the one state worth colouring, and it is also stated
            in words — the colour is an extra cue, never the only one. */}
        <Text variant="caption" tone={neverWorn ? 'accent' : 'muted'} numberOfLines={1}>
          {meta}
        </Text>
      </Pressable>

      <View style={styles.side}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('outfits.optionsFor', { name: outfit.name })}
          onPress={onOpenMenu}
          style={styles.more}
        >
          <Icon name="more" size={20} color={colors.ink} />
        </Pressable>

        {wornToday ? (
          <View
            style={[
              styles.todayTag,
              { backgroundColor: colors.accentWash, borderRadius: radius.pill },
            ]}
          >
            <Text variant="caption" style={[styles.todayText, { color: colors.accentDeep }]}>
              {t('common.today')}
            </Text>
          </View>
        ) : null}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm2 },
  body: { flex: 1, minWidth: 0, gap: spacing.xs2 },
  name: { fontSize: 15 },

  side: { alignItems: 'flex-end', gap: spacing.xs },
  more: {
    width: MIN_TOUCH_TARGET,
    height: MIN_TOUCH_TARGET,
    alignItems: 'center',
    justifyContent: 'center',
  },
  todayTag: { paddingHorizontal: spacing.sm, paddingVertical: spacing.xxs },
  todayText: { fontSize: 12, fontWeight: '700' },
});
