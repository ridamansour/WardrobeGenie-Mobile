/**
 * Settings › General — appearance, language, feel, and what shows on home.
 *
 * Every control here writes straight to the preferences store and the whole
 * app follows immediately: theme, accent and density re-render through the
 * theme context, and language re-renders through i18next. The one exception is
 * the left-to-right → right-to-left flip, which React Native reads at launch;
 * when that is pending, the note under the language picker says so.
 */

import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import {
  Card,
  Label,
  ListGroup,
  Screen,
  SectionHeader,
  SegmentedControl,
  Text,
  ToggleRow,
  type SegmentOption,
} from '@/components/ui';
import { AccentPicker } from '@/features/settings/AccentPicker';
import { AccentPreview } from '@/features/settings/AccentPreview';
import { LANGUAGE_LABELS } from '@/i18n/direction';
import { useLanguageSync } from '@/i18n/useLanguageSync';
import {
  usePreferencesStore,
  type HomeSection,
  type LanguagePreference,
  type ThemePreference,
} from '@/store/preferences-store';
import { useTheme } from '@/theme';
import type { Density } from '@/theme/tokens';
import { spacing } from '@/theme/tokens';

/** The home sections the user can turn off, in the order home shows them. */
const HOME_SECTIONS: { id: HomeSection; titleKey: string; hintKey?: string }[] = [
  { id: 'weatherOutfit', titleKey: 'settingsGeneral.sectionWeatherOutfit' },
  {
    id: 'styleTwins',
    titleKey: 'settingsGeneral.sectionStyleTwins',
    hintKey: 'settingsGeneral.sectionStyleTwinsHint',
  },
  {
    id: 'localStores',
    titleKey: 'settingsGeneral.sectionLocalStores',
    hintKey: 'settingsGeneral.sectionLocalStoresHint',
  },
  { id: 'wornThisWeek', titleKey: 'settingsGeneral.sectionWornThisWeek' },
];

export default function SettingsGeneralScreen() {
  const { t } = useTranslation();
  const theme = useTheme();

  const themePreference = usePreferencesStore((state) => state.theme);
  const accent = usePreferencesStore((state) => state.accent);
  const density = usePreferencesStore((state) => state.density);
  const language = usePreferencesStore((state) => state.language);
  const haptics = usePreferencesStore((state) => state.haptics);
  const homeSections = usePreferencesStore((state) => state.homeSections);

  const setTheme = usePreferencesStore((state) => state.setTheme);
  const setAccent = usePreferencesStore((state) => state.setAccent);
  const setDensity = usePreferencesStore((state) => state.setDensity);
  const setLanguage = usePreferencesStore((state) => state.setLanguage);
  const setHaptics = usePreferencesStore((state) => state.setHaptics);
  const setHomeSection = usePreferencesStore((state) => state.setHomeSection);

  const { restartRequired } = useLanguageSync();

  const themeOptions: SegmentOption<ThemePreference>[] = [
    { value: 'system', label: t('settingsGeneral.themeSystem') },
    { value: 'light', label: t('settingsGeneral.themeLight') },
    { value: 'dark', label: t('settingsGeneral.themeDark') },
  ];

  const languageOptions: SegmentOption<LanguagePreference>[] = [
    { value: 'system', label: t('settingsGeneral.languageSystem') },
    { value: 'en', label: LANGUAGE_LABELS.en },
    { value: 'ar', label: LANGUAGE_LABELS.ar },
  ];

  return (
    <Screen scroll underHeader>
      <Label style={styles.groupLabel}>{t('settingsGeneral.appearance')}</Label>
      <Card>
        <SectionHeader
          title={t('settingsGeneral.theme')}
          subtitle={
            themePreference === 'system' ? t('settingsGeneral.themeHintSystem') : undefined
          }
        />
        <SegmentedControl options={themeOptions} value={themePreference} onChange={setTheme} />

        <View style={styles.spacer} />

        <SectionHeader
          title={t('settingsGeneral.accentColour')}
          subtitle={t('settingsGeneral.accentHint')}
        />
        <AccentPicker value={accent} onChange={setAccent} />
        <AccentPreview />
      </Card>

      <ListGroup style={styles.group}>
        <ToggleRow
          title={t('settingsGeneral.compactLayout')}
          subtitle={t('settingsGeneral.compactLayoutHint')}
          value={density === 'compact'}
          onValueChange={(on) => setDensity((on ? 'compact' : 'comfortable') as Density)}
        />
      </ListGroup>

      <Label style={styles.groupLabel}>{t('settingsGeneral.language')}</Label>
      <Card>
        <SectionHeader title={t('settingsGeneral.appLanguage')} />
        <SegmentedControl options={languageOptions} value={language} onChange={setLanguage} />
        <Text variant="caption" tone="muted">
          {t('settingsGeneral.rtlNote')}
        </Text>
        {restartRequired ? (
          // Announced, because the screen looks unchanged after the switch and
          // the user needs to know why.
          <Text
            variant="caption"
            tone="accent"
            accessibilityRole="alert"
            accessibilityLiveRegion="polite"
          >
            {t('settingsGeneral.restartNote')}
          </Text>
        ) : null}
      </Card>

      <Label style={styles.groupLabel}>{t('settingsGeneral.feel')}</Label>
      <ListGroup>
        <ToggleRow
          title={t('settingsGeneral.haptics')}
          subtitle={t('settingsGeneral.hapticsHint')}
          value={haptics}
          onValueChange={setHaptics}
        />
      </ListGroup>

      <Label style={styles.groupLabel}>{t('settingsGeneral.homeSections')}</Label>
      <ListGroup>
        {HOME_SECTIONS.map((section) => (
          <ToggleRow
            key={section.id}
            title={t(section.titleKey)}
            subtitle={section.hintKey ? t(section.hintKey) : undefined}
            value={homeSections[section.id]}
            onValueChange={(on) => setHomeSection(section.id, on)}
          />
        ))}
      </ListGroup>
      <Text variant="caption" tone="muted" style={styles.footnote}>
        {t('settingsGeneral.homeSectionsHint')}
      </Text>

      {/* Proof that density is live: this gap shrinks with compact layout. */}
      <View style={{ height: theme.gap(spacing.xxl) }} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  groupLabel: {
    paddingTop: spacing.xl,
    paddingBottom: spacing.sm,
  },
  group: { marginTop: spacing.md },
  spacer: { height: spacing.sm },
  footnote: { paddingTop: spacing.sm },
});
