import type { SQLiteDatabase } from 'expo-sqlite';

import { LATEST_SCHEMA_VERSION, MIGRATIONS } from './schema';

/**
 * Brings the database up to LATEST_SCHEMA_VERSION.
 * Used as SQLiteProvider's `onInit`, so it completes before any screen renders.
 *
 * - Connection pragmas (WAL, foreign keys) are applied outside the transaction.
 * - Pending migrations and the `PRAGMA user_version` bump run in one transaction,
 *   so a failure rolls everything back.
 */
export async function runMigrations(db: SQLiteDatabase): Promise<void> {
  await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');

  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  if (row === null) {
    throw new Error('Could not read the database schema version.');
  }
  const current = row.user_version;

  if (current > LATEST_SCHEMA_VERSION) {
    throw new Error(
      `Database schema version ${current} is newer than this app supports (${LATEST_SCHEMA_VERSION}).`,
    );
  }
  if (current === LATEST_SCHEMA_VERSION) {
    return;
  }

  await db.withTransactionAsync(async () => {
    for (let version = current; version < LATEST_SCHEMA_VERSION; version++) {
      await db.execAsync(MIGRATIONS[version]);
    }
    // PRAGMA does not accept bound parameters; the value is a trusted integer constant.
    await db.execAsync(`PRAGMA user_version = ${LATEST_SCHEMA_VERSION}`);
  });
}
