import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import { Card } from '@/src/components/Card';
import { SavedRouteMap } from '@/src/components/fitness/SavedRouteMap';
import { PrimaryButton } from '@/src/components/PrimaryButton';
import { ProgressBar } from '@/src/components/ProgressBar';
import { Screen } from '@/src/components/Screen';
import { ErrorView, LoadingView } from '@/src/components/StateViews';
import { ThemedText } from '@/src/components/ThemedText';
import { useSQLiteContext } from '@/src/db';
import type { ActivityType } from '@/src/db/types';
import { distanceGoalProgress } from '@/src/logic/gps';
import { formatDistanceKm, formatDuration, formatPace } from '@/src/logic/progress';
import { useActivitiesStore } from '@/src/store/activitiesStore';
import { minTouchTarget, useTheme } from '@/src/theme';

const ACTIVITY_LABELS: Record<ActivityType, string> = {
  walk: 'Walk',
  jog: 'Jog',
  run: 'Run',
};

function formatActivityDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

export default function ActivityDetailScreen() {
  const db = useSQLiteContext();
  const { colors, spacing, radius } = useTheme();
  const { id } = useLocalSearchParams<{ id?: string | string[] }>();

  const rawId = Array.isArray(id) ? id[0] : id;
  const numericId = rawId ? Number(rawId) : NaN;
  const isValidId = Number.isInteger(numericId) && numericId > 0;

  const selected = useActivitiesStore((s) => s.selected);
  const status = useActivitiesStore((s) => s.status);
  const error = useActivitiesStore((s) => s.error);
  const loadActivityDetail = useActivitiesStore((s) => s.loadActivityDetail);
  const deleteActivity = useActivitiesStore((s) => s.deleteActivity);
  const clearSelected = useActivitiesStore((s) => s.clearSelected);

  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    if (isValidId) {
      void loadActivityDetail(db, numericId);
    }
    return () => {
      clearSelected();
    };
  }, [db, isValidId, numericId, loadActivityDetail, clearSelected]);

  const activity = selected?.activity ?? null;
  const goalProgress = useMemo(
    () => (activity ? distanceGoalProgress(activity.distanceM, activity.goalKm) : null),
    [activity],
  );

  if (!isValidId) {
    return (
      <Screen edges={['left', 'right', 'bottom']}>
        <ErrorView
          title="Invalid activity"
          message="The requested activity ID is missing or invalid."
        />
        <PrimaryButton
          label="Go Back"
          variant="secondary"
          onPress={() => router.back()}
        />
      </Screen>
    );
  }

  if ((status === 'idle' || status === 'loading') && selected?.activity.id !== numericId) {
    return (
      <Screen edges={['left', 'right', 'bottom']}>
        <LoadingView label="Loading activity…" />
      </Screen>
    );
  }

  if (status === 'error' && !selected) {
    return (
      <Screen edges={['left', 'right', 'bottom']}>
        <ErrorView
          title="Could not load activity"
          message={error}
          onRetry={() => {
            void loadActivityDetail(db, numericId);
          }}
        />
        <PrimaryButton
          label="Go Back"
          variant="secondary"
          onPress={() => router.back()}
        />
      </Screen>
    );
  }

  if (!selected || !activity) {
    return (
      <Screen edges={['left', 'right', 'bottom']}>
        <ErrorView
          title="Activity not found"
          message="This activity could not be found or has already been deleted."
        />
        <PrimaryButton
          label="Go Back"
          variant="secondary"
          onPress={() => router.back()}
        />
      </Screen>
    );
  }

  const handleDeletePress = () => {
    if (isDeleting) return;
    Alert.alert(
      'Delete activity?',
      'This activity and its saved GPS track points will be permanently deleted.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            void (async () => {
              setIsDeleting(true);
              setDeleteError(null);
              try {
                await deleteActivity(db, activity.id);
                router.back();
              } catch (err) {
                setDeleteError(
                  err instanceof Error ? err.message : 'Failed to delete activity.',
                );
                setIsDeleting(false);
              }
            })();
          },
        },
      ],
    );
  };

  const typeLabel = ACTIVITY_LABELS[activity.type] ?? activity.type;

  return (
    <Screen edges={['left', 'right', 'bottom']}>
      <SavedRouteMap points={selected.points} />

      <Card>
        <View style={[styles.headerRow, { gap: spacing.sm }]}>
          <View
            style={[
              styles.typeBadge,
              {
                backgroundColor: colors.primary,
                borderRadius: radius.sm,
                paddingHorizontal: spacing.md,
                paddingVertical: spacing.xs,
              },
            ]}>
            <ThemedText style={[styles.typeBadgeText, { color: colors.onPrimary }]}>
              {typeLabel}
            </ThemedText>
          </View>
          <ThemedText variant="muted">{formatActivityDateTime(activity.startedAt)}</ThemedText>
        </View>
      </Card>

      <Card title="Workout Summary">
        <View style={[styles.metricsRow, { gap: spacing.md }]}>
          <View style={styles.metricCell}>
            <ThemedText variant="muted">Distance</ThemedText>
            <ThemedText variant="subtitle">{formatDistanceKm(activity.distanceM)}</ThemedText>
          </View>
          <View style={styles.metricCell}>
            <ThemedText variant="muted">Moving time</ThemedText>
            <ThemedText variant="subtitle">{formatDuration(activity.movingTimeSec)}</ThemedText>
          </View>
          <View style={styles.metricCell}>
            <ThemedText variant="muted">Average pace</ThemedText>
            <ThemedText variant="subtitle">{formatPace(activity.avgPaceSecPerKm)}</ThemedText>
          </View>
        </View>
      </Card>

      {goalProgress && activity.goalKm != null ? (
        <Card title={`Distance Goal (${activity.goalKm} km)`}>
          <ProgressBar
            progress={goalProgress.ratio}
            color={goalProgress.reached ? colors.success : colors.primary}
            accessibilityLabel={`Distance goal, ${formatDistanceKm(activity.distanceM)} of ${activity.goalKm} kilometers`}
            valueText={
              goalProgress.reached
                ? 'Goal reached!'
                : `${formatDistanceKm(goalProgress.remainingM)} remaining`
            }
          />
          <View style={styles.goalStatusRow}>
            <ThemedText variant="muted">
              {formatDistanceKm(activity.distanceM)} / {activity.goalKm} km
            </ThemedText>
            <ThemedText
              variant="muted"
              style={goalProgress.reached ? { color: colors.success, fontWeight: '600' } : undefined}>
              {goalProgress.reached
                ? 'Goal reached!'
                : `${formatDistanceKm(goalProgress.remainingM)} remaining`}
            </ThemedText>
          </View>
        </Card>
      ) : null}

      {deleteError ? <ErrorView title="Delete failed" message={deleteError} /> : null}

      <Pressable
        onPress={handleDeletePress}
        disabled={isDeleting}
        accessibilityRole="button"
        accessibilityLabel="Delete activity"
        accessibilityState={{ disabled: isDeleting, busy: isDeleting }}
        style={({ pressed }) => [
          styles.deleteButton,
          {
            minHeight: minTouchTarget,
            borderRadius: radius.sm,
            borderColor: colors.danger,
            paddingHorizontal: spacing.lg,
            paddingVertical: spacing.sm,
            opacity: isDeleting ? 0.5 : pressed ? 0.8 : 1,
          },
        ]}>
        <Text style={[styles.deleteLabel, { color: colors.danger }]}>
          {isDeleting ? 'Deleting…' : 'Delete'}
        </Text>
      </Pressable>
    </Screen>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
  },
  typeBadge: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  typeBadgeText: {
    fontSize: 14,
    fontWeight: '600',
  },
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
  deleteButton: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
  },
  deleteLabel: {
    fontSize: 16,
    fontWeight: '600',
  },
});
