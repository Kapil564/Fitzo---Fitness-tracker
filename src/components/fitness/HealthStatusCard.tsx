import { StyleSheet, View } from 'react-native';

import { Card } from '@/src/components/Card';
import { PrimaryButton } from '@/src/components/PrimaryButton';
import { ThemedText } from '@/src/components/ThemedText';
import {
  openHealthSettings,
  type HealthAvailability,
  type HealthPermissionState,
} from '@/src/services/healthConnect';
import { useTheme } from '@/src/theme';

export interface HealthStatusCardProps {
  availability: HealthAvailability;
  permissionState: HealthPermissionState;
  /** True when Health Connect is connected but returned 0 steps. */
  hasNoData?: boolean;
  /** True while a connection or sync action is in flight. */
  loading?: boolean;
  /** Triggered when the user taps Connect Health Connect. */
  onConnect?: () => void;
  /** Triggered when the user taps Refresh in the no-data state. */
  onRefresh?: () => void;
}

/** Displays actionable Health Connect availability, permission, or empty-data guidance. */
export function HealthStatusCard({
  availability,
  permissionState,
  hasNoData = false,
  loading = false,
  onConnect,
  onRefresh,
}: HealthStatusCardProps) {
  const { spacing } = useTheme();

  if (availability === 'unavailable') {
    return (
      <Card title="Health Connect Unavailable">
        <ThemedText variant="muted">
          Health Connect is only available on Android devices with Health Connect installed. You can
          still set a daily step goal and record GPS workouts from the Record tab.
        </ThemedText>
      </Card>
    );
  }

  if (availability === 'update_required') {
    return (
      <Card title="Health Connect Update Required">
        <ThemedText variant="muted">
          Health Connect needs to be updated before this app can read your daily steps and distance.
        </ThemedText>
        <View style={[styles.actions, { marginTop: spacing.xs, gap: spacing.sm }]}>
          <PrimaryButton
            label="Open Health Connect"
            onPress={() => {
              openHealthSettings();
            }}
          />
        </View>
      </Card>
    );
  }

  if (permissionState !== 'granted') {
    return (
      <Card title="Connect Health Connect">
        <ThemedText variant="muted">
          Allow read access to Steps and Distance in Health Connect so Today and Week can display
          your daily step goal progress and 7-day activity trends.
        </ThemedText>
        <View style={[styles.actions, { marginTop: spacing.xs, gap: spacing.sm }]}>
          {onConnect ? (
            <PrimaryButton
              label="Connect Health Connect"
              loading={loading}
              onPress={onConnect}
            />
          ) : null}
          {permissionState === 'denied' ? (
            <PrimaryButton
              label="Open Health Connect"
              variant="secondary"
              onPress={() => {
                openHealthSettings();
              }}
            />
          ) : null}
        </View>
      </Card>
    );
  }

  if (hasNoData) {
    return (
      <Card title="No Step Data Yet">
        <ThemedText variant="muted">
          No step data was found in Health Connect for this period. Make sure a fitness or health
          source app (such as Google Fit, Samsung Health, or Fitbit) is connected and syncing
          steps to Health Connect.
        </ThemedText>
        <View style={[styles.actions, { marginTop: spacing.xs, gap: spacing.sm }]}>
          {onRefresh ? (
            <PrimaryButton
              label="Refresh"
              loading={loading}
              onPress={onRefresh}
            />
          ) : null}
          <PrimaryButton
            label="Open Health Connect"
            variant="secondary"
            onPress={() => {
              openHealthSettings();
            }}
          />
        </View>
      </Card>
    );
  }

  return null;
}

const styles = StyleSheet.create({
  actions: {
    width: '100%',
  },
});
