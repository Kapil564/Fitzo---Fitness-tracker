/**
 * SQL schema for the local fitness database.
 *
 * Conventions:
 * - snake_case columns, INTEGER PRIMARY KEY AUTOINCREMENT ids
 * - timestamps (`started_at`, `ended_at`, `created_at`, `timestamp`) are TEXT ISO-8601 strings
 * - CHECK constraints mirror the validators in ./validation.ts
 */

export const DATABASE_NAME = 'fitness.db';

export const DEFAULT_DAILY_STEP_GOAL = 8000;

export const ACTIVITY_TYPES = ['walk', 'jog', 'run'] as const;

/** Migration 1: initial activities, GPS track points, and single-row settings schema. */
export const MIGRATION_1 = `
CREATE TABLE IF NOT EXISTS activities (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  type TEXT NOT NULL CHECK (type IN ('walk', 'jog', 'run')),
  started_at TEXT NOT NULL,
  ended_at TEXT NOT NULL,
  moving_time_sec INTEGER NOT NULL CHECK (moving_time_sec >= 0),
  distance_m REAL NOT NULL CHECK (distance_m >= 0),
  goal_km REAL NULL CHECK (goal_km IS NULL OR goal_km > 0),
  avg_pace_sec_per_km REAL NULL CHECK (avg_pace_sec_per_km IS NULL OR avg_pace_sec_per_km > 0),
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS points (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  activity_id INTEGER NOT NULL,
  lat REAL NOT NULL CHECK (lat >= -90 AND lat <= 90),
  lng REAL NOT NULL CHECK (lng >= -180 AND lng <= 180),
  altitude REAL NULL,
  accuracy REAL NULL CHECK (accuracy IS NULL OR accuracy >= 0),
  timestamp TEXT NOT NULL,
  FOREIGN KEY (activity_id) REFERENCES activities (id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_points_activity_timestamp ON points (activity_id, timestamp);

CREATE TABLE IF NOT EXISTS settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  daily_step_goal INTEGER NOT NULL DEFAULT ${DEFAULT_DAILY_STEP_GOAL} CHECK (daily_step_goal BETWEEN 1000 AND 100000),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
INSERT OR IGNORE INTO settings (id) VALUES (1);
`;

/**
 * Ordered migrations. Index i holds the SQL that upgrades user_version i -> i + 1.
 * Never edit a shipped migration; append a new one instead.
 */
export const MIGRATIONS: readonly string[] = [MIGRATION_1];

export const LATEST_SCHEMA_VERSION = MIGRATIONS.length;
