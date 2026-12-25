import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';

import { useRecordStore } from '@/src/store/recordStore';

export const BACKGROUND_LOCATION_TASK = 'fitness-background-location';

interface BackgroundLocationTaskData {
  locations?: Location.LocationObject[];
}

// Registered at module top-level so iOS/Android can wake the JS runtime in the background.
TaskManager.defineTask<BackgroundLocationTaskData>(
  BACKGROUND_LOCATION_TASK,
  async ({ data, error }) => {
    if (error) {
      console.warn('Background location task error:', error.message);
      return;
    }
    if (data?.locations && data.locations.length > 0) {
      useRecordStore.getState().ingestLocations(data.locations);
    }
  },
);

/** Requests foreground and then background location permissions. */
export async function requestTrackingPermissions(): Promise<
  'granted' | 'foreground_only' | 'denied'
> {
  const fg = await Location.requestForegroundPermissionsAsync();
  if (fg.status !== 'granted') {
    return 'denied';
  }

  const bg = await Location.requestBackgroundPermissionsAsync();
  return bg.status === 'granted' ? 'granted' : 'foreground_only';
}

/**
 * Starts background location updates (when permitted) and a high-frequency foreground
 * watcher for smooth live map updates, returning the foreground subscription.
 */
export async function startBackgroundTracking(
  hasBackgroundPermission: boolean,
): Promise<Location.LocationSubscription> {
  if (hasBackgroundPermission) {
    await Location.startLocationUpdatesAsync(BACKGROUND_LOCATION_TASK, {
      accuracy: Location.Accuracy.High,
      timeInterval: 3000,
      distanceInterval: 5,
      deferredUpdatesInterval: 3000,
      foregroundService: {
        notificationTitle: 'fitzo — Recording Activity',
        notificationBody: 'Tracking your route in the background.',
        notificationColor: '#208AEF',
      },
    });
  }

  try {
    return await Location.watchPositionAsync(
      {
        accuracy: Location.Accuracy.High,
        timeInterval: 2000,
        distanceInterval: 3,
      },
      (loc) => {
        useRecordStore.getState().ingestLocations([loc]);
      },
    );
  } catch (err) {
    if (hasBackgroundPermission) {
      await stopBackgroundTracking();
    }
    throw err;
  }
}

/** Stops background location updates if the task is currently registered. */
export async function stopBackgroundTracking(): Promise<void> {
  const isRegistered = await TaskManager.isTaskRegisteredAsync(BACKGROUND_LOCATION_TASK);
  if (isRegistered) {
    await Location.stopLocationUpdatesAsync(BACKGROUND_LOCATION_TASK);
  }
}

/** Cleans up both the foreground watcher subscription and any active background location task. */
export async function stopTracking(
  watcher?: Location.LocationSubscription | null,
): Promise<void> {
  try {
    watcher?.remove();
  } finally {
    await stopBackgroundTracking();
  }
}
