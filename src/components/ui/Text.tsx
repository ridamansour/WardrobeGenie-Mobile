/**
 * Typed text.
 *
 * Screens choose a named role from the type scale and a tone from the theme,
 * never a raw font size or hex. That is what keeps 74 screens consistent and
 * what makes "nothing below 11, body never below 15" enforceable.
 *
 * Alignment is left to the platform by default: with no `textAlign`, React
 * Native aligns to the writing direction, so Arabic reads from the right
 * without a single conditional at the call site.
 */

import { Text as RNText, type TextProps as RNTextProps } from 'react-native';

import { useTheme } from '@/theme';
import type { ThemeColors } from '@/theme/theme';
import { textStyles } from '@/theme/typography';
import type { TypeVariant } from '@/theme/tokens';

/** Semantic colour roles, so screens name intent rather than a palette key. */
export type TextTone =
  | 'ink'
  | 'muted'
  | 'accent'
  | 'danger'
  | 'onAccent'
  | 'onAccentSoft'
  | 'onSponsored'
  | 'inherit';

const TONE_TO_COLOR: Record<Exclude<TextTone, 'inherit'>, keyof ThemeColors> = {
  ink: 'ink',
  muted: 'inkMuted',
  accent: 'accentDeep',
  danger: 'danger',
  onAccent: 'onAccent',
  onAccentSoft: 'onAccentSoft',
  onSponsored: 'onSponsored',
};

export type TextProps = RNTextProps & {
  variant?: TypeVariant;
  tone?: TextTone;
  /** Centres the text. Start/end alignment is automatic — leave it alone. */
  center?: boolean;
};

export function Text({
  variant = 'body',
  tone = 'ink',
  center,
  style,
  ...rest
}: TextProps) {
  const { colors } = useTheme();

  return (
    <RNText
      {...rest}
      style={[
        textStyles[variant],
        tone !== 'inherit' && { color: colors[TONE_TO_COLOR[tone]] },
        center && { textAlign: 'center' },
        style,
      ]}
    />
  );
}

/** An uppercase eyebrow label, e.g. "PREFERENCES". Always muted. */
export function Label({ style, ...rest }: Omit<TextProps, 'variant' | 'tone'>) {
  return <Text variant="label" tone="muted" style={style} {...rest} />;
}
