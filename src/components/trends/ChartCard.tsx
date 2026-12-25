import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Card } from '@/src/components/Card';
import { ThemedText } from '@/src/components/ThemedText';
import { useTheme } from '@/src/theme';

import { CHART_HEIGHT } from './TrendChart';

export interface ChartCardProps {
  title: string;
  /** One-line summary, e.g. "Avg 72 · 5 of 7 days logged". */
  summary: string;
  /** When true, shows `emptyMessage` in place of the chart. */
  empty: boolean;
  emptyMessage?: string;
  children: ReactNode;
}

/** Card with a title, a summary line and a fixed-height chart (or an empty state). */
export function ChartCard({
  title,
  summary,
  empty,
  emptyMessage = 'Not enough activity data yet.',
  children,
}: ChartCardProps) {
  const { colors, spacing, radius } = useTheme();
  return (
    <Card title={title}>
      <ThemedText variant="muted">{summary}</ThemedText>
      {empty ? (
        <View
          style={[
            styles.empty,
            { borderColor: colors.border, borderRadius: radius.sm, padding: spacing.lg, minHeight: CHART_HEIGHT },
          ]}>
          <ThemedText variant="muted" style={styles.emptyText}>
            {emptyMessage}
          </ThemedText>
        </View>
      ) : (
        children
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  empty: { alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderStyle: 'dashed' },
  emptyText: { textAlign: 'center' },
});
