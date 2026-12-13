/**
 * Settings › Personal details & sizes.
 *
 * What recommendations need to know about the body and taste they are dressing:
 * sizes, cut, fit, coverage, budget and what to avoid. Every control writes as
 * it is touched — there is no save button to forget — and the page says so.
 *
 * Nothing here is shown to stores. The recommendation service reads these once
 * it is connected; until then they are kept on this phone.
 */

import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';

import {
  Button,
  Card,
  ChipGroup,
  ListGroup,
  ListRow,
  Screen,
  SegmentedControl,
  Text,
  TextField,
  ToggleRow,
} from '@/components/ui';
import { formatPrice } from '@/features/shop/formatPrice';
import { useDisplayName } from '@/features/profile/useDisplayName';
import { useStyleMix } from '@/features/profile/useStyleMix';
import { Chevron, SettingsGroup } from '@/features/settings/SettingsBlocks';
import { accountKind, renameAccount } from '@/services/firebase/account';
import { currentUser } from '@/services/firebase/auth';
import { useSessionStore } from '@/store/session-store';
import { useToastStore } from '@/store/toast-store';
import { useWholeWardrobe } from '@/store/wardrobe-store';
import { usePreferencesStore } from '@/store/preferences-store';
import {
  AGE_RANGES,
  AVOIDABLE_COLOURS,
  AVOIDABLE_MATERIALS,
  BUDGETS,
  COVERAGES,
  CUTS,
  FITS,
  LENGTH_SIZES,
  SHOE_SIZES,
  SIZE_SYSTEMS,
  TOP_SIZES,
  WAIST_SIZES,
  type ProfileDetails,
} from '@/store/settings-types';
import { spacing } from '@/theme/tokens';

/** The catalogue is priced in shekels, so budgets are too. */
const BUDGET_CURRENCY = 'ILS';

const asOptions = (values: readonly string[]) =>
  values.map((value) => ({ value, label: value }));

