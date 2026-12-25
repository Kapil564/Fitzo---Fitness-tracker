/// <reference types="jest" />
import type { SQLiteDatabase } from 'expo-sqlite';

import { runMigrations } from '../migrations';
import {
  DATABASE_NAME,
  DEFAULT_DAILY_STEP_GOAL,
  LATEST_SCHEMA_VERSION,
  MIGRATION_1,
} from '../schema';

/** Minimal fake that records SQL; enough to test the migration control flow. */
function fakeDb(userVersion: number) {
  const executed: string[] = [];
  let inTransaction = false;
  const txExecuted: string[] = [];
  const db = {
    execAsync: jest.fn(async (sql: string) => {
      executed.push(sql);
      if (inTransaction) txExecuted.push(sql);
    }),
    getFirstAsync: jest.fn(async () => ({ user_version: userVersion })),
    withTransactionAsync: jest.fn(async (task: () => Promise<void>) => {
      inTransaction = true;
      try {
        await task();
      } finally {
        inTransaction = false;
      }
    }),
  };
  return { db: db as unknown as SQLiteDatabase, mock: db, executed, txExecuted };
}

describe('runMigrations', () => {
  it('applies pragmas then migration 1 and bumps user_version inside one transaction', async () => {
    const { db, mock, executed, txExecuted } = fakeDb(0);
    await runMigrations(db);
    expect(executed[0]).toMatch(/journal_mode = WAL/);
    expect(executed[0]).toMatch(/foreign_keys = ON/);
    expect(mock.withTransactionAsync).toHaveBeenCalledTimes(1);
    expect(txExecuted).toEqual([MIGRATION_1, `PRAGMA user_version = ${LATEST_SCHEMA_VERSION}`]);
  });

  it('does nothing beyond pragmas when already up to date', async () => {
    const { db, mock } = fakeDb(LATEST_SCHEMA_VERSION);
    await runMigrations(db);
    expect(mock.withTransactionAsync).not.toHaveBeenCalled();
    expect(mock.execAsync).toHaveBeenCalledTimes(1);
  });

  it('refuses a database newer than the app', async () => {
    const { db } = fakeDb(LATEST_SCHEMA_VERSION + 1);
    await expect(runMigrations(db)).rejects.toThrow(/newer than this app supports/);
  });
});

describe('schema', () => {
  it('uses fitness.db and creates activities, points, and seeded settings tables', () => {
    expect(DATABASE_NAME).toBe('fitness.db');
    expect(DEFAULT_DAILY_STEP_GOAL).toBe(8000);
    expect(MIGRATION_1).toContain('CREATE TABLE IF NOT EXISTS activities (');
    expect(MIGRATION_1).toContain('CREATE TABLE IF NOT EXISTS points (');
    expect(MIGRATION_1).toContain('FOREIGN KEY (activity_id) REFERENCES activities (id) ON DELETE CASCADE');
    expect(MIGRATION_1).toContain(
      'CREATE INDEX IF NOT EXISTS idx_points_activity_timestamp ON points (activity_id, timestamp);',
    );
    expect(MIGRATION_1).toContain('CREATE TABLE IF NOT EXISTS settings (');
    expect(MIGRATION_1).toContain('id INTEGER PRIMARY KEY CHECK (id = 1)');
    expect(MIGRATION_1).toContain('daily_step_goal INTEGER NOT NULL DEFAULT 8000');
    expect(MIGRATION_1).toContain('CHECK (daily_step_goal BETWEEN 1000 AND 100000)');
    expect(MIGRATION_1).toContain('INSERT OR IGNORE INTO settings (id) VALUES (1);');
  });
});
