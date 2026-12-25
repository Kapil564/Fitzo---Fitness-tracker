import {
  formatDistanceKm,
  formatDuration,
  formatInteger,
  formatPace,
  formatSteps,
  progressRatio,
} from '../progress';

describe('progressRatio', () => {
  it('returns value / goal within 0..1', () => {
    expect(progressRatio(1000, 2000)).toBe(0.5);
    expect(progressRatio(0, 2000)).toBe(0);
    expect(progressRatio(2000, 2000)).toBe(1);
  });

  it('clamps values above the goal and below zero', () => {
    expect(progressRatio(3000, 2000)).toBe(1);
    expect(progressRatio(-50, 2000)).toBe(0);
  });

  it('returns 0 for a goal of zero or less', () => {
    expect(progressRatio(500, 0)).toBe(0);
    expect(progressRatio(500, -10)).toBe(0);
  });

  it('returns 0 for non-finite inputs', () => {
    expect(progressRatio(Number.NaN, 2000)).toBe(0);
    expect(progressRatio(500, Number.NaN)).toBe(0);
    expect(progressRatio(Infinity, 2000)).toBe(0);
    expect(progressRatio(500, Infinity)).toBe(0);
  });
});

describe('formatInteger', () => {
  it('groups thousands with commas', () => {
    expect(formatInteger(0)).toBe('0');
    expect(formatInteger(999)).toBe('999');
    expect(formatInteger(1000)).toBe('1,000');
    expect(formatInteger(200000)).toBe('200,000');
    expect(formatInteger(1234567)).toBe('1,234,567');
  });

  it('rounds and handles negatives and non-finite values', () => {
    expect(formatInteger(1249.6)).toBe('1,250');
    expect(formatInteger(-1500)).toBe('-1,500');
    expect(formatInteger(Number.NaN)).toBe('0');
  });
});

describe('formatSteps', () => {
  it('formats step counts with separators', () => {
    expect(formatSteps(4200)).toBe('4,200');
    expect(formatSteps(8000)).toBe('8,000');
  });
});

describe('formatDistanceKm', () => {
  it('formats meters into kilometers with two decimals', () => {
    expect(formatDistanceKm(0)).toBe('0.00 km');
    expect(formatDistanceKm(5240)).toBe('5.24 km');
    expect(formatDistanceKm(10000)).toBe('10.00 km');
    expect(formatDistanceKm(21097)).toBe('21.10 km');
  });

  it('handles negative and non-finite inputs', () => {
    expect(formatDistanceKm(-100)).toBe('0.00 km');
    expect(formatDistanceKm(Number.NaN)).toBe('0.00 km');
    expect(formatDistanceKm(Infinity)).toBe('0.00 km');
  });
});

describe('formatDuration', () => {
  it('formats seconds as M:SS under an hour and H:MM:SS at or above an hour', () => {
    expect(formatDuration(0)).toBe('0:00');
    expect(formatDuration(65)).toBe('1:05');
    expect(formatDuration(1935)).toBe('32:15');
    expect(formatDuration(3600)).toBe('1:00:00');
    expect(formatDuration(3912)).toBe('1:05:12');
  });

  it('rounds fractional seconds and handles negative or non-finite values', () => {
    expect(formatDuration(59.6)).toBe('1:00');
    expect(formatDuration(-10)).toBe('0:00');
    expect(formatDuration(Number.NaN)).toBe('0:00');
  });
});

describe('formatPace', () => {
  it('formats pace in M:SS /km', () => {
    expect(formatPace(342)).toBe('5:42 /km');
    expect(formatPace(300)).toBe('5:00 /km');
    expect(formatPace(359.7)).toBe('6:00 /km');
  });

  it('returns placeholder for null, zero, negative, or non-finite pace', () => {
    expect(formatPace(null)).toBe('--:-- /km');
    expect(formatPace(0)).toBe('--:-- /km');
    expect(formatPace(-300)).toBe('--:-- /km');
    expect(formatPace(Number.NaN)).toBe('--:-- /km');
    expect(formatPace(Infinity)).toBe('--:-- /km');
  });
});
