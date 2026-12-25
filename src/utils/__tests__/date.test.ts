/// <reference types="jest" />
import {
  addDays,
  daysBetween,
  fromLocalDateKey,
  isValidDateKey,
  lastNDays,
  toLocalDateKey,
} from '../date';

describe('toLocalDateKey', () => {
  it('formats using local date parts with zero padding', () => {
    expect(toLocalDateKey(new Date(2024, 0, 5, 9, 30))).toBe('2024-01-05');
    expect(toLocalDateKey(new Date(2024, 11, 31, 23, 59))).toBe('2024-12-31');
  });

  it('uses the local day just after midnight (not UTC)', () => {
    expect(toLocalDateKey(new Date(2024, 5, 1, 0, 5))).toBe('2024-06-01');
  });

  it('defaults to today', () => {
    const now = new Date();
    expect(toLocalDateKey()).toBe(toLocalDateKey(now));
  });
});

describe('isValidDateKey', () => {
  it.each(['2024-02-29', '2023-12-31', '2000-01-01'])('accepts %s', (k) => {
    expect(isValidDateKey(k)).toBe(true);
  });

  it.each(['2023-02-29', '2024-13-01', '2024-00-10', '2024-04-31', '2024-1-01', 'abc', '', '2024-01-01T00:00'])(
    'rejects %s',
    (k) => {
      expect(isValidDateKey(k)).toBe(false);
    },
  );
});

describe('fromLocalDateKey', () => {
  it('returns local noon', () => {
    const d = fromLocalDateKey('2024-03-10');
    expect(d.getHours()).toBe(12);
    expect(toLocalDateKey(d)).toBe('2024-03-10');
  });

  it('throws on invalid input', () => {
    expect(() => fromLocalDateKey('nope')).toThrow();
  });
});

describe('addDays', () => {
  it('crosses a month boundary', () => {
    expect(addDays('2024-01-31', 1)).toBe('2024-02-01');
    expect(addDays('2024-03-01', -1)).toBe('2024-02-29');
  });

  it('handles a leap day', () => {
    expect(addDays('2024-02-28', 1)).toBe('2024-02-29');
    expect(addDays('2023-02-28', 1)).toBe('2023-03-01');
  });

  it('crosses a year boundary', () => {
    expect(addDays('2024-12-31', 1)).toBe('2025-01-01');
    expect(addDays('2025-01-01', -1)).toBe('2024-12-31');
  });

  it('is identity for 0 and supports large offsets', () => {
    expect(addDays('2024-06-15', 0)).toBe('2024-06-15');
    expect(addDays('2024-01-01', 366)).toBe('2025-01-01');
  });

  it('spans DST-transition months without skipping days', () => {
    expect(addDays('2024-03-09', 2)).toBe('2024-03-11');
    expect(addDays('2024-11-02', 2)).toBe('2024-11-04');
  });
});

describe('daysBetween', () => {
  it('returns b - a in whole days', () => {
    expect(daysBetween('2024-01-01', '2024-01-08')).toBe(7);
    expect(daysBetween('2024-01-08', '2024-01-01')).toBe(-7);
    expect(daysBetween('2024-05-05', '2024-05-05')).toBe(0);
  });

  it('handles month, leap and year boundaries', () => {
    expect(daysBetween('2024-01-31', '2024-02-01')).toBe(1);
    expect(daysBetween('2024-02-28', '2024-03-01')).toBe(2);
    expect(daysBetween('2023-02-28', '2023-03-01')).toBe(1);
    expect(daysBetween('2024-12-31', '2025-01-01')).toBe(1);
    expect(daysBetween('2024-01-01', '2025-01-01')).toBe(366);
  });

  it('is unaffected by DST changes', () => {
    expect(daysBetween('2024-03-01', '2024-04-01')).toBe(31);
    expect(daysBetween('2024-10-15', '2024-11-15')).toBe(31);
  });
});

describe('lastNDays', () => {
  it('returns oldest first, inclusive of endKey', () => {
    expect(lastNDays(3, '2024-03-01')).toEqual(['2024-02-28', '2024-02-29', '2024-03-01']);
  });

  it('crosses a year boundary', () => {
    expect(lastNDays(2, '2025-01-01')).toEqual(['2024-12-31', '2025-01-01']);
  });

  it('returns 7 and 30 day windows', () => {
    const week = lastNDays(7, '2024-06-30');
    expect(week).toHaveLength(7);
    expect(week[0]).toBe('2024-06-24');
    expect(lastNDays(30, '2024-06-30')[0]).toBe('2024-06-01');
  });

  it('returns an empty list for n <= 0', () => {
    expect(lastNDays(0, '2024-06-30')).toEqual([]);
    expect(lastNDays(-2, '2024-06-30')).toEqual([]);
  });

  it('defaults to ending today', () => {
    const days = lastNDays(1);
    expect(days).toEqual([toLocalDateKey()]);
  });
});
