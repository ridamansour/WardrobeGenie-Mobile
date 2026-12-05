/**
 * An empty state.
 *
 * Treated as onboarding, not as an error: one plain message and one clear
 * action, nothing else. Every tab has one.
 */

import { StyleSheet, View } from 'react-native';

import { spacing } from '@/theme/tokens';
import { Button } from './Button';
import { Text } from './Text';

export type EmptyStateProps = {
  title: string;
  body: string;
  actionLabel?: string;
  onAction?: () => void;
};

export function EmptyState({ title, body, actionLabel, onAction }: EmptyStateProps) {
  return (
    <View style={styles.wrap}>
      <Text variant="title" center accessibilityRole="header">
        {title}
      </Text>
      <Text variant="body" tone="muted" center>
        {body}
      </Text>
      {actionLabel && onAction ? (
        <Button label={actionLabel} onPress={onAction} style={styles.action} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.xl,
  },
  action: {
    marginTop: spacing.sm,
    paddingHorizontal: spacing.xxl,
  },
});
