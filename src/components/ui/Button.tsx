/**
 * Buttons.
 *
 * Four variants, matching the guidelines exactly:
 *   primary     filled accent — one per screen, at the bottom (Fitts)
 *   secondary   surface with a hairline
 *   destructive outlined in danger; never filled, so it can't be the safe default
 *   text        label only, for a tertiary action like "Edit"
 *
 * There is deliberately no "disabled and greyed out" default. The guidelines
 * are explicit: a button keeps one clear label, and pressing it when something
 * is missing *says what is missing* rather than sitting inert. Pass
 * `missingReason` for that behaviour. `disabled` still exists for the genuine
 * case — an action already in flight.
 */

import { ActivityIndicator, Pressable, StyleSheet, View, type ViewStyle } from 'react-native';

import { useTheme } from '@/theme';
import { BUTTON_HEIGHT, MIN_TOUCH_TARGET, radius, spacing } from '@/theme/tokens';
import { Text } from './Text';

export type ButtonVariant = 'primary' | 'secondary' | 'destructive' | 'text';

export type ButtonProps = {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  /** Icon rendered before the label; already coloured by the caller. */
  icon?: React.ReactNode;
  /** Fills the available width. Primary actions usually should. */
  fullWidth?: boolean;
  /**
   * Draws the button at the 44dp minimum instead of the full 52.
   *
   * For an action that sits beside a heading or in a toolbar, where a 52dp
   * button would out-shout the title. Still a legal touch target.
   */
  compact?: boolean;
  /** Shows a spinner and blocks repeat presses. */
  busy?: boolean;
  /** True "cannot act" only — an in-flight request, not a missing field. */
  disabled?: boolean;
  /**
   * What is still needed. The button stays pressable and looks normal; pressing
   * it calls `onPress` as usual, so the screen can mark the gaps and announce
   * this text. Shown by the screen, not by the button.
   */
  missingReason?: string;
  accessibilityHint?: string;
  style?: ViewStyle;
};

export function Button({
  label,
  onPress,
  variant = 'primary',
  icon,
  fullWidth = false,
  compact = false,
  busy = false,
  disabled = false,
  accessibilityHint,
  style,
}: ButtonProps) {
  const { colors } = useTheme();

  const palette: Record<ButtonVariant, { bg: string; fg: string; border?: string }> = {
    primary: { bg: colors.accent, fg: colors.onAccent },
    secondary: { bg: colors.surface, fg: colors.ink, border: colors.line },
    destructive: { bg: colors.surface, fg: colors.danger, border: colors.danger },
    text: { bg: 'transparent', fg: colors.accentDeep },
  };

  const { bg, fg, border } = palette[variant];
  const blocked = disabled || busy;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: blocked, busy }}
      accessibilityHint={accessibilityHint}
      disabled={blocked}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        variant === 'text' ? styles.textVariant : styles.solid,
        variant !== 'text' && compact && styles.compact,
        {
          backgroundColor: bg,
          borderColor: border ?? 'transparent',
          borderWidth: border ? 1 : 0,
          // A pressed state the user can see, within the 100ms feedback rule.
          opacity: pressed ? 0.78 : blocked ? 0.55 : 1,
        },
        fullWidth && styles.fullWidth,
        style,
      ]}
    >
      {busy ? (
        <ActivityIndicator color={fg} />
      ) : (
        <View style={styles.content}>
          {icon}
          <Text variant="button" tone="inherit" style={{ color: fg }} numberOfLines={1}>
            {label}
          </Text>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.sm,
  },
  solid: {
    height: BUTTON_HEIGHT,
    paddingHorizontal: spacing.xl,
  },
  textVariant: {
    // Still 44 tall so the touch target holds, even though it reads as plain text.
    minHeight: 44,
    paddingHorizontal: spacing.xs,
  },
  compact: { height: MIN_TOUCH_TARGET, paddingHorizontal: spacing.lg },
  fullWidth: { alignSelf: 'stretch' },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
});
