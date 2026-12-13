/**
 * Settings › Ad controls — what sponsored pieces may use, and which to hide.
 *
 * The interests are derived from the wardrobe, the same signal a personalised
 * placement would use, so the user sees what is actually being matched on.
 * Removing one keeps it out for good.
 *
 * The sponsored pieces listed are the catalogue's real paid placements, and
 * "Hide store" acts at once: that store's sponsored pieces leave the Shop tab.
 * Its ordinary listings stay — the user turned off the ads, not the shop.
 */

import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Button, Card, Chip, ListGroup, ListRow, Screen, Text, ToggleRow } from '@/components/ui';
import { CATEGORIES, tKey, type CategoryId } from '@/constants/taxonomy';
import { listShopItems } from '@/db/repositories/shop';
import type { ShopItem } from '@/db/types';
import { SettingsGroup } from '@/features/settings/SettingsBlocks';
import { usePreferencesStore } from '@/store/preferences-store';
import { useShopStore } from '@/store/shop-store';
import { useToastStore } from '@/store/toast-store';
import { useWholeWardrobe } from '@/store/wardrobe-store';
import { spacing } from '@/theme/tokens';

/** How many of the wardrobe's biggest categories count as interests. */
const INTEREST_COUNT = 4;

export default function AdSettingsScreen() {
  const { t } = useTranslation();
  const ads = usePreferencesStore((state) => state.ads);
  const update = usePreferencesStore((state) => state.update);
  const showToast = useToastStore((state) => state.show);
  const wardrobe = useWholeWardrobe();
  const [sponsored, setSponsored] = useState<ShopItem[]>([]);

  useEffect(() => {
    void listShopItems().then((items) => setSponsored(items.filter((item) => item.isSponsored)));
  }, []);

  // The categories the user owns most of, as interest ids.
  const interests = useMemo(() => {
    const counts = new Map<CategoryId, number>();
    for (const garment of wardrobe) {
      counts.set(garment.category, (counts.get(garment.category) ?? 0) + 1);
    }
    return CATEGORIES.filter((category) => (counts.get(category) ?? 0) > 0)
      .sort((a, b) => (counts.get(b) ?? 0) - (counts.get(a) ?? 0))
      .slice(0, INTEREST_COUNT)
      .map((category) => `category:${category}`)
      .filter((id) => !ads.removedInterests.includes(id));
  }, [wardrobe, ads.removedInterests]);

  const interestLabel = (id: string) => t(tKey.category(id.replace('category:', '') as CategoryId));

  const removeInterest = (id: string) => {
    const previous = ads.removedInterests;
    update('ads', { removedInterests: [...previous, id] });
    showToast({
      message: t('adSettings.interestRemoved', { interest: interestLabel(id) }),
      actionLabel: t('common.undo'),
      onAction: () => update('ads', { removedInterests: previous }),
    });
  };

  const toggleStore = (store: string) => {
    const hidden = ads.hiddenSponsorStores.includes(store);
    update('ads', {
      hiddenSponsorStores: hidden
        ? ads.hiddenSponsorStores.filter((name) => name !== store)
        : [...ads.hiddenSponsorStores, store],
    });
    // Re-query, so the Shop tab reflects it the moment the user goes back.
    void useShopStore.getState().setFilters({});
    showToast({
      message: hidden
        ? t('adSettings.storeShown', { store })
        : t('adSettings.storeHidden', { store }),
    });
  };

  const stores = [...new Set(sponsored.map((item) => item.store))];

  return (
    <Screen scroll underHeader>
      <Text variant="caption" tone="muted">
        {t('adSettings.intro')}
      </Text>

      <SettingsGroup>
        <ListGroup>
          <ToggleRow
            title={t('adSettings.personalised')}
            subtitle={ads.personalised ? t('adSettings.personalisedOn') : t('adSettings.personalisedOff')}
            value={ads.personalised}
            onValueChange={(personalised) => update('ads', { personalised })}
          />
        </ListGroup>
      </SettingsGroup>

      {ads.personalised ? (
        <SettingsGroup label={t('adSettings.interests')} note={t('adSettings.interestsHint')}>
          <Card>
            {interests.length > 0 ? (
              <View style={styles.chips}>
                {interests.map((id) => (
                  <Chip
                    key={id}
                    label={`${interestLabel(id)} ×`}
                    onPress={() => removeInterest(id)}
                  />
                ))}
              </View>
            ) : (
              <Text variant="caption" tone="muted">
                {t('adSettings.noInterests')}
              </Text>
            )}
          </Card>
        </SettingsGroup>
      ) : null}

      {stores.length > 0 ? (
        <SettingsGroup label={t('adSettings.sponsoredStores')} note={t('adSettings.sponsoredStoresHint')}>
          <ListGroup>
            {stores.map((store) => {
              const hidden = ads.hiddenSponsorStores.includes(store);
              const pieces = sponsored.filter((item) => item.store === store);
              return (
                <ListRow
                  key={store}
                  title={store}
                  subtitle={pieces.map((item) => item.name).join(', ')}
                  trailing={
                    <Button
                      compact
                      variant={hidden ? 'secondary' : 'text'}
                      label={hidden ? t('adSettings.hidden') : t('adSettings.hideStore')}
                      accessibilityHint={hidden ? t('adSettings.showAgainHint') : undefined}
                      onPress={() => toggleStore(store)}
                    />
                  }
                />
              );
            })}
          </ListGroup>
        </SettingsGroup>
      ) : null}

      <Text variant="caption" tone="muted" style={styles.footnote}>
        {t('adSettings.plusNote')}
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs2 },
  footnote: { paddingTop: spacing.lg },
});
