import {
  DISTANCE_GOALS_KM,
  MAX_ACCURACY_METERS,
  MAX_SPEED_MPS,
  MIN_SEGMENT_METERS,
  computeAvgPaceSecPerKm,
  distanceGoalProgress,
  haversineMeters,
  isAcceptableGpsPoint,
} from '../gps';

describe('gps constants', () => {
  it('exports expected GPS thresholds and distance goals', () => {
    expect(DISTANCE_GOALS_KM).toEqual([5, 10, 21.1, 42.2]);
    expect(MAX_ACCURACY_METERS).toBe(30);
    expect(MIN_SEGMENT_METERS).toBe(1.5);
    expect(MAX_SPEED_MPS).toBe(12);
  });
});

describe('haversineMeters', () => {
  it('returns 0 for identical coordinates or non-finite inputs', () => {
    expect(haversineMeters({ lat: 37.7749, lng: -122.4194 }, { lat: 37.7749, lng: -122.4194 })).toBe(
      0,
    );
    expect(haversineMeters({ lat: Number.NaN, lng: 0 }, { lat: 0, lng: 0 })).toBe(0);
  });

  it('computes accurate great-circle distance in meters', () => {
    // ~111.195 km per degree of latitude
    const d = haversineMeters({ lat: 0, lng: 0 }, { lat: 1, lng: 0 });
    expect(d).toBeGreaterThan(111_000);
    expect(d).toBeLessThan(111_400);
  });
});

describe('isAcceptableGpsPoint', () => {
  const origin = { lat: 37.7749, lng: -122.4194, accuracy: 8, timestampMs: 1_000_000 };

  it('accepts valid first points within accuracy threshold', () => {
    expect(isAcceptableGpsPoint(origin)).toBe(true);
    expect(isAcceptableGpsPoint({ ...origin, accuracy: 30 })).toBe(true);
    expect(isAcceptableGpsPoint({ ...origin, accuracy: 0 })).toBe(true);
  });

  it('rejects missing, negative, or inaccurate (> 30m) points and invalid coordinates', () => {
    expect(isAcceptableGpsPoint({ ...origin, accuracy: null })).toBe(false);
    expect(isAcceptableGpsPoint({ ...origin, accuracy: undefined })).toBe(false);
    expect(isAcceptableGpsPoint({ ...origin, accuracy: -1 })).toBe(false);
    expect(isAcceptableGpsPoint({ ...origin, accuracy: 30.1 })).toBe(false);
    expect(isAcceptableGpsPoint({ ...origin, lat: 91 })).toBe(false);
    expect(isAcceptableGpsPoint({ ...origin, lng: -181 })).toBe(false);
  });

  it('rejects micro-jitter (< 1.5m) when a previous point exists', () => {
    // ~0.5m north
    const tinyStep = {
      lat: origin.lat + 0.0000045,
      lng: origin.lng,
      accuracy: 5,
      timestampMs: origin.timestampMs + 5000,
    };
    expect(haversineMeters(origin, tinyStep)).toBeLessThan(MIN_SEGMENT_METERS);
    expect(isAcceptableGpsPoint(tinyStep, origin)).toBe(false);
  });

  it('accepts realistic movement (>= 1.5m and <= 12 m/s)', () => {
    // ~11.1m north over 3 seconds (~3.7 m/s)
    const goodStep = {
      lat: origin.lat + 0.0001,
      lng: origin.lng,
      accuracy: 5,
      timestampMs: origin.timestampMs + 3000,
    };
    expect(isAcceptableGpsPoint(goodStep, origin)).toBe(true);
  });

  it('rejects impossible speed jumps (> 12 m/s) when time delta > 0', () => {
    // ~111m north in 2 seconds (~55.6 m/s)
    const teleport = {
      lat: origin.lat + 0.001,
      lng: origin.lng,
      accuracy: 5,
      timestampMs: origin.timestampMs + 2000,
    };
    expect(isAcceptableGpsPoint(teleport, origin)).toBe(false);
  });

  it('does not reject on speed when time delta <= 0 if distance >= 1.5m', () => {
    const sameTimestamp = {
      lat: origin.lat + 0.001,
      lng: origin.lng,
      accuracy: 5,
      timestampMs: origin.timestampMs,
    };
    expect(isAcceptableGpsPoint(sameTimestamp, origin)).toBe(true);
    expect(
      isAcceptableGpsPoint({ ...sameTimestamp, timestampMs: origin.timestampMs - 1000 }, origin),
    ).toBe(true);
  });
});

describe('computeAvgPaceSecPerKm', () => {
  it('computes seconds per kilometer for positive inputs', () => {
    expect(computeAvgPaceSecPerKm(5000, 1800)).toBe(360);
    expect(computeAvgPaceSecPerKm(2500, 750)).toBe(300);
  });

  it('returns null when distance or moving time is <= 0 or non-finite', () => {
    expect(computeAvgPaceSecPerKm(0, 1800)).toBeNull();
    expect(computeAvgPaceSecPerKm(5000, 0)).toBeNull();
    expect(computeAvgPaceSecPerKm(-100, 100)).toBeNull();
    expect(computeAvgPaceSecPerKm(Number.NaN, 100)).toBeNull();
    expect(computeAvgPaceSecPerKm(1000, Infinity)).toBeNull();
  });
});

describe('distanceGoalProgress', () => {
  it('returns null when goalKm is null or non-positive', () => {
    expect(distanceGoalProgress(1000, null)).toBeNull();
    expect(distanceGoalProgress(1000, 0)).toBeNull();
    expect(distanceGoalProgress(1000, -5)).toBeNull();
    expect(distanceGoalProgress(1000, Number.NaN)).toBeNull();
  });

  it('computes target, clamped ratio, remaining meters, and reached flag', () => {
    expect(distanceGoalProgress(2500, 5)).toEqual({
      targetM: 5000,
      ratio: 0.5,
      remainingM: 2500,
      reached: false,
    });
    expect(distanceGoalProgress(5000, 5)).toEqual({
      targetM: 5000,
      ratio: 1,
      remainingM: 0,
      reached: true,
    });
    expect(distanceGoalProgress(6500, 5)).toEqual({
      targetM: 5000,
      ratio: 1,
      remainingM: 0,
      reached: true,
    });
    expect(distanceGoalProgress(-100, 5)).toEqual({
      targetM: 5000,
      ratio: 0,
      remainingM: 5000,
      reached: false,
    });
  });
});
