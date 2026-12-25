import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { AppState, StyleSheet, View } from 'react-native';

import { Card } from '@/src/components/Card';
import { Screen } from '@/src/components/Screen';
import { ErrorView, LoadingView } from '@/src/components/StateViews';
import { ThemedText } from '@/src/components/ThemedText';
import { HealthStatusCard } from '@/src/components/fitness/HealthStatusCard';
import { WeekStepsChart } from '@/src/components/fitness/WeekStepsChart';
import { useSQLiteContext } from '@/src/db';
import { formatSteps } from '@/src/logic/progress';
import { useHealthStore } from '@/src/store/healthStore';
import { useTheme } from '@/src/theme';

export default function WeekScreen() {
  const db = useSQLiteContext();
  const { spacing } = useTheme();

  const status = useHealthStore((s) => s.status);
  const availability = useHealthStore((s) => s.availability);
  const permissionState = useHealthStore((s) => s.permissionState);
  const weekDays = useHealthStore((s) => s.weekDays);
  const weekTotal = useHealthStore((s) => s.weekTotal);
  const weekAverage = useHealthStore((s) => s.weekAverage);
  const dailyStepGoal = useHealthStore((s) => s.dailyStepGoal);
  const error = useHealthStore((s) => s.error);
  const loadHealthData = useHealthStore((s) => s.loadHealthData);
  const connectAndSync = useHealthStore((s) => s.connectAndSync);

  useFocusEffect(
    useCallback(() => {
      void loadHealthData(db);
      const subscription = AppState.addEventListener('change', (nextState) => {
        if (nextState === 'active') {
          void loadHealthData(db);
        }
      });
      return () => {
        subscription.remove();
      };
    }, [db, loadHealthData]),
  );

  const isHealthConnected = availability === 'available' && permissionState === 'granted';
  const showHealthStatus = !isHealthConnected || weekTotal === 0;

  return (
    <Screen>
      <View style={{ gap: spacing.xs }}>
        <ThemedText variant="title">Week</ThemedText>
        <ThemedText variant="muted">7-day step total, daily average, and trend.</ThemedText>
      </View>

      {status === 'loading' || status === 'idle' ? (
        <LoadingView label="Syncing 7-day step history…" />
      ) : status === 'error' ? (
        <ErrorView
          title="Could not load weekly data"
          message={error}
          onRetry={() => {
            void loadHealthData(db);
          }}
        />
      ) : (
        <>
          <View style={[styles.summaryRow, { gap: spacing.md }]}>
            <Card style={styles.summaryCard}>
              <ThemedText variant="muted">7-Day Total</ThemedText>
              <ThemedText variant="title">{formatSteps(weekTotal)}</ThemedText>
              <ThemedText variant="muted">steps</ThemedText>
            </Card>

            <Card style={styles.summaryCard}>
              <ThemedText variant="muted">Daily Average</ThemedText>
              <ThemedText variant="title">{formatSteps(weekAverage)}</ThemedText>
              <ThemedText variant="muted">steps / day</ThemedText>
            </Card>
          </View>

          <WeekStepsChart days={weekDays} dailyStepGoal={dailyStepGoal} />

          {showHealthStatus ? (
            <HealthStatusCard
              availability={availability}
              permissionState={permissionState}
              hasNoData={isHealthConnected && weekTotal === 0}
              onConnect={() => {
                void connectAndSync(db);
              }}
              onRefresh={() => {
                void loadHealthData(db);
              }}
            />
          ) : null}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  summaryRow: {
    flexDirection: 'row',
  },
  summaryCard: {
    flex: 1,
  },
});
