/**
 * A labelled text input.
 *
 * The label is a real `<Text>` tied to the field with `accessibilityLabel`
 * rather than a placeholder, because a placeholder disappears the moment you
 * type and leaves a screen-reader user with an unnamed box.
 *
 * `hint` explains the field; `problem` says what is wrong with what is in it.
 * A problem is announced and drawn with both colour and a message, never
 * colour alone.
 */

import { StyleSheet, TextInput, View, type TextInputProps, type ViewStyle } from 'react-native';

import { useTheme } from '@/theme';
import { MIN_TOUCH_TARGET, radius, spacing } from '@/theme/tokens';
import { textStyles } from '@/theme/typography';
import { Label, Text } from './Text';

export type TextFieldProps = Omit<TextInputProps, 'style' | 'placeholderTextColor'> & {
  label: string;
  /** Guidance shown under the field while everything is fine. */
  hint?: string;
  /** What is wrong. Replaces the hint and marks the field. */
  problem?: string;
  /** Rows of room for a multiline field. */
  rows?: number;
  style?: ViewStyle;
};

export function TextField({ label, hint, problem, rows, style, multiline, ...rest }: TextFieldProps) {
  const { colors } = useTheme();
  const isMultiline = multiline ?? (rows ?? 1) > 1;

  return (
    <View style={[styles.wrap, style]}>
      <Label>{label}</Label>
      <TextInput
        {...rest}
        multiline={isMultiline}
        accessibilityLabel={label}
        accessibilityHint={problem ?? hint}
        placeholderTextColor={colors.inkMuted}
        style={[
          textStyles.body,
          styles.input,
          {
            color: colors.ink,
            backgroundColor: colors.surfaceSunken,
            borderColor: problem ? colors.danger : colors.line,
            borderRadius: radius.sm,
            minHeight: isMultiline ? MIN_TOUCH_TARGET * (rows ?? 3) * 0.6 : MIN_TOUCH_TARGET,
          },
          isMultiline && styles.multiline,
        ]}
      />
      {problem ? (
        <Text variant="caption" tone="danger" accessibilityLiveRegion="polite">
          {problem}
        </Text>
      ) : hint ? (
        <Text variant="caption" tone="muted">
          {hint}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.xs },
  input: {
    borderWidth: 1,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  multiline: {
    textAlignVertical: 'top',
    paddingTop: spacing.sm,
  },
});