export default function SettingsProfileScreen() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const details = usePreferencesStore((state) => state.profileDetails);
  const update = usePreferencesStore((state) => state.update);
  const showToast = useToastStore((state) => state.show);

  const set = (patch: Partial<ProfileDetails>) => update('profileDetails', patch);

  // ── Name ──────────────────────────────────────────────────────────────────
  // Kept in the account when there is one, so it follows the user to another
  // phone; otherwise kept here. Saved when the field is left, not per letter,
  // so an account is not renamed eleven times while a name is typed.
  const displayName = useDisplayName();
  const userId = useSessionStore((state) => state.userId);
  const [name, setName] = useState(displayName ?? '');

  const saveName = async () => {
    const trimmed = name.trim();
    if (trimmed === (displayName ?? '')) return;
    const kind = accountKind(userId ? currentUser() : null);
    if (kind === 'email' && trimmed.length > 0) {
      try {
        await renameAccount(trimmed);
        useSessionStore.getState().setUser({ userId: userId as string, displayName: trimmed });
      } catch {
        showToast({ message: t('settingsProfile.nameFailed'), tone: 'error' });
        return;
      }
    } else {
      set({ name: trimmed.length > 0 ? trimmed : null });
    }
    showToast({ message: t('settingsProfile.nameSaved') });
  };

  // ── Style profile ─────────────────────────────────────────────────────────
  // Read from the wardrobe, as the Profile tab's style card is, so the two
  // never disagree.
  const mix = useStyleMix(useWholeWardrobe());
  const styleSummary = mix.hasData
    ? mix.bands
        .filter((entry) => entry.percent > 0)
        .map((entry) => `${t(`profile.mix${entry.band.charAt(0).toUpperCase()}${entry.band.slice(1)}`)} ${entry.percent}%`)
        .join(' · ')
    : t('settingsProfile.styleEmpty');

  return (
    <Screen scroll underHeader>
      <Text variant="caption" tone="muted">
        {t('settingsProfile.intro')}
      </Text>
      <Button
        variant="text"
        compact
        label={t('settingsProfile.accountLink')}
        onPress={() => router.push('/settings/account')}
        style={styles.link}
      />

      <SettingsGroup label={t('settingsProfile.aboutYou')}>
        <Card style={styles.card}>
          <TextField
            label={t('account.name')}
            value={name}
            onChangeText={setName}
            onEndEditing={() => void saveName()}
            onSubmitEditing={() => void saveName()}
            returnKeyType="done"
            autoCapitalize="words"
            placeholder={t('account.namePlaceholder')}
          />
        </Card>
        <Card style={styles.card}>
          <ChipGroup
            label={t('settingsProfile.ageRange')}
            value={details.ageRange}
            clearable
            onChange={(ageRange) => set({ ageRange })}
            options={AGE_RANGES.map((value) => ({
              value,
              label: value === 'unsaid' ? t('settingsProfile.preferNotToSay') : value,
            }))}
          />
          <Text variant="caption" tone="muted">
            {t('settingsProfile.ageHint')}
          </Text>
        </Card>
        <Card style={styles.card}>
          <Text variant="bodyStrong">{t('settingsProfile.cuts')}</Text>
          <Text variant="caption" tone="muted">
            {t('settingsProfile.cutsHint')}
          </Text>
          <SegmentedControl
            value={details.cut}
            onChange={(cut) => set({ cut })}
            options={CUTS.map((value) => ({ value, label: t(`settingsProfile.cut_${value}`) }))}
          />
        </Card>
      </SettingsGroup>

      <SettingsGroup label={t('settingsProfile.sizes')}>
        <Card style={styles.card}>
          <Text variant="bodyStrong">{t('settingsProfile.sizeSystem')}</Text>
          <SegmentedControl
            value={details.sizeSystem}
            onChange={(sizeSystem) => set({ sizeSystem })}
            options={SIZE_SYSTEMS.map((value) => ({ value, label: value.toUpperCase() }))}
          />
          <ChipGroup
            label={t('settingsProfile.tops')}
            value={details.top}
            clearable
            onChange={(top) => set({ top })}
            options={asOptions(TOP_SIZES)}
          />
          <ChipGroup
            label={t('settingsProfile.waist')}
            value={details.waist}
            clearable
            onChange={(waist) => set({ waist })}
            options={asOptions(WAIST_SIZES)}
          />
          <ChipGroup
            label={t('settingsProfile.length')}
            value={details.length}
            clearable
            onChange={(length) => set({ length })}
            options={asOptions(LENGTH_SIZES)}
          />
          <ChipGroup
            label={t('settingsProfile.shoes')}
            value={details.shoe}
            clearable
            onChange={(shoe) => set({ shoe })}
            options={asOptions(SHOE_SIZES)}
          />
          <Text variant="bodyStrong">{t('settingsProfile.fit')}</Text>
          <SegmentedControl
            value={details.fit}
            onChange={(fit) => set({ fit })}
            options={FITS.map((value) => ({ value, label: t(`settingsProfile.fit_${value}`) }))}
          />
        </Card>
      </SettingsGroup>

      <SettingsGroup label={t('settingsProfile.preferences')}>
        <ListGroup>
          <ListRow
            title={t('settingsProfile.styleProfile')}
            subtitle={styleSummary}
            value={t('common.edit')}
            trailing={<Chevron />}
            onPress={() =>
              showToast({
                message: t('settingsProfile.quizComing'),
                detail: t('settingsProfile.quizComingDetail'),
              })
            }
          />
        </ListGroup>
        <Card style={styles.card}>
          <Text variant="bodyStrong">{t('settingsProfile.coverage')}</Text>
          <Text variant="caption" tone="muted">
            {t('settingsProfile.coverageHint')}
          </Text>
          <SegmentedControl
            value={details.coverage}
            onChange={(coverage) => set({ coverage })}
            options={COVERAGES.map((value) => ({
              value,
              label: t(`settingsProfile.coverage_${value}`),
            }))}
          />
          <ChipGroup
            label={t('settingsProfile.budget')}
            value={String(details.budget)}
            onChange={(value) => set({ budget: value === 'null' || value === null ? null : Number(value) as ProfileDetails['budget'] })}
            options={BUDGETS.map((budget) => ({
              value: String(budget),
              label:
                budget === null
                  ? t('settingsProfile.anyBudget')
                  : t('settingsProfile.upTo', {
                      price: formatPrice(budget, BUDGET_CURRENCY, i18n.language),
                    }),
            }))}
          />
          <ChipGroup
            mode="multi"
            label={t('settingsProfile.avoidColours')}
            value={details.avoidColours}
            onChange={(avoidColours) => set({ avoidColours })}
            options={AVOIDABLE_COLOURS.map((value) => ({
              value,
              label: t(`settingsProfile.colour_${value}`),
            }))}
          />
          <ChipGroup
            mode="multi"
            label={t('settingsProfile.avoidMaterials')}
            value={details.avoidMaterials}
            onChange={(avoidMaterials) => set({ avoidMaterials })}
            options={AVOIDABLE_MATERIALS.map((value) => ({
              value,
              label: t(`materials.${value}`),
            }))}
          />
        </Card>
        <ListGroup>
          <ToggleRow
            title={t('settingsProfile.comfortFirst')}
            subtitle={t('settingsProfile.comfortFirstHint')}
            value={details.comfortFirst}
            onValueChange={(comfortFirst) => set({ comfortFirst })}
          />
          <ToggleRow
            title={t('settingsProfile.avoidRepeats')}
            subtitle={t('settingsProfile.avoidRepeatsHint')}
            value={details.avoidRepeats}
            onValueChange={(avoidRepeats) => set({ avoidRepeats })}
          />
        </ListGroup>
      </SettingsGroup>

      <Text variant="caption" tone="muted" style={styles.footnote}>
        {t('settingsProfile.savesAutomatically')}
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  link: { alignSelf: 'flex-start' },
  card: { gap: spacing.sm2 },
  footnote: { paddingTop: spacing.lg },
});
