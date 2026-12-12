/**
 * A percentage drawn as a ring.
 *
 * The number is inside the ring and is the accessible name, so the arc is
 * decoration: a screen reader hears "92% match", not a path. The arc starts at
 * twelve o'clock and runs clockwise, which is the only reading of a ring that
 * needs no explaining.
 */

import { StyleSheet, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { useTheme } from '@/theme';
import { Text } from './Text';

export type ScoreRingProps = {
  /** 0–100. Values outside are clamped rather than drawn wrong. */
  percent: number;
  size?: number;
  /** Shown under the number, e.g. "match". */
  caption?: string;
  /** What a screen reader says in place of the digits. */
  label: string;
};

export function ScoreRing({ percent, size = 60, caption, label }: ScoreRingProps) {
  const { colors } = useTheme();

  const safe = Math.max(0, Math.min(100, Math.round(percent)));
  const stroke = Math.max(3, size * 0.07);
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;

  return (
    <View
      accessibilityRole="image"
      accessibilityLabel={label}
      style={[styles.root, { width: size, height: size, backgroundColor: colors.surface, borderRadius: size / 2 }]}
    >
      <Svg width={size} height={size} style={styles.ring}>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={colors.line}
          strokeWidth={stroke}
          fill="none"
        />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={colors.accent}
          strokeWidth={stroke}
          strokeLinecap="round"
          fill="none"
          strokeDasharray={`${(circumference * safe) / 100} ${circumference}`}
          // Rotated so the arc begins at the top instead of at three o'clock.
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>

      <Text variant="bodyStrong" style={[styles.value, { fontSize: size * 0.27 }]}>
        {`${safe}%`}
      </Text>
      {caption ? (
        <Text variant="caption" tone="muted" style={[styles.caption, { fontSize: size * 0.15 }]}>
          {caption}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { alignItems: 'center', justifyContent: 'center' },
  ring: { position: 'absolute', top: 0, left: 0 },
  value: { lineHeight: undefined },
  caption: { marginTop: -2 },
});
