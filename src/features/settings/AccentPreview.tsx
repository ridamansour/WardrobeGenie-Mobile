/**
 * A small mock of a real screen, drawn in the theme that is in effect, so
 * changing the accent, theme or layout density shows its result here before
 * the user goes looking for it elsewhere. Copied from the prototype's General
 * page: a look's name, a Save button in the accent, a match tag in the soft
 * accent, and a picture-shaped surface beside them.
 *
 * Decorative: everything it shows is said by the controls above it, so it is
 * hidden from assistive technology.
 */

import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Text } from '@/components/ui';
import { useTheme } from '@/theme';
import { radius, spacing } from '@/theme/tokens';

export function AccentPreview() {
  const { t } = useTranslation();
  const { colors } = useTheme();

  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.card, { backgroundColor: colors.bg, borderColor: colors.line }]}
    >
      <View style={styles.text}>
        <Text variant="title" style={styles.title}>
          {t('settingsGeneral.previewTitle')}
        </Text>
        <Text variant="caption" tone="muted" style={styles.caption}>
          {t('settingsGeneral.previewCaption')}
        </Text>
        <View style={styles.buttons}>
          <View style={[styles.button, { backgroundColor: colors.accent }]}>
            <Text variant="small" style={[styles.buttonText, { color: colors.onAccent }]}>
              {t('common.save')}
            </Text>
          </View>
          <View style={[styles.button, { backgroundColor: colors.accentSoft }]}>
            <Text variant="small" style={[styles.buttonText, { color: colors.onAccentSoft }]}>
              {t('shop.matchPercent', { percent: 92 })}
            </Text>
          </View>
        </View>
      </View>
      <View style={[styles.picture, { backgroundColor: colors.surface }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    gap: spacing.sm2,
    padding: spacing.md,
    borderRadius: radius.sm,
    borderWidth: 1,
  },
  text: { flex: 1, gap: spacing.sm },
  title: { fontSize: 16, lineHeight: 20 },
  caption: { fontSize: 12, lineHeight: 16 },
  buttons: { flexDirection: 'row', gap: spacing.xs2 },
  button: {
    height: 32,
    paddingHorizontal: spacing.md,
    borderRadius: radius.xs,
    justifyContent: 'center',
  },
  buttonText: { fontSize: 12, fontWeight: '700' },
  picture: { width: 64, borderRadius: radius.xs },
});
