import { useMemo } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { BarChart, type barDataItem } from 'react-native-gifted-charts';

import { Card } from '@/src/components/Card';
import { ThemedText } from '@/src/components/ThemedText';
import { formatSteps } from '@/src/logic/progress';
import type { DaySteps } from '@/src/services/healthConnect';
import { useTheme } from '@/src/theme';
import { fromLocalDateKey, isValidDateKey } from '@/src/utils/date';

const WEEKDAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
const CHART_HEIGHT = 180;
const Y_AXIS_LABEL_WIDTH = 40;

export interface WeekStepsChartProps {
  /** Ordered 7-day step records, oldest first. */
  days: readonly DaySteps[];
  /** Optional daily step goal used to highlight goal-achieving days. */
  dailyStepGoal?: number;
}

function getShortWeekday(dateKey: string): string {
  if (!isValidDateKey(dateKey)) return '';
  return WEEKDAY_NAMES[fromLocalDateKey(dateKey).getDay()] ?? '';
}

function formatAxisSteps(raw: string): string {
  const value = Number(raw);
  if (!Number.isFinite(value)) return raw;
  if (value >= 1000) {
    const k = value / 1000;
    return Number.isInteger(k) ? `${k}k` : `${k.toFixed(1)}k`;
  }
  return String(Math.round(value));
}

/** Responsive 7-day step bar chart using react-native-gifted-charts. */
export function WeekStepsChart({ days, dailyStepGoal }: WeekStepsChartProps) {
  const { colors, spacing, radius } = useTheme();
  const { width: windowWidth } = useWindowDimensions();

  const maxSteps = useMemo(
    () => days.reduce((max, d) => (d.steps > max ? d.steps : max), 0),
    [days],
  );

  const hasData = days.length > 0 && maxSteps > 0;

  const { barData, maxValue, chartWidth, barWidth, barSpacing } = useMemo(() => {
    const outerHorizontalPadding = spacing.lg * 4 + 4;
    const availableCardWidth = Math.max(240, windowWidth - outerHorizontalPadding);
    const plotWidth = Math.max(180, availableCardWidth - Y_AXIS_LABEL_WIDTH);
    const count = Math.max(1, days.length);
    const initialAndEndPadding = 16;
    const slotWidth = Math.max(24, Math.floor((plotWidth - initialAndEndPadding) / count));
    const computedBarWidth = Math.max(14, Math.min(32, Math.floor(slotWidth * 0.56)));
    const computedSpacing = Math.max(8, slotWidth - computedBarWidth);

    const roundedMax = Math.max(1000, Math.ceil(maxSteps / 1000) * 1000);
    const goalThreshold =
      typeof dailyStepGoal === 'number' && dailyStepGoal > 0 ? dailyStepGoal : null;

    const items: barDataItem[] = days.map((day) => {
      const hitGoal = goalThreshold !== null && day.steps >= goalThreshold;
      return {
        value: day.steps,
        label: getShortWeekday(day.date),
        frontColor: hitGoal ? colors.success : colors.primary,
      };
    });

    return {
      barData: items,
      maxValue: roundedMax,
      chartWidth: plotWidth,
      barWidth: computedBarWidth,
      barSpacing: computedSpacing,
    };
  }, [colors.primary, colors.success, dailyStepGoal, days, maxSteps, spacing.lg, windowWidth]);

  const accessibilitySummary = useMemo(() => {
    if (!hasData) return 'Weekly step chart with no recorded steps yet.';
    const parts = days.map((d) => `${getShortWeekday(d.date)} ${formatSteps(d.steps)} steps`);
    return `7-day step breakdown: ${parts.join(', ')}.`;
  }, [days, hasData]);

  return (
    <Card title="Daily Steps">
      {!hasData ? (
        <View
          style={[
            styles.emptyBox,
            {
              borderColor: colors.border,
              borderRadius: radius.sm,
              padding: spacing.lg,
              minHeight: CHART_HEIGHT,
            },
          ]}>
          <ThemedText variant="muted" style={styles.emptyText}>
            No steps recorded in the last 7 days yet. Once a source app syncs to Health Connect,
            your daily bars will appear here.
          </ThemedText>
        </View>
      ) : (
        <View
          accessible
          accessibilityRole="image"
          accessibilityLabel={accessibilitySummary}
          style={styles.chartContainer}>
          <BarChart
            data={barData}
            width={chartWidth}
            parentWidth={chartWidth + Y_AXIS_LABEL_WIDTH}
            height={CHART_HEIGHT}
            maxValue={maxValue}
            noOfSections={4}
            barWidth={barWidth}
            spacing={barSpacing}
            initialSpacing={8}
            endSpacing={8}
            disableScroll
            disablePress
            isAnimated={false}
            roundedTop
            barBorderRadius={4}
            yAxisThickness={0}
            xAxisThickness={1}
            xAxisColor={colors.border}
            rulesColor={colors.border}
            rulesType="dashed"
            yAxisLabelWidth={Y_AXIS_LABEL_WIDTH}
            formatYLabel={formatAxisSteps}
            yAxisTextStyle={{ color: colors.textMuted, fontSize: 11 }}
            xAxisLabelTextStyle={{ color: colors.textMuted, fontSize: 12 }}
          />
        </View>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  chartContainer: {
    width: '100%',
    overflow: 'hidden',
  },
  emptyBox: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderStyle: 'dashed',
  },
  emptyText: {
    textAlign: 'center',
  },
});
