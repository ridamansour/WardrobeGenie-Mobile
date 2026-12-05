/**
 * The small eye pill that says who can see one part of the profile.
 *
 * It states the current audience in words rather than only as an icon,
 * because "who can see this" is exactly the kind of thing a user must never
 * have to infer. Pressing it moves to the next audience and announces the
 * result through a toast, since the pill's own label is easy to miss.
 */

import { Pressable, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Icon, Text } from '@/components/ui';
import {
  usePreferencesStore,
  type ProfileSection,
  type Visibility,
} from '@/store/preferences-store';
import { useToastStore } from '@/store/toast-store';
import { useTheme } from '@/theme';
import { radius, spacing } from '@/theme/tokens';

/** The label for one audience. */
const VISIBILITY_KEY: Record<Visibility, string> = {
  all: 'profile.visibilityAll',
  friends: 'profile.visibilityFriends',
  me: 'profile.visibilityOnlyMe',
};

/** What the toast says once the audience has changed. */
const CHANGED_KEY: Record<Visibility, string> = {
  all: 'profile.visibilityChangedAll',
  friends: 'profile.visibilityChangedFriends',
  me: 'profile.visibilityChangedOnlyMe',
};

export type VisibilityButtonProps = {
  section: ProfileSection;
  /** The section's heading, used in the label and the announcement. */
  sectionLabel: string;
};

export function VisibilityButton({ section, sectionLabel }: VisibilityButtonProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();

  const visibility = usePreferencesStore((state) => state.profileVisibility[section]);
  const cycleVisibility = usePreferencesStore((state) => state.cycleVisibility);
  const showToast = useToastStore((state) => state.show);

  const label = t(VISIBILITY_KEY[visibility]);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('profile.whoSees', { section: sectionLabel, visibility: label })}
      onPress={() => {
        const next = cycleVisibility(section);
        showToast({ message: t(CHANGED_KEY[next], { section: sectionLabel }) });
      }}
      // 28dp tall by design; the hit area is padded out to 44.
      hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
      style={[
        styles.pill,
        { borderColor: colors.line, backgroundColor: colors.surface, borderRadius: radius.pill },
      ]}
    >
      <Icon name="eye" size={14} color={colors.inkMuted} />
      <Text variant="caption" tone="muted" style={styles.label}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    height: 28,
    paddingHorizontal: spacing.sm2,
    borderWidth: 1,
    flexShrink: 0,
  },
  label: { fontSize: 12 },
});
