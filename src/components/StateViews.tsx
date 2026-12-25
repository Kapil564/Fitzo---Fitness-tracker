import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { Card } from '@/src/components/Card';
import { PrimaryButton } from '@/src/components/PrimaryButton';
import { ThemedText } from '@/src/components/ThemedText';
import { useTheme } from '@/src/theme';

/** Inline loading indicator with a spoken label. */
export function LoadingView({ label = 'Loading…' }: { label?: string }) {
  const { colors, spacing } = useTheme();
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityState={{ busy: true }}
      style={[styles.center, { padding: spacing.xl, gap: spacing.md }]}>
      <ActivityIndicator size="large" color={colors.primary} />
      <ThemedText variant="muted">{label}</ThemedText>
    </View>
  );
}

export interface ErrorViewProps {
  title?: string;
  message?: string | null;
  onRetry?: () => void;
}

/** Error card with an optional Retry button. */
export function ErrorView({ title = 'Something went wrong', message, onRetry }: ErrorViewProps) {
  const { colors } = useTheme();
  return (
    <Card accessibilityRole="alert">
      <ThemedText variant="subtitle" style={{ color: colors.danger }}>
        {title}
      </ThemedText>
      {message ? <ThemedText variant="muted">{message}</ThemedText> : null}
      {onRetry ? <PrimaryButton label="Retry" onPress={onRetry} /> : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
});
