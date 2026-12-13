/**
 * Settings › About › On-device models — what runs on this phone, and proof.
 *
 * One row per model: whether it can run here, whether it is in memory right
 * now (they load on first use and are released when idle), and a self-test
 * that compares the phone's answer with PyTorch's. Nothing runs until the
 * user asks: the four models together are a few hundred MB of memory.
 */

import { useCallback, useEffect, useState } from 'react';
import { StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Button, Card, ListGroup, ListRow, Screen, Text } from '@/components/ui';
import { countGarmentEmbeddings } from '@/db/repositories/embeddings';
import { SettingsGroup } from '@/features/settings/SettingsBlocks';
import { EMBEDDER_ID } from '@/services/embedding';
import { MODELS, TESTS, type ModelId, type SelfTestResult } from '@/services/ml/self-test';
import type { ModelStatus } from '@/services/ml/runtime';
import { spacing } from '@/theme/tokens';

const ORDER: ModelId[] = ['detector', 'embedder', 'textEncoder', 'stylist'];

export default function ModelsScreen() {
  const { t } = useTranslation();
  const [results, setResults] = useState<Partial<Record<ModelId, SelfTestResult>>>({});
  const [running, setRunning] = useState(false);
  const [embedded, setEmbedded] = useState<number | null>(null);
  // Status and memory change as tests run; re-read them after each one.
  const [, setTick] = useState(0);

  useEffect(() => {
    void countGarmentEmbeddings(EMBEDDER_ID).then(setEmbedded);
  }, []);

  const runAll = useCallback(async () => {
    setRunning(true);
    setResults({});
    // One after another: four models loading at once is the memory spike
    // the lazy loading exists to avoid.
    for (const id of ORDER) {
      const result = await TESTS[id]();
      // Freed straight away, so the test never holds more than one model.
      await MODELS[id].release();
      setResults((previous) => ({ ...previous, [id]: result }));
      setTick((n) => n + 1);
    }
    setRunning(false);
  }, []);

  return (
    <Screen scroll underHeader>
      <Text variant="body" tone="muted">
        {t('models.intro')}
      </Text>

      {ORDER.map((id) => (
        <SettingsGroup key={id} label={t(`models.${id}.name`)}>
          <ListGroup>
            <ListRow title={t(`models.${id}.what`)} subtitle={t(`models.${id}.source`)} />
            <ListRow title={t('models.status')} value={statusLabel(MODELS[id].status(), t)} />
            <ListRow
              title={t('models.memory')}
              value={MODELS[id].isLoaded() ? t('models.loaded') : t('models.notLoaded')}
            />
            {results[id] ? <ResultRow result={results[id]} /> : null}
          </ListGroup>
        </SettingsGroup>
      ))}

      {embedded !== null ? (
        <Text variant="caption" tone="muted">
          {t('models.embeddedCount', { count: embedded })}
        </Text>
      ) : null}

      <Card style={styles.card}>
        <Text variant="caption" tone="muted">
          {t('models.testExplain')}
        </Text>
        <Button label={t('models.runTests')} busy={running} fullWidth onPress={() => void runAll()} />
      </Card>
    </Screen>
  );
}

function ResultRow({ result }: { result: SelfTestResult }) {
  const { t } = useTranslation();
  if (!result.ok) {
    return <ListRow title={t('models.failed')} subtitle={result.error} destructive />;
  }
  const score = result.cosine === null ? result.detail : t('models.cosine', { value: result.cosine.toFixed(4) });
  return <ListRow title={t('models.passed')} subtitle={score} value={t('models.ms', { count: result.ms })} />;
}

function statusLabel(status: ModelStatus, t: (key: string) => string): string {
  if (status.available) return t('models.ready');
  return status.reason === 'noNativeModule' ? t('models.noRuntime') : t('models.loadFailed');
}

const styles = StyleSheet.create({
  card: { gap: spacing.sm },
});
