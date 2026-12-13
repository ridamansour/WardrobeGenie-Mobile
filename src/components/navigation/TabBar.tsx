/**
 * The bottom tab bar.
 *
 * Hand-drawn rather than the platform's native bar, because the design calls
 * for an accent-tinted pill behind the active icon and the accent is a user
 * setting — a native bar cannot follow it.
 *
 * Laid out as a plain row, so it mirrors itself in Arabic with no conditional.
 */

import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { Pressable, StyleSheet, View } from 'react-native';

import { Icon, type IconName } from '@/components/ui/Icon';
import { Text } from '@/components/ui/Text';
import { useTheme } from '@/theme';
import { spacing, TAB_BAR_HEIGHT } from '@/theme/tokens';

/** Route name → icon. Keys must match the files in `src/app/(tabs)`. */
const TAB_ICONS: Record<string, IconName> = {
  index: 'genie',
  outfits: 'outfits',
  clothes: 'clothes',
  shop: 'shop',
  profile: 'profile',
};

/**
 * `insets` comes from the navigator rather than `useSafeAreaInsets`, because the
 * navigator already accounts for the keyboard and for a bar that is hidden.
 */
export function TabBar({ state, descriptors, emitter, navigateToTab, insets }: BottomTabBarProps) {
  const { colors } = useTheme();

  return (
    <View
      accessibilityRole="tablist"
      style={[
        styles.bar,
        {
          height: TAB_BAR_HEIGHT + insets.bottom,
          paddingBottom: insets.bottom,
          backgroundColor: colors.surface,
          borderTopColor: colors.line,
        },
      ]}
    >
      {state.routes.map((route, index) => {
        const { options } = descriptors[route.key];
        const focused = state.index === index;
        const label = options.title ?? route.name;

        // A screen can listen for `tabPress` and call `preventDefault()` — for
        // instance to keep an unsaved form open — so the event goes out first
        // and navigation only follows if nothing cancelled it.
        const onPress = () => {
          const event = emitter.emit({
            type: 'tabPress',
            target: route.key,
            canPreventDefault: true,
          });

          if (!focused && !event.defaultPrevented) {
            navigateToTab(route.key);
          }
        };

        const onLongPress = () => {
          emitter.emit({ type: 'tabLongPress', target: route.key });
        };

        return (
          <Pressable
            key={route.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: focused }}
            accessibilityLabel={label}
            onPress={onPress}
            onLongPress={onLongPress}
            style={styles.tab}
          >
            <View style={styles.iconPill}>
              {/* The pill is its own view, mounted when the tab becomes active,
                  rather than a background colour switched on an existing view:
                  Android dropped the corner radius when the colour was added
                  later, so after a tab change the pill came back as a square.
                  A freshly mounted view always gets its radius, as the tab
                  focused at launch did. */}
              {focused ? (
                <View
                  pointerEvents="none"
                  style={[styles.pill, { backgroundColor: colors.accentSoft }]}
                />
              ) : null}
              <Icon
                name={TAB_ICONS[route.name] ?? 'genie'}
                color={focused ? colors.onAccentSoft : colors.inkMuted}
                strokeWidth={focused ? 2 : 1.8}
              />
            </View>
            <Text
              variant="tab"
              tone="inherit"
              numberOfLines={1}
              style={{ color: focused ? colors.accentDeep : colors.inkMuted }}
            >
              {label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: spacing.sm,
    paddingHorizontal: spacing.xs,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    gap: spacing.xs,
  },
  iconPill: {
    width: 52,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pill: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    // Exactly half the height rather than `radius.pill`: Android drew the
    // 999 radius as a square on the tab that is focused at launch.
    borderRadius: 15,
    overflow: 'hidden',
  },
});
