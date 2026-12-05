/**
 * The line that says why jackets are at the top today.
 *
 * It exists to stop the ranking feeling arbitrary: the forecast is the only
 * input the user cannot see for themselves, so the tab states it and states
 * the consequence in the same breath. The gap it names comes from the
 * wardrobe, so it is a fact about what they own rather than a sales line.
 */

import { StyleSheet, View } from 'react-native';

import { Icon, Text } from '@/components/ui';
import { useTheme } from '@/theme';
import { radius, spacing } from '@/theme/tokens';

export type WeatherNoteProps = {
  /** The forecast, in bold: "24°C today, 12°C nights from Monday." */
  forecast: string;
  /** What it means for the ranking. Muted, because it follows from the first. */
  consequence: string;
};

export function WeatherNote({ forecast, consequence }: WeatherNoteProps) {
  const { colors } = useTheme();

  return (
    <View
      accessible
      accessibilityLabel={`${forecast} ${consequence}`}
      style={[
        styles.root,
        { backgroundColor: colors.surface, borderRadius: radius.md },
      ]}
    >
      <Icon name="sun" size={22} color={colors.accentDeep} />
      <Text variant="caption" style={styles.text}>
        <Text variant="caption" style={styles.strong}>
          {forecast}
        </Text>
        {` ${consequence}`}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm2,
    paddingVertical: spacing.sm2,
    paddingHorizontal: spacing.md,
  },
  text: { flex: 1, lineHeight: 18 },
  strong: { fontWeight: '700' },
});
