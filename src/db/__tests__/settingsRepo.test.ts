/// <reference types="jest" />
import type { SQLiteDatabase } from 'expo-sqlite';

import { getDailyStepGoal, setDailyStepGoal, settingsRepo } from '../repositories/settings';
import { DEFAULT_DAILY_STEP_GOAL } from '../schema';
import { ValidationError } from '../validation';

function createMockDb() {
  const mock = {
    getFirstAsync: jest.fn(async () => null),
    runAsync: jest.fn(async () => ({ lastInsertRowId: 1, changes: 1 })),
  };
  return { db: mock as unknown as SQLiteDatabase, mock };
}

describe('settingsRepo', () => {
  it('exposes getDailyStepGoal and setDailyStepGoal on settingsRepo', () => {
    expect(settingsRepo.getDailyStepGoal).toBe(getDailyStepGoal);
    expect(settingsRepo.setDailyStepGoal).toBe(setDailyStepGoal);
  });

  describe('getDailyStepGoal', () => {
    it('returns the persisted daily step goal when present and valid', async () => {
      const { db, mock } = createMockDb();
      mock.getFirstAsync.mockResolvedValueOnce({ daily_step_goal: 12000 } as never);

      const goal = await getDailyStepGoal(db);

      expect(mock.getFirstAsync).toHaveBeenCalledWith(
        'SELECT daily_step_goal FROM settings WHERE id = 1',
      );
      expect(goal).toBe(12000);
    });

    it('falls back to DEFAULT_DAILY_STEP_GOAL when row is missing', async () => {
      const { db, mock } = createMockDb();
      mock.getFirstAsync.mockResolvedValueOnce(null as never);

      await expect(getDailyStepGoal(db)).resolves.toBe(DEFAULT_DAILY_STEP_GOAL);
    });
  });

  describe('setDailyStepGoal', () => {
    it('validates before writing and rejects out-of-range or non-integer goals', async () => {
      const { db, mock } = createMockDb();

      await expect(setDailyStepGoal(db, 500)).rejects.toBeInstanceOf(ValidationError);
      await expect(setDailyStepGoal(db, 100001)).rejects.toBeInstanceOf(ValidationError);
      await expect(setDailyStepGoal(db, 8000.5)).rejects.toBeInstanceOf(ValidationError);
      expect(mock.runAsync).not.toHaveBeenCalled();
    });

    it('upserts id = 1 and returns the saved goal', async () => {
      const { db, mock } = createMockDb();

      const saved = await setDailyStepGoal(db, 10500);

      expect(saved).toBe(10500);
      expect(mock.runAsync).toHaveBeenCalledTimes(1);
      const [sql, params] = mock.runAsync.mock.calls[0] as unknown as [string, unknown[]];
      expect(sql).toContain('INSERT INTO settings');
      expect(sql).toContain('ON CONFLICT(id) DO UPDATE');
      expect(params[0]).toBe(10500);
      expect(typeof params[1]).toBe('string');
    });
  });
});
