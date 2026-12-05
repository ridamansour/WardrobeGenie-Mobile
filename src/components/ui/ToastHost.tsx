/**
 * Renders the single toast from `toast-store`.
 *
 * Mounted once in the root layout so a toast survives navigation: deleting a
 * garment pops you back to Clothes, and the Undo has to still be there when
 * you land.
 *
 * Announced with `accessibilityLiveRegion` / `accessibilityRole="alert"` so a
 * screen-reader user hears the result and the Undo, rather than only seeing it.
 */

import { useEffect, useState } from 'react';
import { Animated, Easing, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { useToastStore } from '@/store/toast-store';
import { useTheme } from '@/theme';
import { duration, radius, spacing, TAB_BAR_HEIGHT } from '@/theme/tokens';
import { Text } from './Text';

export function ToastHost() {
  const toast = useToastStore((state) => state.toast);
  const runAction = useToastStore((state) => state.runAction);
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();

  // Lazy useState, not useRef: the value is read while rendering (it drives
  // the style below), and a ref read during render is both a lint error and a
  // genuine hazard under the React Compiler.
  const [slide] = useState(() => new Animated.Value(0));

  useEffect(() => {
    Animated.timing(slide, {
      toValue: toast ? 1 : 0,
      duration: duration.normal,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [toast, slide]);

  if (!toast) return null;

  return (
    <Animated.View
      pointerEvents="box-none"
      style={[
        styles.host,
        {
          bottom: TAB_BAR_HEIGHT + insets.bottom + spacing.md,
          opacity: slide,
          transform: [
            { translateY: slide.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) },
          ],
        },
      ]}
    >
      <View
        accessibilityRole="alert"
        accessibilityLiveRegion={toast.tone === 'error' ? 'assertive' : 'polite'}
        style={[
          styles.toast,
          {
            backgroundColor: toast.tone === 'error' ? colors.dangerSoft : colors.surface,
            borderColor: toast.tone === 'error' ? colors.danger : colors.line,
          },
        ]}
      >
        <View style={styles.messages}>
          <Text variant="bodyStrong" numberOfLines={2}>
            {toast.message}
          </Text>
          {toast.detail ? (
            <Text variant="caption" tone="muted" numberOfLines={2}>
              {toast.detail}
            </Text>
          ) : null}
        </View>

        {toast.onAction ? (
          <Pressable
            accessibilityRole="button"
            onPress={runAction}
            hitSlop={8}
            style={({ pressed }) => [styles.action, pressed && styles.pressed]}
          >
            <Text variant="small" tone="accent">
              {toast.actionLabel ?? t('common.undo')}
            </Text>
          </Pressable>
        ) : null}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  host: {
    position: 'absolute',
    start: spacing.lg,
    end: spacing.lg,
  },
  toast: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm2,
    paddingStart: spacing.lg,
    paddingEnd: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOpacity: 0.18,
        shadowRadius: 16,
        shadowOffset: { width: 0, height: 8 },
      },
      android: { elevation: 6 },
      default: {},
    }),
  },
  messages: {
    flex: 1,
    gap: spacing.xxs,
  },
  action: {
    minHeight: 44,
    minWidth: 44,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
  },
  pressed: { opacity: 0.6 },
});
