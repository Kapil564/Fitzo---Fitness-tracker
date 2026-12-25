import * as Location from 'expo-location';
import { router, type Href } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, AppState, Linking, StyleSheet, View } from 'react-native';

import { Card } from '@/src/components/Card';
import { ChipGroup, type ChipOption } from '@/src/components/fitness/ChipGroup';
import { LiveRouteMap } from '@/src/components/fitness/LiveRouteMap';
import { PrimaryButton } from '@/src/components/PrimaryButton';
import { ProgressBar } from '@/src/components/ProgressBar';
import { Screen } from '@/src/components/Screen';
import { ErrorView } from '@/src/components/StateViews';
import { ThemedText } from '@/src/components/ThemedText';
import { useSQLiteContext } from '@/src/db';
import type { ActivityType } from '@/src/db/types';
import {
  computeAvgPaceSecPerKm,
  DISTANCE_GOALS_KM,
  distanceGoalProgress,
} from '@/src/logic/gps';
import { formatDistanceKm, formatDuration, formatPace } from '@/src/logic/progress';
import {
  requestTrackingPermissions,
  startBackgroundTracking,
  stopTracking,
} from '@/src/services/locationTracking';
import { useRecordStore } from '@/src/store/recordStore';
import { useTheme } from '@/src/theme';

const ACTIVITY_OPTIONS: readonly ChipOption<ActivityType>[] = [
  { label: 'Walk', value: 'walk' },
  { label: 'Jog', value: 'jog' },
  { label: 'Run', value: 'run' },
];

const GOAL_OPTIONS: readonly ChipOption<number | null>[] = [
  { label: 'None', value: null, accessibilityLabel: 'No distance goal' },
  ...DISTANCE_GOALS_KM.map((km) => ({
    label: `${km} km`,
    value: km,
    accessibilityLabel: `${km} kilometer goal`,
  })),
];

