/**
 * A single-value slider, used in pairs for a price range.
 *
 * Built on the View's own responder props rather than on a slider library:
 * this is the only slider in the app, and a native dependency would mean the
 * project could no longer be opened in Expo Go. Using the responder props
 * directly, instead of `PanResponder`, keeps the handlers as ordinary
 * closures over this render's values — no ref to go stale, and nothing the
 * React Compiler has to be talked out of.
 *
 * Two independent sliders, not one two-handled control, which is what the
 * prototype draws. It also behaves better on a phone: handles that can meet
 * are fiddly to separate again with a thumb, and either can be dragged past
 * the other here without getting stuck — the screen reads them as a range, so
 * crossing them is simply the same range typed backwards.
 *
 * The thumb is 28dp drawn inside a 44dp row, so the touch target meets the
 * guidelines without a visually heavy control. Keyboard and switch-access
 * users get increment and decrement actions, which is what makes a slider
 * operable without dragging at all.
 */

import { useState } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';

import { useTheme } from '@/theme';
import { MIN_TOUCH_TARGET, radius, spacing } from '@/theme/tokens';
import { Text } from './Text';

/** Diameter of the draggable knob. */
const THUMB = 28;

export type RangeSliderProps = {
  /** Short word in front of the track, e.g. "From". */
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
  /** Spoken value, e.g. "₪120". Falls back to the number. */
  valueText?: string;
  accessibilityLabel: string;
};

export function RangeSlider({
  label,
  value,
  min,
  max,
  step,
  onChange,
  valueText,
  accessibilityLabel,
}: RangeSliderProps) {
  const { colors } = useTheme();

  const [trackWidth, setTrackWidth] = useState(0);

  /** Turns a position along the track into a stepped value. */
  const applyAt = (x: number) => {
    if (trackWidth <= 0) return;

    const ratio = Math.min(1, Math.max(0, x / trackWidth));
    const stepped = min + Math.round((ratio * (max - min)) / step) * step;

    onChange(Math.min(max, Math.max(min, stepped)));
  };

  const nudge = (delta: number) => onChange(Math.min(max, Math.max(min, value + delta)));

  const ratio = max > min ? (value - min) / (max - min) : 0;
  // The thumb's centre follows the value, so its edges stay inside the track.
  const thumbLeft = ratio * Math.max(0, trackWidth - THUMB);

  return (
    <View style={styles.row}>
      <Text variant="caption" tone="muted" style={styles.label}>
        {label}
      </Text>

      <View
        accessibilityRole="adjustable"
        accessibilityLabel={accessibilityLabel}
        accessibilityValue={{ min, max, now: value, text: valueText }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(event) =>
          nudge(event.nativeEvent.actionName === 'increment' ? step : -step)
        }
        // A tap anywhere on the track jumps the thumb there, and dragging
        // continues from that point — the same gesture either way.
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        onResponderGrant={(event) => applyAt(event.nativeEvent.locationX)}
        onResponderMove={(event) => applyAt(event.nativeEvent.locationX)}
        onLayout={(event: LayoutChangeEvent) =>
          setTrackWidth(event.nativeEvent.layout.width)
        }
        style={styles.track}
      >
        <View style={[styles.rail, { backgroundColor: colors.surfaceSunken }]}>
          <View
            style={[
              styles.railFill,
              { width: `${ratio * 100}%`, backgroundColor: colors.accent },
            ]}
          />
        </View>

        <View
          style={[
            styles.thumb,
            {
              left: thumbLeft,
              backgroundColor: colors.surface,
              borderColor: colors.accent,
            },
          ]}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  label: { width: 40 },

  track: {
    flex: 1,
    height: MIN_TOUCH_TARGET,
    justifyContent: 'center',
  },
  rail: {
    height: 6,
    borderRadius: radius.pill,
    overflow: 'hidden',
  },
  railFill: { height: '100%', borderRadius: radius.pill },

  thumb: {
    position: 'absolute',
    width: THUMB,
    height: THUMB,
    borderRadius: radius.pill,
    borderWidth: 3,
  },
});
