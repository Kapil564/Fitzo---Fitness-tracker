/** Pure helpers for daily progress — unit tested, no React or database. */

/** Fraction of `goal` reached, clamped to 0..1. A goal ≤ 0 or any non-finite input gives 0. */
export function progressRatio(value: number, goal: number): number {
  if (!Number.isFinite(value) || !Number.isFinite(goal) || goal <= 0) return 0;
  return Math.min(1, Math.max(0, value / goal));
}

/** Whole number with thousands separators, independent of device locale: 8000 -> "8,000". */
export function formatInteger(n: number): string {
  if (!Number.isFinite(n)) return '0';
  const rounded = Math.round(n);
  const sign = rounded < 0 ? '-' : '';
  return sign + String(Math.abs(rounded)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

/** Step count: 8000 -> "8,000". */
export function formatSteps(n: number): string {
  return formatInteger(n);
}

/** Distance in kilometers with two decimal places: 5240 -> "5.24 km". */
export function formatDistanceKm(meters: number): string {
  if (!Number.isFinite(meters) || meters < 0) return '0.00 km';
  return `${(meters / 1000).toFixed(2)} km`;
}

/** Duration in `M:SS` or `H:MM:SS`: 1935 -> "32:15", 3912 -> "1:05:12". */
export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.round(seconds);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (hours > 0) {
    return `${hours}:${pad(minutes)}:${pad(secs)}`;
  }
  return `${minutes}:${pad(secs)}`;
}

/** Pace in `M:SS /km`, or `"--:-- /km"` when unavailable or non-positive. */
export function formatPace(secPerKm: number | null): string {
  if (secPerKm === null || !Number.isFinite(secPerKm) || secPerKm <= 0) {
    return '--:-- /km';
  }
  const total = Math.round(secPerKm);
  const minutes = Math.floor(total / 60);
  const secs = total % 60;
  return `${minutes}:${String(secs).padStart(2, '0')} /km`;
}
