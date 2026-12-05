/**
 * "How we pick these" — the ranking, in the open.
 *
 * This sheet is the reason the Shop tab can carry sponsored items at all. It
 * states the weighting, then the three rules that bound it: a paid placement
 * cannot buy its way past a better match, it must be labelled, and it is
 * capped at one in four. A ranked commercial feed that will not say how it
 * ranks is the pattern the guidelines exist to prevent.
 *
 * The numbers are the published weighting rather than anything computed here,
 * so they live beside the copy and change with it.
 */

import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Button, Sheet, Text } from '@/components/ui';
import { useTheme } from '@/theme';
import { radius, spacing } from '@/theme/tokens';

/** The published weighting. Must add up to 100. */
const FACTORS = [
  { key: 'factorStyle', weight: 50 },
  { key: 'factorNewOutfits', weight: 30 },
  { key: 'factorOccasion', weight: 20 },
] as const;

/** The three rules, in the order they constrain each other. */
const RULES = ['ruleMatchFirst', 'ruleLabelled', 'ruleMixed'] as const;

export type HowWePickSheetProps = {
  visible: boolean;
  onClose: () => void;
};

export function HowWePickSheet({ visible, onClose }: HowWePickSheetProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={t('shop.howWePick')}
      footer={<Button label={t('common.gotIt')} fullWidth onPress={onClose} />}
    >
      <Text variant="caption" tone="muted">
        {t('shop.howWePickBody')}
      </Text>

      <View style={styles.factors}>
        {FACTORS.map((factor) => (
          <View
            key={factor.key}
            style={styles.factorRow}
            accessible
            accessibilityLabel={`${t(`shop.${factor.key}`)}, ${factor.weight}%`}
          >
            <Text variant="caption" style={styles.factorLabel}>
              {t(`shop.${factor.key}`)}
            </Text>
            {/* The bar repeats the figure beside it rather than replacing it:
                length alone is not readable, and not measurable by eye. */}
            <View style={[styles.track, { backgroundColor: colors.surfaceSunken }]}>
              <View
                style={[
                  styles.fill,
                  { width: `${factor.weight}%`, backgroundColor: colors.accent },
                ]}
              />
            </View>
            <Text variant="small" style={styles.factorValue}>
              {`${factor.weight}%`}
            </Text>
          </View>
        ))}
      </View>

      <View style={styles.rules}>
        {RULES.map((rule, index) => (
          <View key={rule} style={styles.rule}>
            <View
              // The number is decoration for the ordering, which the text
              // already carries; announcing "1" on its own adds nothing.
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
              style={[
                styles.ruleNumber,
                { backgroundColor: colors.accentSoft, borderRadius: radius.pill },
              ]}
            >
              <Text variant="caption" style={{ color: colors.onAccentSoft }}>
                {String(index + 1)}
              </Text>
            </View>
            <Text variant="caption" style={styles.ruleText}>
              {t(`shop.${rule}`)}
            </Text>
          </View>
        ))}
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  factors: { gap: spacing.sm },
  factorRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  factorLabel: { width: 130 },
  track: { flex: 1, height: 8, borderRadius: radius.pill, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: radius.pill },
  factorValue: { width: 40, textAlign: 'right', fontWeight: '700' },

  rules: { gap: spacing.sm2, marginTop: spacing.xs },
  rule: { flexDirection: 'row', gap: spacing.sm2 },
  ruleNumber: {
    width: 22,
    height: 22,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  ruleText: { flex: 1, lineHeight: 20 },
});
