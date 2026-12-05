/**
 * What this wardrobe is made of, as a profile card.
 *
 * Every figure is calculated from the garments in SQLite rather than from a
 * quiz, so it stays honest as the wardrobe changes. The bars carry their own
 * percentage in text beside them: a bar on its own is not readable to anyone
 * using a screen reader, and hard to compare by eye.
 */

import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Card, Text } from '@/components/ui';
import { VisibilityButton } from './VisibilityButton';
import type { StyleMix, StyleMixBand } from './useStyleMix';
import { useTheme } from '@/theme';
import { radius, spacing } from '@/theme/tokens';

const BAND_KEY: Record<StyleMixBand, string> = {
  relaxed: 'profile.mixRelaxed',
  smart: 'profile.mixSmart',
  formal: 'profile.mixFormal',
};

export type StyleCardProps = {
  mix: StyleMix;
  /** Hides the audience control when previewing as somebody else. */
  isOwner: boolean;
};

export function StyleCard({ mix, isOwner }: StyleCardProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();

  const heading = t('profile.style');

  return (
    <Card size="lg" padding={spacing.md} style={styles.card}>
      <View style={styles.header}>
        <Text variant="bodyStrong" accessibilityRole="header" style={styles.headerTitle}>
          {heading}
        </Text>
        {isOwner ? <VisibilityButton section="style" sectionLabel={heading} /> : null}
      </View>

      {mix.hasData ? (
        <>
          <View style={styles.bars}>
            {mix.bands.map((entry) => (
              <View
                key={entry.band}
                style={styles.barRow}
                accessible
                accessibilityLabel={`${t(BAND_KEY[entry.band])}, ${entry.percent}%`}
              >
                <Text variant="caption" style={styles.barLabel}>
                  {t(BAND_KEY[entry.band])}
                </Text>
                <View style={[styles.track, { backgroundColor: colors.surfaceSunken }]}>
                  <View
                    style={[
                      styles.fill,
                      { width: `${entry.percent}%`, backgroundColor: colors.accent },
                    ]}
                  />
                </View>
                <Text variant="small" style={styles.barValue}>
                  {`${entry.percent}%`}
                </Text>
              </View>
            ))}
          </View>

          {mix.colours.length > 0 ? (
            <View style={styles.row}>
              <Text variant="caption" tone="muted" style={styles.rowLabel}>
                {t('profile.colours')}
              </Text>
              <View
                accessibilityRole="image"
                accessibilityLabel={t('profile.colours')}
                style={styles.swatches}
              >
                {mix.colours.map((colour) => (
                  <View
                    key={colour}
                    style={[
                      styles.swatch,
                      // A ring, so a white or very pale swatch is still a
                      // visible circle on a white card.
                      { backgroundColor: colour, borderColor: colors.line },
                    ]}
                  />
                ))}
              </View>
            </View>
          ) : null}

          <View style={styles.row}>
            <Text variant="caption" tone="muted" style={styles.rowLabel}>
              {t('profile.fit')}
            </Text>
            <Text variant="caption" style={styles.flex}>
              {t('profile.fitValue')}
            </Text>
          </View>
        </>
      ) : (
        <Text variant="caption" tone="muted">
          {t('profile.noStyleYet')}
        </Text>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.sm2 },
  flex: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  headerTitle: { flex: 1, fontSize: 16 },

  bars: { gap: spacing.sm },
  barRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  barLabel: { width: 84 },
  track: { flex: 1, height: 6, borderRadius: radius.pill, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: radius.pill },
  barValue: { width: 36, textAlign: 'right' },

  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm2 },
  rowLabel: { width: 84 },
  swatches: { flexDirection: 'row', gap: spacing.xs },
  swatch: { width: 24, height: 24, borderRadius: radius.pill, borderWidth: 1 },
});
