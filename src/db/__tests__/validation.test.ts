/// <reference types="jest" />
import type { ActivityInput, TrackPointInput } from '../types';
import {
  ValidationError,
  isActivityType,
  isValidIsoTimestamp,
  unwrap,
  validateActivity,
  validateDailyStepGoal,
  validateTrackPoint,
} from '../validation';

const validActivity: ActivityInput = {
  type: 'run',
  startedAt: '2026-12-24T08:00:00.000Z',
  endedAt: '2026-12-24T08:30:00.000Z',
  movingTimeSec: 1800,
  distanceM: 5000,
  goalKm: 5,
  avgPaceSecPerKm: 360,
};

const validPoint: TrackPointInput = {
  activityId: 1,
  lat: 37.7749,
  lng: -122.4194,
  altitude: 12.5,
  accuracy: 5,
  timestamp: '2026-12-24T08:00:05.000Z',
};

function errorsOf<T>(r: { ok: true; value: T } | { ok: false; errors: Record<string, string> }) {
  return r.ok ? {} : r.errors;
}

describe('isActivityType', () => {
  it.each(['walk', 'jog', 'run'] as const)('accepts %s', (type) => {
    expect(isActivityType(type)).toBe(true);
  });

  it('rejects unsupported types', () => {
    expect(isActivityType('sprint')).toBe(false);
    expect(isActivityType('')).toBe(false);
    expect(isActivityType(null)).toBe(false);
  });
});

describe('isValidIsoTimestamp', () => {
  it('accepts valid ISO-8601 timestamps', () => {
    expect(isValidIsoTimestamp('2026-12-24T08:00:00.000Z')).toBe(true);
    expect(isValidIsoTimestamp('2026-12-24T08:00:00+02:00')).toBe(true);
  });

  it('rejects non-ISO or invalid timestamps', () => {
    expect(isValidIsoTimestamp('2026-12-24')).toBe(false);
    expect(isValidIsoTimestamp('not-a-date')).toBe(false);
    expect(isValidIsoTimestamp(12345)).toBe(false);
  });
});

describe('validateActivity', () => {
  it('accepts a valid activity and normalises omitted optional fields to null', () => {
    expect(validateActivity(validActivity)).toEqual({ ok: true, value: validActivity });

    const minimal: ActivityInput = {
      type: 'walk',
      startedAt: '2026-12-24T08:00:00.000Z',
      endedAt: '2026-12-24T08:00:00.000Z',
      movingTimeSec: 0,
      distanceM: 0,
    };
    expect(validateActivity(minimal)).toEqual({
      ok: true,
      value: { ...minimal, goalKm: null, avgPaceSecPerKm: null },
    });
  });

  it('rejects invalid type, timestamps, reversed range, and negative/out-of-range metrics', () => {
    const e = errorsOf(
      validateActivity({
        type: 'swim' as ActivityInput['type'],
        startedAt: '2026-12-24T09:00:00.000Z',
        endedAt: '2026-12-24T08:00:00.000Z',
        movingTimeSec: -1,
        distanceM: -10,
        goalKm: 0,
        avgPaceSecPerKm: 0,
      }),
    );
    expect(Object.keys(e).sort()).toEqual([
      'avgPaceSecPerKm',
      'distanceM',
      'endedAt',
      'goalKm',
      'movingTimeSec',
      'type',
    ]);
  });

  it('requires whole seconds for movingTimeSec', () => {
    const e = errorsOf(validateActivity({ ...validActivity, movingTimeSec: 12.5 }));
    expect(e.movingTimeSec).toBe('Moving time (seconds) must be a whole number.');
  });
});

describe('validateTrackPoint', () => {
  it('accepts valid track points and normalises omitted optional fields to null', () => {
    expect(validateTrackPoint(validPoint)).toEqual({ ok: true, value: validPoint });

    const minimal: TrackPointInput = {
      activityId: 2,
      lat: -90,
      lng: 180,
      timestamp: '2026-12-24T08:00:05.000Z',
    };
    expect(validateTrackPoint(minimal)).toEqual({
      ok: true,
      value: { ...minimal, altitude: null, accuracy: null },
    });
  });

  it('rejects invalid activityId, coordinates, negative accuracy, and invalid timestamp', () => {
    const e = errorsOf(
      validateTrackPoint({
        activityId: 0,
        lat: 91,
        lng: -181,
        altitude: NaN,
        accuracy: -1,
        timestamp: 'bad',
      }),
    );
    expect(Object.keys(e).sort()).toEqual([
      'accuracy',
      'activityId',
      'altitude',
      'lat',
      'lng',
      'timestamp',
    ]);
  });
});

describe('unwrap / ValidationError', () => {
  it('returns the value on success', () => {
    expect(unwrap(validateTrackPoint(validPoint))).toEqual(validPoint);
  });

  it('throws a ValidationError carrying the errors map', () => {
    expect.assertions(3);
    try {
      unwrap(validateTrackPoint({ ...validPoint, activityId: 0 }));
    } catch (e) {
      expect(e).toBeInstanceOf(ValidationError);
      expect(e).toBeInstanceOf(Error);
      expect((e as ValidationError).errors).toEqual({
        activityId: 'Activity ID must be a positive whole number.',
      });
    }
  });
});

describe('validateDailyStepGoal', () => {
  it('accepts integers within 1000..100000 inclusive', () => {
    expect(validateDailyStepGoal(1000)).toEqual({ ok: true, value: 1000 });
    expect(validateDailyStepGoal(8000)).toEqual({ ok: true, value: 8000 });
    expect(validateDailyStepGoal(100000)).toEqual({ ok: true, value: 100000 });
  });

  it('rejects out-of-range, fractional, and non-finite step goals', () => {
    expect(errorsOf(validateDailyStepGoal(999))).toEqual({
      dailyStepGoal: 'Daily step goal must be between 1000 and 100000.',
    });
    expect(errorsOf(validateDailyStepGoal(100001))).toEqual({
      dailyStepGoal: 'Daily step goal must be between 1000 and 100000.',
    });
    expect(errorsOf(validateDailyStepGoal(8000.5))).toEqual({
      dailyStepGoal: 'Daily step goal must be a whole number.',
    });
    expect(errorsOf(validateDailyStepGoal(Number.NaN))).toEqual({
      dailyStepGoal: 'Daily step goal is required.',
    });
    expect(errorsOf(validateDailyStepGoal('8000'))).toEqual({
      dailyStepGoal: 'Daily step goal is required.',
    });
  });
});
