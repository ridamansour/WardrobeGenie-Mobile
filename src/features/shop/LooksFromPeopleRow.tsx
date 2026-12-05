/**
 * "Looks from people like you" — the way out of the shop into the social side.
 *
 * The overlapping avatars are real style twins read from the database, not
 * decoration: if the user has none, the row has nothing to promise and is not
 * drawn at all. Each disc carries a ring in the page colour so the stack reads
 * as separate people rather than one blurred shape.
 */

import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Avatar, Icon, Text } from '@/components/ui';
import type { StyleTwin } from '@/db/types';
import { useTheme } from '@/theme';
import { radius, spacing } from '@/theme/tokens';

/** How many faces fit before the row starts to look crowded. */
const MAX_FACES = 3;

export type LooksFromPeopleRowProps = {
  twins: StyleTwin[];
  onPress: () => void;
};

export function LooksFromPeopleRow({ twins, onPress }: LooksFromPeopleRowProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();

  if (twins.length === 0) return null;

  const faces = twins.slice(0, MAX_FACES);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${t('shop.looksFromPeople')}. ${t('shop.looksFromPeopleBody')}`}
      onPress={onPress}
      style={[styles.root, { backgroundColor: colors.surface, borderRadius: radius.lg }]}
    >
      <View
        // The faces say the same thing as the title; announcing each name here
        // would make the row three items long for no gain.
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={styles.faces}
      >
        {faces.map((twin, index) => (
          <View
            key={twin.id}
            style={[
              index > 0 && styles.overlap,
              index > 0 && { borderColor: colors.surface },
            ]}
          >
            <Avatar
              name={twin.name}
              size={36}
              background={colors.accentSoft}
              color={colors.onAccentSoft}
            />
          </View>
        ))}
      </View>

      <View style={styles.body}>
        <Text variant="bodyStrong" style={styles.title}>
          {t('shop.looksFromPeople')}
        </Text>
        <Text variant="caption" tone="muted">
          {t('shop.looksFromPeopleBody')}
        </Text>
      </View>

      <Icon name="chevronEnd" size={16} color={colors.inkMuted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
  },
  faces: { flexDirection: 'row' },
  overlap: {
    marginStart: -10,
    borderRadius: radius.pill,
    borderWidth: 2,
  },

  body: { flex: 1, minWidth: 0, gap: spacing.xxs },
  title: { fontSize: 15 },
});
