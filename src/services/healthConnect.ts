import { Platform } from 'react-native';
import {
  SdkAvailabilityStatus,
  aggregateRecord,
  getGrantedPermissions,
  getSdkStatus,
  initialize,
  openHealthConnectSettings,
  requestPermission,
  type Permission,
} from 'react-native-health-connect';

import { isValidDateKey, lastNDays, toLocalDateKey } from '@/src/utils/date';

export type HealthAvailability = 'available' | 'update_required' | 'unavailable';

export type HealthPermissionState = 'unknown' | 'granted' | 'denied';

export type TodayHealthTotals = {
  steps: number;
  distanceM: number;
};

export type DaySteps = {
  date: string;
  steps: number;
};

export type LocalDayTimeRange = {
  operator: 'between';
  startTime: string;
  endTime: string;
};

const REQUIRED_PERMISSIONS: Permission[] = [
  { accessType: 'read', recordType: 'Steps' },
  { accessType: 'read', recordType: 'Distance' },
];

function hasRequiredReadPermissions(
  granted: readonly { accessType: string; recordType: string }[],
): boolean {
  return REQUIRED_PERMISSIONS.every((req) =>
    granted.some(
      (perm) => perm.accessType === req.accessType && perm.recordType === req.recordType,
    ),
  );
}

function sanitizeNonNegative(value: number | undefined | null): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : 0;
}

/**
 * Builds a `between` TimeRangeFilter spanning local midnight to local 23:59:59.999
 * for a `YYYY-MM-DD` local date key.
 */
export function localDayRange(dateKey: string): LocalDayTimeRange {
  if (!isValidDateKey(dateKey)) {
    throw new Error(`Invalid date key: "${dateKey}" (expected YYYY-MM-DD)`);
  }
  const [y, m, d] = dateKey.split('-').map(Number);
  return {
    operator: 'between',
    startTime: new Date(y, m - 1, d, 0, 0, 0, 0).toISOString(),
    endTime: new Date(y, m - 1, d, 23, 59, 59, 999).toISOString(),
  };
}

/** Checks whether Health Connect is available on this device. */
export async function checkHealthAvailability(): Promise<HealthAvailability> {
  if (Platform.OS !== 'android') {
    return 'unavailable';
  }
  const status = await getSdkStatus();
  if (status === SdkAvailabilityStatus.SDK_AVAILABLE) {
    return 'available';
  }
  if (status === SdkAvailabilityStatus.SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED) {
    return 'update_required';
  }
  return 'unavailable';
}

/** Returns true when read permissions for both Steps and Distance are granted. */
export async function hasHealthPermissions(): Promise<boolean> {
  if (Platform.OS !== 'android') {
    return false;
  }
  const initialized = await initialize();
  if (!initialized) {
    return false;
  }
  const granted = await getGrantedPermissions();
  return hasRequiredReadPermissions(granted);
}

/** Requests Health Connect read permissions for Steps and Distance. */
export async function requestHealthPermissions(): Promise<
  Exclude<HealthPermissionState, 'unknown'>
> {
  const availability = await checkHealthAvailability();
  if (availability !== 'available') {
    return 'denied';
  }
  const initialized = await initialize();
  if (!initialized) {
    return 'denied';
  }
  const granted = await requestPermission(REQUIRED_PERMISSIONS);
  return hasRequiredReadPermissions(granted) ? 'granted' : 'denied';
}

/** Fetches aggregated steps and distance (in meters) for a single local day. */
export async function fetchTodayHealth(
  todayKey: string = toLocalDateKey(),
): Promise<TodayHealthTotals> {
  const timeRangeFilter = localDayRange(todayKey);
  const [stepsResult, distanceResult] = await Promise.all([
    aggregateRecord({ recordType: 'Steps', timeRangeFilter }),
    aggregateRecord({ recordType: 'Distance', timeRangeFilter }),
  ]);

  return {
    steps: sanitizeNonNegative(stepsResult?.COUNT_TOTAL),
    distanceM: sanitizeNonNegative(distanceResult?.DISTANCE?.inMeters),
  };
}

/** Fetches aggregated daily step totals for the 7 local days ending at `todayKey`, oldest-first. */
export async function fetchWeekSteps(
  todayKey: string = toLocalDateKey(),
): Promise<DaySteps[]> {
  const dates = lastNDays(7, todayKey);
  return Promise.all(
    dates.map(async (date) => {
      const result = await aggregateRecord({
        recordType: 'Steps',
        timeRangeFilter: localDayRange(date),
      });
      return {
        date,
        steps: sanitizeNonNegative(result?.COUNT_TOTAL),
      };
    }),
  );
}

/** Safely opens Android Health Connect settings when running on Android. */
export function openHealthSettings(): boolean {
  if (Platform.OS !== 'android') {
    return false;
  }
  try {
    openHealthConnectSettings();
    return true;
  } catch {
    return false;
  }
}
