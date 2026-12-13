/**
 * The frame every screen sits in.
 *
 * Owns the page background, the 20dp screen inset from the guidelines, and the
 * safe-area padding. Screens say what they contain; they never repeat layout
 * chrome.
 */

import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { spacing, TAB_BAR_HEIGHT, useTheme } from '@/theme';

export type ScreenProps = {
  children: ReactNode;
  /** Wraps the content in a ScrollView. Off for screens that manage their own
   *  list, since a FlatList inside a ScrollView loses virtualisation. */
  scroll?: boolean;
  /** Removes the 20dp side inset, for edge-to-edge lists and carousels. */
  bleed?: boolean;
  /** Leaves room for the tab bar. On for tab screens, off inside a modal. */
  withTabBar?: boolean;
  /** Extra bottom room for a pinned primary action. */
  footerHeight?: number;
  /** Sits below a navigator header, which already clears the status bar —
   *  so the top inset must not be added a second time. */
  underHeader?: boolean;
  style?: ViewStyle;
  contentStyle?: ViewStyle;
};

export function Screen({
  children,
  scroll = false,
  bleed = false,
  withTabBar = false,
  footerHeight = 0,
  underHeader = false,
  style,
  contentStyle,
}: ScreenProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();

  const padding: ViewStyle = {
    paddingHorizontal: bleed ? 0 : spacing.xl,
    // The status bar is drawn over the page, so content must start below it.
    // The prototype's 56dp head gap is measured from the top of a frame that
    // has no status bar, which is the inset plus a small breathing space.
    paddingTop: (underHeader ? 0 : insets.top) + spacing.sm,
    paddingBottom:
      (withTabBar ? TAB_BAR_HEIGHT + insets.bottom : insets.bottom) + footerHeight + spacing.lg,
  };

  if (scroll) {
    return (
      <ScrollView
        style={[styles.fill, { backgroundColor: colors.bg }, style]}
        contentContainerStyle={[padding, contentStyle]}
        keyboardShouldPersistTaps="handled"
        // Lets the user scroll content out from under the keyboard without a
        // layout animation fighting them.
        keyboardDismissMode="on-drag"
      >
        {children}
      </ScrollView>
    );
  }

  return (
    <View style={[styles.fill, { backgroundColor: colors.bg }, padding, style, contentStyle]}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
});
