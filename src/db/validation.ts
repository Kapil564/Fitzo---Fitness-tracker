/**
 * Pure input validators. Each returns either the normalised value or a map of
 * field -> human-readable message. Ranges mirror the CHECK constraints in ./schema.ts.
 */
import { ACTIVITY_TYPES } from './schema';
import type { ActivityInput, ActivityType, TrackPointInput } from './types';

export type ValidationErrors = Record<string, string>;

export type ValidationResult<T> = { ok: true; value: T } | { ok: false; errors: ValidationErrors };

/** Thrown when input fails validation. */
export class ValidationError extends Error {
  readonly errors: ValidationErrors;

  constructor(errors: ValidationErrors) {
    super(Object.values(errors).join(' ') || 'Invalid input.');
    this.name = 'ValidationError';
    this.errors = errors;
    Object.setPrototypeOf(this, ValidationError.prototype);
  }
}

export function isValidationError(e: unknown): e is ValidationError {
  return e instanceof ValidationError;
}

/** Returns the value of a successful result, or throws a ValidationError. */
export function unwrap<T>(result: ValidationResult<T>): T {
  if (!result.ok) throw new ValidationError(result.errors);
  return result.value;
}

// ---------- Limits ----------

export const LIMITS = {
  movingTimeSec: { min: 0, max: 604_800 },
  distanceM: { min: 0, max: 1_000_000 },
  goalKm: { min: 0.1, max: 1_000 },
  avgPaceSecPerKm: { min: 1, max: 36_000 },
  lat: { min: -90, max: 90 },
  lng: { min: -180, max: 180 },
  altitude: { min: -500, max: 10_000 },
  accuracy: { min: 0, max: 10_000 },
  dailyStepGoal: { min: 1_000, max: 100_000 },
} as const;

// ---------- Field helpers ----------

function isFiniteNumber(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v);
}

function checkNumber(
  errors: ValidationErrors,
  field: string,
  label: string,
  value: unknown,
  min: number,
  max: number,
  integer: boolean,
): void {
  if (!isFiniteNumber(value)) {
    errors[field] = `${label} is required.`;
  } else if (integer && !Number.isInteger(value)) {
    errors[field] = `${label} must be a whole number.`;
  } else if (value < min || value > max) {
    errors[field] = `${label} must be between ${min} and ${max}.`;
  }
}

function checkOptionalNumber(
  errors: ValidationErrors,
  field: string,
  label: string,
  value: unknown,
  min: number,
  max: number,
): number | null {
  if (value == null) return null;
  checkNumber(errors, field, label, value, min, max, false);
  return isFiniteNumber(value) ? value : null;
}

function result<T>(errors: ValidationErrors, value: T): ValidationResult<T> {
  return Object.keys(errors).length > 0 ? { ok: false, errors } : { ok: true, value };
}

// ---------- Validators ----------

export function isActivityType(v: unknown): v is ActivityType {
  return typeof v === 'string' && (ACTIVITY_TYPES as readonly string[]).includes(v);
}

const ISO_TIMESTAMP_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;

/** True for non-empty ISO-8601 date-time strings that parse to a valid timestamp. */
export function isValidIsoTimestamp(v: unknown): v is string {
  return typeof v === 'string' && ISO_TIMESTAMP_RE.test(v) && !Number.isNaN(Date.parse(v));
}

export function validateActivity(input: ActivityInput): ValidationResult<ActivityInput> {
  const errors: ValidationErrors = {};

  if (!isActivityType(input.type)) {
    errors.type = 'Choose walk, jog, or run.';
  }

  const validStart = isValidIsoTimestamp(input.startedAt);
  if (!validStart) {
    errors.startedAt = 'Start time must be a valid ISO-8601 timestamp.';
  }

  const validEnd = isValidIsoTimestamp(input.endedAt);
  if (!validEnd) {
    errors.endedAt = 'End time must be a valid ISO-8601 timestamp.';
  } else if (validStart && Date.parse(input.endedAt) < Date.parse(input.startedAt)) {
    errors.endedAt = 'End time must not be before start time.';
  }

  checkNumber(
    errors,
    'movingTimeSec',
    'Moving time (seconds)',
    input.movingTimeSec,
    LIMITS.movingTimeSec.min,
    LIMITS.movingTimeSec.max,
    true,
  );
  checkNumber(
    errors,
    'distanceM',
    'Distance (meters)',
    input.distanceM,
    LIMITS.distanceM.min,
    LIMITS.distanceM.max,
    false,
  );

  const goalKm = checkOptionalNumber(
    errors,
    'goalKm',
    'Goal (km)',
    input.goalKm,
    LIMITS.goalKm.min,
    LIMITS.goalKm.max,
  );
  const avgPaceSecPerKm = checkOptionalNumber(
    errors,
    'avgPaceSecPerKm',
    'Average pace (sec/km)',
    input.avgPaceSecPerKm,
    LIMITS.avgPaceSecPerKm.min,
    LIMITS.avgPaceSecPerKm.max,
  );

  return result(errors, {
    type: input.type,
    startedAt: input.startedAt,
    endedAt: input.endedAt,
    movingTimeSec: input.movingTimeSec,
    distanceM: input.distanceM,
    goalKm,
    avgPaceSecPerKm,
  });
}

export function validateTrackPoint(input: TrackPointInput): ValidationResult<TrackPointInput> {
  const errors: ValidationErrors = {};

  if (!isFiniteNumber(input.activityId) || !Number.isInteger(input.activityId) || input.activityId < 1) {
    errors.activityId = 'Activity ID must be a positive whole number.';
  }

  checkNumber(errors, 'lat', 'Latitude', input.lat, LIMITS.lat.min, LIMITS.lat.max, false);
  checkNumber(errors, 'lng', 'Longitude', input.lng, LIMITS.lng.min, LIMITS.lng.max, false);

  const altitude = checkOptionalNumber(
    errors,
    'altitude',
    'Altitude',
    input.altitude,
    LIMITS.altitude.min,
    LIMITS.altitude.max,
  );
  const accuracy = checkOptionalNumber(
    errors,
    'accuracy',
    'Accuracy',
    input.accuracy,
    LIMITS.accuracy.min,
    LIMITS.accuracy.max,
  );

  if (!isValidIsoTimestamp(input.timestamp)) {
    errors.timestamp = 'Timestamp must be a valid ISO-8601 timestamp.';
  }

  return result(errors, {
    activityId: input.activityId,
    lat: input.lat,
    lng: input.lng,
    altitude,
    accuracy,
    timestamp: input.timestamp,
  });
}

export function validateDailyStepGoal(goal: unknown): ValidationResult<number> {
  const errors: ValidationErrors = {};
  checkNumber(
    errors,
    'dailyStepGoal',
    'Daily step goal',
    goal,
    LIMITS.dailyStepGoal.min,
    LIMITS.dailyStepGoal.max,
    true,
  );
  return result(errors, goal as number);
}
