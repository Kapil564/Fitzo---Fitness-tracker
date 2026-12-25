import { router, useFocusEffect, type Href } from 'expo-router';
import { useCallback } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Card } from '@/src/components/Card';
import { PrimaryButton } from '@/src/components/PrimaryButton';
import { ErrorView, LoadingView } from '@/src/components/StateViews';
import { ThemedText } from '@/src/components/ThemedText';
import { useSQLiteContext } from '@/src/db';
import type { Activity, ActivityType } from '@/src/db/types';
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

export default function MapScreen() {
  const db = useSQLiteContext();
  const { colors, spacing, radius } = useTheme();

  const activities = useActivitiesStore((s) => s.activities);
  const status = useActivitiesStore((s) => s.status);
  const error = useActivitiesStore((s) => s.error);
  const loadActivities = useActivitiesStore((s) => s.loadActivities);

  useFocusEffect(
    useCallback(() => {
      void loadActivities(db);
    }, [db, loadActivities]),
  );

  const isInitialLoading = (status === 'idle' || status === 'loading') && activities.length === 0;
  const isErrorOnly = status === 'error' && activities.length === 0;

  return (
    <SafeAreaView
      edges={['top', 'left', 'right']}
      style={[styles.flex, { backgroundColor: colors.background }]}>
      <FlatList
        data={activities}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={{ padding: spacing.lg, gap: spacing.md, flexGrow: 1 }}
        ListHeaderComponent={
          <View style={{ gap: spacing.xs, marginBottom: spacing.xs }}>
            <ThemedText variant="title">Map</ThemedText>
            <ThemedText variant="muted">View saved activity routes and GPS tracks.</ThemedText>
          </View>
        }
        ListEmptyComponent={
          isInitialLoading ? (
            <LoadingView label="Loading saved routes…" />
          ) : isErrorOnly ? (
            <ErrorView
              title="Could not load routes"
              message={error}
              onRetry={() => {
                void loadActivities(db);
              }}
            />
          ) : (
            <Card>
              <ThemedText variant="muted">
                No saved routes yet. Record a walk, jog, or run to see it here.
              </ThemedText>
              <PrimaryButton
                label="Record an Activity"
                onPress={() => {
                  router.push('/(tabs)/record' as Href);
                }}
              />
            </Card>
          )
        }
        renderItem={({ item }: { item: Activity }) => {
          const typeLabel = ACTIVITY_LABELS[item.type] ?? item.type;
          const dateLabel = formatActivityDateTime(item.startedAt);
          const goalReached = item.goalKm != null && item.distanceM >= item.goalKm * 1000;

          return (
            <Pressable
              onPress={() => {
                router.push({
                  pathname: '/activity/[id]',
                  params: { id: String(item.id) },
                } as unknown as Href);
              }}
              accessibilityRole="button"
              accessibilityLabel={`${typeLabel}, ${dateLabel}, ${formatDistanceKm(item.distanceM)}, ${formatDuration(item.movingTimeSec)}`}
              style={({ pressed }) => [
                {
                  minHeight: minTouchTarget,
                  opacity: pressed ? 0.8 : 1,
                },
              ]}>
              <Card>
                <View style={[styles.rowTop, { gap: spacing.sm }]}>
                  <View style={[styles.badgesRow, { gap: spacing.xs }]}>
                    <View
                      style={[
                        styles.badge,
                        {
                          backgroundColor: colors.primary,
                          borderRadius: radius.sm,
                          paddingHorizontal: spacing.sm,
                          paddingVertical: spacing.xs,
                        },
                      ]}>
                      <ThemedText style={[styles.badgeText, { color: colors.onPrimary }]}>
                        {typeLabel}
                      </ThemedText>
                    </View>
                    {item.goalKm != null ? (
                      <View
                        style={[
                          styles.badge,
                          {
                            backgroundColor: colors.background,
                            borderColor: goalReached ? colors.success : colors.border,
                            borderWidth: 1,
                            borderRadius: radius.sm,
                            paddingHorizontal: spacing.sm,
                            paddingVertical: spacing.xs,
                          },
                        ]}>
                        <ThemedText
                          style={[
                            styles.badgeText,
                            { color: goalReached ? colors.success : colors.textMuted },
                          ]}>
                          {goalReached ? `${item.goalKm} km ✓` : `Goal ${item.goalKm} km`}
                        </ThemedText>
                      </View>
                    ) : null}
                  </View>
                  <ThemedText variant="muted" style={styles.dateText}>
                    {dateLabel}
                  </ThemedText>
                </View>

                <View style={[styles.metricsRow, { gap: spacing.md }]}>
                  <View style={styles.metricCell}>
                    <ThemedText variant="muted">Distance</ThemedText>
                    <ThemedText variant="subtitle">{formatDistanceKm(item.distanceM)}</ThemedText>
                  </View>
                  <View style={styles.metricCell}>
                    <ThemedText variant="muted">Moving time</ThemedText>
                    <ThemedText variant="subtitle">{formatDuration(item.movingTimeSec)}</ThemedText>
                  </View>
                  <View style={styles.metricCell}>
                    <ThemedText variant="muted">Pace</ThemedText>
                    <ThemedText variant="subtitle">{formatPace(item.avgPaceSecPerKm)}</ThemedText>
                  </View>
                </View>
              </Card>
            </Pressable>
          );
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  rowTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
  },
  badgesRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  badge: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '600',
  },
  dateText: {
    fontSize: 13,
  },
  metricsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  metricCell: {
    flex: 1,
    gap: 2,
  },
});
