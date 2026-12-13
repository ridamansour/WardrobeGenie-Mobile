/**
 * Settings › Help & FAQ — searchable answers about the app as it is built.
 *
 * The questions and answers live in the locale files, so they are translated
 * with everything else and a search matches what the user can actually read.
 * Searching opens every match, since a hit hidden behind a closed row is not
 * much of a hit.
 */

import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Card, Icon, Screen, Text, TextField } from '@/components/ui';
import { SettingsGroup } from '@/features/settings/SettingsBlocks';
import { useTheme } from '@/theme';
import { MIN_TOUCH_TARGET, spacing } from '@/theme/tokens';

/** Sections and their question ids; the words are under `help.q_*` / `help.a_*`. */
const SECTIONS: { key: string; ids: string[] }[] = [
  { key: 'outfits', ids: ['score', 'like', 'nomatch'] },
  { key: 'adding', ids: ['photo', 'detect', 'cats'] },
  { key: 'privacy', ids: ['photos', 'wishlist', 'delete'] },
];

export default function HelpScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState<Record<string, boolean>>({ score: true });

  const needle = query.trim().toLowerCase();
  const sections = SECTIONS.map((section) => ({
    ...section,
    ids: section.ids.filter(
      (id) =>
        !needle ||
        `${t(`help.q_${id}`)} ${t(`help.a_${id}`)}`.toLowerCase().includes(needle),
    ),
  })).filter((section) => section.ids.length > 0);

  return (
    <Screen scroll underHeader>
      <TextField
        label={t('help.search')}
        value={query}
        onChangeText={setQuery}
        placeholder={t('help.searchPlaceholder')}
        returnKeyType="search"
      />

      {sections.length === 0 ? (
        <Text variant="caption" tone="muted" style={styles.none}>
          {t('help.noMatch')}
        </Text>
      ) : null}

      {sections.map((section) => (
        <SettingsGroup key={section.key} label={t(`help.section_${section.key}`)}>
          <Card style={styles.card}>
            {section.ids.map((id) => {
              const isOpen = needle.length > 0 || open[id] === true;
              return (
                <View key={id} style={styles.item}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ expanded: isOpen }}
                    onPress={() => setOpen((state) => ({ ...state, [id]: !state[id] }))}
                    style={styles.question}
                  >
                    <Text variant="bodyStrong" style={styles.flex}>
                      {t(`help.q_${id}`)}
                    </Text>
                    <View style={{ transform: [{ rotate: isOpen ? '90deg' : '0deg' }] }}>
                      <Icon name="chevronEnd" size={18} color={colors.inkMuted} />
                    </View>
                  </Pressable>
                  {isOpen ? (
                    <Text variant="body" tone="muted">
                      {t(`help.a_${id}`)}
                    </Text>
                  ) : null}
                </View>
              );
            })}
          </Card>
        </SettingsGroup>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  none: { paddingTop: spacing.lg },
  card: { gap: spacing.xs },
  item: { gap: spacing.xs, paddingBottom: spacing.xs },
  question: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: MIN_TOUCH_TARGET,
  },
});
