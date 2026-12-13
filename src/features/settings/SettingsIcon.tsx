/**
 * The settings icons, drawn as the prototype draws them: a line icon on a
 * small tinted square, one tint per group, so the hub reads as four regions
 * at a glance.
 *
 * The paths are the prototype's own. They live here rather than in the
 * component kit's `Icon` because they are only used by Settings.
 */

import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { useTheme } from '@/theme';
import { radius } from '@/theme/tokens';

export const SETTINGS_PATHS = {
  person: 'M12 12a4 4 0 100-8 4 4 0 000 8zM4 21a8 8 0 0116 0',
  card: 'M3 6h18v12H3zM3 10h18',
  sun: 'M12 8a4 4 0 100 8 4 4 0 000-8zM12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2',
  shirt: 'M8 3 3 6l2 4 2-1v12h10V9l2 1 2-4-5-3-2 2.5h-2z',
  tryOn: 'M12 3a2.5 2.5 0 100 5 2.5 2.5 0 000-5zM8 21V11l-3 2M16 21V11l3 2M8 10h8',
  bell: 'M6 16v-5a6 6 0 0112 0v5l2 2H4zM10 20a2 2 0 004 0',
  gauge: 'M4 18a8 8 0 1116 0M12 18l4-6',
  lock: 'M6 11h12v10H6zM8 11V8a4 4 0 018 0v3',
  eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 100 6 3 3 0 000-6z',
  database: 'M4 6c0-2 16-2 16 0v12c0 2-16 2-16 0zM4 6c0 2 16 2 16 0M4 12c0 2 16 2 16 0',
  megaphone: 'M3 10v4h4l6 4V6L7 10zM17 9a4 4 0 010 6',
  help: 'M12 21a9 9 0 100-18 9 9 0 000 18zM9.5 9a2.5 2.5 0 015 0c0 2-2.5 2-2.5 4M12 17h.01',
  info: 'M12 21a9 9 0 100-18 9 9 0 000 18zM12 11v6M12 7h.01',
  sparkle: 'M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z',
  // A chip: the on-device models page.
  chip: 'M7 7h10v10H7zM10 3v4M14 3v4M10 17v4M14 17v4M3 10h4M3 14h4M17 10h4M17 14h4',
  block: 'M12 21a9 9 0 100-18 9 9 0 000 18zM5.6 5.6l12.8 12.8',
} as const;

export type SettingsIconName = keyof typeof SETTINGS_PATHS;

/** The four groups of the hub, each with its own tint. */
export type SettingsTint = 'account' | 'app' | 'safety' | 'support';

/** A line icon on its own, in the given colour. */
export function SettingsGlyph({
  name,
  size = 18,
  color,
  strokeWidth = 1.9,
}: {
  name: SettingsIconName;
  size?: number;
  color: string;
  strokeWidth?: number;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d={SETTINGS_PATHS[name]}
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

/**
 * The tints, light and dark, taken from the prototype's two hub screens. The
 * App group follows the chosen accent, as the prototype's teal does.
 */
function useTint(tint: SettingsTint): { background: string; color: string } {
  const { colors, isDark } = useTheme();
  switch (tint) {
    case 'account':
      return isDark
        ? { background: '#3a2a1c', color: '#f0b27a' }
        : { background: '#fbeee2', color: '#8a4f17' };
    case 'app':
      return { background: colors.accentSoft, color: colors.onAccentSoft };
    case 'safety':
      return isDark
        ? { background: '#232c40', color: '#c7d3f0' }
        : { background: '#dfe6f5', color: '#22315a' };
    case 'support':
      return { background: colors.surfaceSunken, color: colors.ink };
  }
}

/** The 32dp tinted square the hub rows lead with. */
export function SettingsIconTile({ name, tint }: { name: SettingsIconName; tint: SettingsTint }) {
  const { background, color } = useTint(tint);
  return (
    <View style={[styles.tile, { backgroundColor: background }]}>
      <SettingsGlyph name={name} color={color} />
    </View>
  );
}

const styles = StyleSheet.create({
  tile: {
    width: 32,
    height: 32,
    borderRadius: radius.xs,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
});
