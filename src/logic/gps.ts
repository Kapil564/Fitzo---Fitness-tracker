/** Pure GPS geometry, filtering, pace, and goal progress helpers — no React or Expo imports. */

export const DISTANCE_GOALS_KM = [5, 10, 21.1, 42.2] as const;
export const MAX_ACCURACY_METERS = 30;
export const MIN_SEGMENT_METERS = 1.5;
export const MAX_SPEED_MPS = 12;

const EARTH_RADIUS_M = 6_371_000;

function toRadians(deg: number): number {
  return (deg * Math.PI) / 180;
}

/** Great-circle distance in meters between two WGS84 coordinates. */
export function haversineMeters(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number },
): number {
  if (
    !Number.isFinite(a.lat) ||
    !Number.isFinite(a.lng) ||
    !Number.isFinite(b.lat) ||
    !Number.isFinite(b.lng)
  ) {
    return 0;
  }

  const dLat = toRadians(b.lat - a.lat);
  const dLng = toRadians(b.lng - a.lng);
  const lat1 = toRadians(a.lat);
  const lat2 = toRadians(b.lat);

  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);
  const h = sinDLat * sinDLat + Math.cos(lat1) * Math.cos(lat2) * sinDLng * sinDLng;
  const c = 2 * Math.atan2(Math.sqrt(h), Math.sqrt(Math.max(0, 1 - h)));
  return EARTH_RADIUS_M * c;
}

/**
 * Filters noisy GPS fixes:
 * - Rejects points with invalid coordinates/timestamp or missing/inaccurate (`> 30m`) accuracy.
 * - When `prev` is provided, rejects micro-jitter (`< 1.5m`) and impossible speed jumps (`> 12 m/s`)
 *   unless time delta `<= 0`.
 */
export function isAcceptableGpsPoint(
  curr: { lat: number; lng: number; accuracy?: number | null; timestampMs: number },
  prev?: { lat: number; lng: number; timestampMs: number },
): boolean {
  if (
    !Number.isFinite(curr.lat) ||
    !Number.isFinite(curr.lng) ||
    !Number.isFinite(curr.timestampMs) ||
    curr.lat < -90 ||
    curr.lat > 90 ||
    curr.lng < -180 ||
    curr.lng > 180
  ) {
    return false;
  }

  if (
    curr.accuracy == null ||
    !Number.isFinite(curr.accuracy) ||
    curr.accuracy < 0 ||
    curr.accuracy > MAX_ACCURACY_METERS
  ) {
    return false;
  }

  if (!prev) {
    return true;
  }

  if (
    !Number.isFinite(prev.lat) ||
    !Number.isFinite(prev.lng) ||
    !Number.isFinite(prev.timestampMs)
  ) {
    return false;
  }

  const distM = haversineMeters(prev, curr);
  if (distM < MIN_SEGMENT_METERS) {
    return false;
  }

  const dtSec = (curr.timestampMs - prev.timestampMs) / 1000;
  if (dtSec > 0 && distM / dtSec > MAX_SPEED_MPS) {
    return false;
  }

  return true;
}

/** Computes average pace in seconds per kilometer, or `null` if distance or moving time is <= 0. */
export function computeAvgPaceSecPerKm(
  distanceM: number,
  movingTimeSec: number,
): number | null {
  if (
    !Number.isFinite(distanceM) ||
    !Number.isFinite(movingTimeSec) ||
    distanceM <= 0 ||
    movingTimeSec <= 0
  ) {
    return null;
  }
  return movingTimeSec / (distanceM / 1000);
}

/** Computes progress toward an optional distance goal in kilometers, or `null` when no goal is set. */
export function distanceGoalProgress(
  distanceM: number,
  goalKm: number | null,
): { targetM: number; ratio: number; remainingM: number; reached: boolean } | null {
  if (goalKm == null || !Number.isFinite(goalKm) || goalKm <= 0) {
    return null;
  }
  const safeDistanceM = Number.isFinite(distanceM) && distanceM > 0 ? distanceM : 0;
  const targetM = goalKm * 1000;
  const ratio = Math.min(1, Math.max(0, safeDistanceM / targetM));
  const remainingM = Math.max(0, targetM - safeDistanceM);
  const reached = safeDistanceM >= targetM;
  return { targetM, ratio, remainingM, reached };
}