export default function RecordScreen() {
  const db = useSQLiteContext();
  const { colors, spacing } = useTheme();

  const phase = useRecordStore((s) => s.phase);
  const activityType = useRecordStore((s) => s.activityType);
  const goalKm = useRecordStore((s) => s.goalKm);
  const movingTimeSec = useRecordStore((s) => s.movingTimeSec);
  const points = useRecordStore((s) => s.points);
  const distanceM = useRecordStore((s) => s.distanceM);
  const permissionState = useRecordStore((s) => s.permissionState);
  const storeError = useRecordStore((s) => s.error);

  const setActivityType = useRecordStore((s) => s.setActivityType);
  const setGoalKm = useRecordStore((s) => s.setGoalKm);
  const setPermissionState = useRecordStore((s) => s.setPermissionState);
  const beginSession = useRecordStore((s) => s.beginSession);
  const pauseSession = useRecordStore((s) => s.pauseSession);
  const resumeSession = useRecordStore((s) => s.resumeSession);
  const tickTimer = useRecordStore((s) => s.tickTimer);
  const finishAndSave = useRecordStore((s) => s.finishAndSave);
  const discardSession = useRecordStore((s) => s.discardSession);

  const watcherRef = useRef<Location.LocationSubscription | null>(null);
  const isMountedRef = useRef(true);
  const [isStarting, setIsStarting] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    if (phase !== 'recording') return;
    tickTimer(Date.now());
    const intervalId = setInterval(() => {
      tickTimer(Date.now());
    }, 1000);
    return () => clearInterval(intervalId);
  }, [phase, tickTimer]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        tickTimer(Date.now());
      }
    });
    return () => subscription.remove();
  }, [tickTimer]);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      const watcher = watcherRef.current;
      watcherRef.current = null;
      void stopTracking(watcher);
    };
  }, []);

  const avgPaceSecPerKm = computeAvgPaceSecPerKm(distanceM, movingTimeSec);
  const goalProgress = useMemo(
    () => distanceGoalProgress(distanceM, goalKm),
    [distanceM, goalKm],
  );

  const hasLocationPermission =
    permissionState === 'granted' || permissionState === 'foreground_only';

  const handleStart = async () => {
    if (isStarting || phase !== 'idle') return;
    setIsStarting(true);
    setLocalError(null);

    try {
      const permission = await requestTrackingPermissions();
      if (!isMountedRef.current) return;
      setPermissionState(permission);

      if (permission === 'denied') {
        return;
      }

      beginSession(Date.now());
      const subscription = await startBackgroundTracking(permission === 'granted');
      if (!isMountedRef.current) {
        await stopTracking(subscription);
        return;
      }
      watcherRef.current = subscription;
    } catch (err) {
      discardSession();
      const existingWatcher = watcherRef.current;
      watcherRef.current = null;
      await stopTracking(existingWatcher);
      if (isMountedRef.current) {
        setLocalError(
          err instanceof Error ? err.message : 'Unable to start GPS location tracking.',
        );
      }
    } finally {
      if (isMountedRef.current) {
        setIsStarting(false);
      }
    }
  };

  const handlePause = () => {
    pauseSession(Date.now());
  };

  const handleResume = () => {
    resumeSession(Date.now());
  };

  const handleStopAndSave = async () => {
    if (phase !== 'recording' && phase !== 'paused') return;
    setLocalError(null);

    try {
      const saved = await finishAndSave(db, Date.now());
      const watcher = watcherRef.current;
      watcherRef.current = null;
      await stopTracking(watcher);
      router.push({
        pathname: '/activity/[id]',
        params: { id: String(saved.id) },
      } as unknown as Href);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Failed to save activity.');
    }
  };

  const handleDiscard = () => {
    Alert.alert(
      'Discard workout?',
      'Your recorded route, distance, and moving time will be lost.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Discard',
          style: 'destructive',
          onPress: () => {
            void (async () => {
              const watcher = watcherRef.current;
              watcherRef.current = null;
              await stopTracking(watcher);
              discardSession();
            })();
          },
        },
      ],
    );
  };

  const displayError = localError ?? storeError;

  return (
    <Screen>
      <View style={{ gap: spacing.xs }}>
        <ThemedText variant="title">Record</ThemedText>
        <ThemedText variant="muted">Track a walk, jog, or run with GPS.</ThemedText>
      </View>

      {permissionState === 'denied' ? (
        <Card accessibilityRole="alert">
          <ThemedText variant="subtitle" style={{ color: colors.danger }}>
            Location permission required
          </ThemedText>
          <ThemedText variant="muted">
            Location access was denied. Enable location permissions in your device settings to
            record GPS routes.
          </ThemedText>
          <PrimaryButton
            label="Open Settings"
            variant="secondary"
            onPress={() => {
              void Linking.openSettings();
            }}
          />
        </Card>
      ) : null}

      {permissionState === 'foreground_only' ? (
        <Card accessibilityRole="alert">
          <ThemedText variant="subtitle" style={{ color: colors.warning }}>
            Background location disabled
          </ThemedText>
          <ThemedText variant="muted">
            Tracking will pause GPS updates if you switch apps or lock your screen. Allow
            background location in Settings for uninterrupted tracking.
          </ThemedText>
          <PrimaryButton
            label="Open Settings"
            variant="secondary"
            onPress={() => {
              void Linking.openSettings();
            }}
          />
        </Card>
      ) : null}

      {displayError ? <ErrorView title="Tracking error" message={displayError} /> : null}

      <LiveRouteMap
        points={points}
        isTracking={phase === 'recording'}
        showsUserLocation={hasLocationPermission}
      />

      <Card title="Live Metrics">
        <View style={[styles.metricsRow, { gap: spacing.md }]}>
          <View style={styles.metricCell}>
            <ThemedText variant="muted">Moving time</ThemedText>
            <ThemedText variant="subtitle">{formatDuration(movingTimeSec)}</ThemedText>
          </View>
          <View style={styles.metricCell}>
            <ThemedText variant="muted">Distance</ThemedText>
            <ThemedText variant="subtitle">{formatDistanceKm(distanceM)}</ThemedText>
          </View>
          <View style={styles.metricCell}>
            <ThemedText variant="muted">Pace</ThemedText>
            <ThemedText variant="subtitle">{formatPace(avgPaceSecPerKm)}</ThemedText>
          </View>
        </View>
      </Card>

      <Card title="Activity Type">
        <ChipGroup
          options={ACTIVITY_OPTIONS}
          value={activityType}
          onChange={setActivityType}
          disabled={phase !== 'idle'}
          accessibilityLabel="Activity type"
        />
      </Card>

      <Card title="Distance Goal">
        <ChipGroup
          options={GOAL_OPTIONS}
          value={goalKm}
          onChange={setGoalKm}
          disabled={phase === 'saving'}
          accessibilityLabel="Distance goal"
        />
        {goalProgress && goalKm != null ? (
          <View style={{ gap: spacing.xs, marginTop: spacing.xs }}>
            <ProgressBar
              progress={goalProgress.ratio}
              color={goalProgress.reached ? colors.success : colors.primary}
              accessibilityLabel={`Distance goal, ${formatDistanceKm(distanceM)} of ${goalKm} kilometers`}
              valueText={
                goalProgress.reached
                  ? 'Goal reached!'
                  : `${formatDistanceKm(goalProgress.remainingM)} remaining`
              }
            />
            <View style={styles.goalStatusRow}>
              <ThemedText variant="muted">
                {formatDistanceKm(distanceM)} / {goalKm} km
              </ThemedText>
              <ThemedText
                variant="muted"
                style={goalProgress.reached ? { color: colors.success, fontWeight: '600' } : undefined}>
                {goalProgress.reached
                  ? 'Goal reached!'
                  : `${formatDistanceKm(goalProgress.remainingM)} left`}
              </ThemedText>
            </View>
          </View>
        ) : null}
      </Card>

      <View style={{ gap: spacing.sm }}>
        {phase === 'idle' ? (
          <PrimaryButton
            label="Start"
            onPress={() => {
              void handleStart();
            }}
            loading={isStarting}
          />
        ) : null}

        {phase === 'recording' ? (
          <View style={[styles.buttonRow, { gap: spacing.sm }]}>
            <PrimaryButton
              label="Pause"
              variant="secondary"
              onPress={handlePause}
              style={styles.flexButton}
            />
            <PrimaryButton
              label="Stop & Save"
              onPress={() => {
                void handleStopAndSave();
              }}
              style={styles.flexButton}
            />
          </View>
        ) : null}

        {phase === 'paused' || phase === 'saving' ? (
          <>
            <View style={[styles.buttonRow, { gap: spacing.sm }]}>
              <PrimaryButton
                label="Resume"
                variant="secondary"
                onPress={handleResume}
                disabled={phase === 'saving'}
                style={styles.flexButton}
              />
              <PrimaryButton
                label="Stop & Save"
                onPress={() => {
                  void handleStopAndSave();
                }}
                loading={phase === 'saving'}
                style={styles.flexButton}
              />
            </View>
            <PrimaryButton
              label="Discard"
              variant="secondary"
              onPress={handleDiscard}
              disabled={phase === 'saving'}
            />
          </>
        ) : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  metricsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  metricCell: {
    flex: 1,
    gap: 2,
  },
  goalStatusRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  buttonRow: {
    flexDirection: 'row',
  },
  flexButton: {
    flex: 1,
  },
});
