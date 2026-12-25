import type { SQLiteDatabase } from 'expo-sqlite';

import { DEFAULT_DAILY_STEP_GOAL } from '../schema';
import type { SettingsRow } from '../types';
import { unwrap, validateDailyStepGoal } from '../validation';

/** Reads the persisted daily step goal, falling back to `DEFAULT_DAILY_STEP_GOAL`. */
export async function getDailyStepGoal(db: SQLiteDatabase): Promise<number> {
  const row = await db.getFirstAsync<Pick<SettingsRow, 'daily_step_goal'>>(
    'SELECT daily_step_goal FROM settings WHERE id = 1',
  );
  if (row === null || !validateDailyStepGoal(row.daily_step_goal).ok) {
    return DEFAULT_DAILY_STEP_GOAL;
  }
  return row.daily_step_goal;
}

/** Validates and upserts the single-row (`id = 1`) daily step goal setting. */
export async function setDailyStepGoal(db: SQLiteDatabase, goal: number): Promise<number> {
  const validGoal = unwrap(validateDailyStepGoal(goal));
  const updatedAt = new Date().toISOString();

  await db.runAsync(
    `INSERT INTO settings (id, daily_step_goal, updated_at)
     VALUES (1, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       daily_step_goal = excluded.daily_step_goal,
       updated_at = excluded.updated_at`,
    [validGoal, updatedAt],
  );

  return validGoal;
}

export const settingsRepo = {
  getDailyStepGoal,
  setDailyStepGoal,
} as const;
