/**
 * A raised panel.
 *
 * Carries the nested-corners rule so callers get it right by default: a `lg`
 * card with 12 padding exposes an inner radius of 8 through `useCardInset`, so
 * a photo placed inside it lines up with the frame instead of bulging.
 */

import { createContext, useContext, type ReactNode } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';

import { useTheme } from '@/theme';
import { nestedRadius, radius, spacing } from '@/theme/tokens';

export type CardProps = {
  children: ReactNode;
  /** `lg` (20) holds pictures or buttons; `md` (16) suits plain lists. */
  size?: 'md' | 'lg';
  padding?: number;
  style?: ViewStyle;
};

/** The radius a direct child of the current card should use. */
const InnerRadiusContext = createContext<number>(radius.xs);

export function useInnerRadius(): number {
  return useContext(InnerRadiusContext);
}

export function Card({ children, size = 'lg', padding = spacing.md, style }: CardProps) {
  const { colors } = useTheme();
  const outer = size === 'lg' ? radius.lg : radius.md;

  return (
    <InnerRadiusContext.Provider value={nestedRadius(outer, padding)}>
      <View
        style={[
          styles.card,
          { backgroundColor: colors.surface, borderRadius: outer, padding },
          style,
        ]}
      >
        {children}
      </View>
    </InnerRadiusContext.Provider>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.sm2,
  },
});
