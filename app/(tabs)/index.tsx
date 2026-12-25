import { router, useFocusEffect, type Href } from 'expo-router';
import { useCallback } from 'react';
import { AppState, Pressable, StyleSheet, Text, View } from 'react-native';

import { Card } from '@/src/components/Card';
import { PrimaryButton } from '@/src/components/PrimaryButton';
import { Screen } from '@/src/components/Screen';
import { ErrorView, LoadingView } from '@/src/components/StateViews';
import { ThemedText } from '@/src/components/ThemedText';
import { HealthStatusCard } from '@/src/components/fitness/HealthStatusCard';
import { StepGoalRing } from '@/src/components/fitness/StepGoalRing';
import { useSQLiteContext } from '@/src/db';
import { formatDistanceKm, formatDuration, formatSteps } from '@/src/logic/progress';
import { useHealthStore } from '@/src/store/healthStore';
import { useRecordStore } from '@/src/store/recordStore';
import { minTouchTarget, useTheme } from '@/src/theme';

const STEP_GOAL_OPTIONS = [5000, 8000, 10000, 12000] as const;

export default function TodayScreen() {
  const db = useSQLiteContext();
  const { colors, spacing, radius } = useTheme();

  const status = useHealthStore((s) => s.status);
  const availability = useHealthStore((s) => s.availability);
  const permissionState = useHealthStore((s) => s.permissionState);
  const todaySteps = useHealthStore((s) => s.todaySteps);
  const todayDistanceM = useHealthStore((s) => s.todayDistanceM);
  const dailyStepGoal = useHealthStore((s) => s.dailyStepGoal);
  const error = useHealthStore((s) => s.error);
  const loadHealthData = useHealthStore((s) => s.loadHealthData);
  const connectAndSync = useHealthStore((s) => s.connectAndSync);
  const updateStepGoal = useHealthStore((s) => s.updateStepGoal);

  const recordPhase = useRecordStore((s) => s.phase);
  const recordActivityType = useRecordStore((s) => s.activityType);
  const recordDistanceM = useRecordStore((s) => s.distanceM);
  const recordMovingTimeSec = useRecordStore((s) => s.movingTimeSec);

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

  const hasActiveRecording = recordPhase === 'recording' || recordPhase === 'paused';
  const showHealthStatus =
    availability !== 'available' || permissionState !== 'granted' || todaySteps === 0;
  const isHealthConnected = availability === 'available' && permissionState === 'granted';

  return (
    <Screen>
      <View style={{ gap: spacing.xs }}>
        <ThemedText variant="title">Today</ThemedText>
        <ThemedText variant="muted">Daily step goal, distance, and quick workout access.</ThemedText>
      </View>

      {status === 'loading' || status === 'idle' ? (
        <LoadingView label="Syncing today's health data…" />
      ) : status === 'error' ? (
        <ErrorView
          title="Could not load health data"
          message={error}
          onRetry={() => {
            void loadHealthData(db);
          }}
        />
      ) : (
        <>
          {showHealthStatus && !isHealthConnected ? (
            <HealthStatusCard
              availability={availability}
              permissionState={permissionState}
              hasNoData={false}
              onConnect={() => {
                void connectAndSync(db);
              }}
              onRefresh={() => {
                void loadHealthData(db);
              }}
            />
          ) : null}

          <Card>
            <View style={{ paddingVertical: spacing.sm }}>
              <StepGoalRing steps={todaySteps} goal={dailyStepGoal} />
            </View>

            <View style={[styles.metricsRow, { gap: spacing.md, marginTop: spacing.sm }]}>
              <View
                style={[
                  styles.metricTile,
                  {
                    backgroundColor: colors.background,
                    borderColor: colors.border,
                    borderRadius: radius.sm,
                    padding: spacing.md,
                  },
                ]}>
                <ThemedText variant="muted">Steps</ThemedText>
                <ThemedText variant="subtitle">{formatSteps(todaySteps)}</ThemedText>
              </View>

              <View
                style={[
                  styles.metricTile,
                  {
                    backgroundColor: colors.background,
                    borderColor: colors.border,
                    borderRadius: radius.sm,
                    padding: spacing.md,
                  },
                ]}>
                <ThemedText variant="muted">Distance</ThemedText>
                <ThemedText variant="subtitle">{formatDistanceKm(todayDistanceM)}</ThemedText>
              </View>
            </View>
          </Card>

          <Card title="Daily Step Goal">
            <View style={[styles.chipsRow, { gap: spacing.sm }]}>
              {STEP_GOAL_OPTIONS.map((goal) => {
                const selected = dailyStepGoal === goal;
                return (
                  <Pressable
                    key={goal}
                    onPress={() => {
                      void updateStepGoal(db, goal);
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={`${formatSteps(goal)} steps daily goal`}
                    accessibilityState={{ selected }}
                    style={({ pressed }) => [
                      styles.chip,
                      {
                        minHeight: minTouchTarget,
                        paddingHorizontal: spacing.md,
                        paddingVertical: spacing.sm,
                        borderRadius: radius.sm,
                        borderColor: selected ? colors.primary : colors.border,
                        backgroundColor: selected ? colors.primary : colors.background,
                        opacity: pressed ? 0.8 : 1,
                      },
                    ]}>
                    <Text
                      style={[
                        styles.chipLabel,
                        { color: selected ? colors.onPrimary : colors.text },
                      ]}>
                      {formatSteps(goal)}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </Card>

          {showHealthStatus && isHealthConnected ? (
            <HealthStatusCard
              availability={availability}
              permissionState={permissionState}
              hasNoData={todaySteps === 0}
              onConnect={() => {
                void connectAndSync(db);
              }}
              onRefresh={() => {
                void loadHealthData(db);
              }}
            />
          ) : null}

          <Card
            title={
              hasActiveRecording
                ? recordPhase === 'paused'
                  ? 'Workout Paused'
                  : 'Workout in Progress'
                : 'Outdoor Workout'
            }>
            {hasActiveRecording ? (
              <ThemedText variant="muted">
                {`${recordActivityType.toUpperCase()} · ${formatDistanceKm(recordDistanceM)} · ${formatDuration(recordMovingTimeSec)}`}
              </ThemedText>
            ) : (
              <ThemedText variant="muted">
                Track a GPS walk, jog, or run with live distance, pace, and route mapping.
              </ThemedText>
            )}
            <PrimaryButton
              label={hasActiveRecording ? 'Resume Workout' : 'Go to Record'}
              variant={hasActiveRecording ? 'primary' : 'secondary'}
              onPress={() => {
                router.push('/(tabs)/record' as Href);
              }}
            />
          </Card>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  metricsRow: {
    flexDirection: 'row',
  },
  metricTile: {
    flex: 1,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 2,
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  chip: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
  },
  chipLabel: {
    fontSize: 15,
    fontWeight: '600',
  },
});
