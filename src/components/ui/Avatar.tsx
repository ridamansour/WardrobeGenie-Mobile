/**
 * An initials disc.
 *
 * Used for the profile button on Genie and for a style twin in a list. There
 * is no photograph anywhere in the prototype, so initials are the identity:
 * they must stay legible at 32dp and keep a 4.5:1 contrast with their fill,
 * which is why the caller passes a matched pair from the palette rather than
 * one colour the component tints.
 */

import { StyleSheet, View, type ViewStyle } from 'react-native';

import { Text } from './Text';

import { radius } from '@/theme/tokens';

export type AvatarProps = {
  /** The full name. Only its initials are drawn. */
  name: string;
  size?: number;
  /** Disc fill. */
  background: string;
  /** Text on the disc; must pass 4.5:1 against `background`. */
  color: string;
  style?: ViewStyle;
};

/**
 * First letters of the first and last word, upper-cased.
 *
 * A single-word name gives one letter rather than two from the same word,
 * which is how the prototype draws "Omar" against "Omar Saleh".
 */
export function initialsOf(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '';
  const first = words[0]?.[0] ?? '';
  const last = words.length > 1 ? (words[words.length - 1]?.[0] ?? '') : '';
  return (first + last).toUpperCase();
}

export function Avatar({ name, size = 44, background, color, style }: AvatarProps) {
  return (
    <View
      // The name is already announced by whatever row or button holds this,
      // so the disc itself is decoration.
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        styles.disc,
        { width: size, height: size, borderRadius: radius.pill, backgroundColor: background },
        style,
      ]}
    >
      <Text
        variant="small"
        style={{ color, fontSize: Math.round(size * 0.34), lineHeight: Math.round(size * 0.4) }}
      >
        {initialsOf(name)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  disc: { alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
});
