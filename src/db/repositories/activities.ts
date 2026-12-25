import type { SQLiteDatabase } from 'expo-sqlite';

import {
  mapActivity,
  mapTrackPoint,
  type Activity,
  type ActivityInput,
  type ActivityRow,
  type TrackPoint,
  type TrackPointInput,
  type TrackPointRow,
} from '../types';
import { unwrap, validateActivity, validateTrackPoint } from '../validation';

const ACTIVITY_COLUMNS =
  'id, type, started_at, ended_at, moving_time_sec, distance_m, goal_km, avg_pace_sec_per_km, created_at';

const POINT_COLUMNS = 'id, activity_id, lat, lng, altitude, accuracy, timestamp';

/**
 * Validates and persists an activity along with all of its GPS track points in
 * a single transaction, returning the saved domain Activity.
 */
export async function saveActivity(
  db: SQLiteDatabase,
  activity: ActivityInput,
  points: readonly Omit<TrackPointInput, 'activityId'>[],
): Promise<Activity> {
  const validActivity = unwrap(validateActivity(activity));
  // Pre-validate all points before opening a write transaction so invalid input fails cleanly.
  const validPoints = points.map((point) => unwrap(validateTrackPoint({ ...point, activityId: 1 })));

  let saved: Activity | null = null;

  await db.withTransactionAsync(async () => {
    const createdAt = new Date().toISOString();
    const insertResult = await db.runAsync(
      `INSERT INTO activities (
        type, started_at, ended_at, moving_time_sec, distance_m, goal_km, avg_pace_sec_per_km, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        validActivity.type,
        validActivity.startedAt,
        validActivity.endedAt,
        validActivity.movingTimeSec,
        validActivity.distanceM,
        validActivity.goalKm ?? null,
        validActivity.avgPaceSecPerKm ?? null,
        createdAt,
      ],
    );

    const activityId = insertResult.lastInsertRowId;
    if (!Number.isInteger(activityId) || activityId < 1) {
      throw new Error('Failed to persist activity: database did not return a valid row ID.');
    }

    for (const point of validPoints) {
      await db.runAsync(
        `INSERT INTO points (
          activity_id, lat, lng, altitude, accuracy, timestamp
        ) VALUES (?, ?, ?, ?, ?, ?)`,
        [
          activityId,
          point.lat,
          point.lng,
          point.altitude ?? null,
          point.accuracy ?? null,
          point.timestamp,
        ],
      );
    }

    saved = {
      id: activityId,
      type: validActivity.type,
      startedAt: validActivity.startedAt,
      endedAt: validActivity.endedAt,
      movingTimeSec: validActivity.movingTimeSec,
      distanceM: validActivity.distanceM,
      goalKm: validActivity.goalKm ?? null,
      avgPaceSecPerKm: validActivity.avgPaceSecPerKm ?? null,
      createdAt,
    };
  });

  if (saved === null) {
    throw new Error('Failed to persist activity.');
  }
  return saved;
}

/** Returns all saved activities ordered newest-first (`started_at DESC, id DESC`). */
export async function listActivities(db: SQLiteDatabase): Promise<Activity[]> {
  const rows = await db.getAllAsync<ActivityRow>(
    `SELECT ${ACTIVITY_COLUMNS} FROM activities ORDER BY started_at DESC, id DESC`,
  );
  return rows.map(mapActivity);
}

/** Loads a single activity and its ordered GPS track points, or `null` if not found. */
export async function getActivityWithPoints(
  db: SQLiteDatabase,
  id: number,
): Promise<{ activity: Activity; points: TrackPoint[] } | null> {
  const activityRow = await db.getFirstAsync<ActivityRow>(
    `SELECT ${ACTIVITY_COLUMNS} FROM activities WHERE id = ?`,
    [id],
  );
  if (activityRow === null) {
    return null;
  }

  const pointRows = await db.getAllAsync<TrackPointRow>(
    `SELECT ${POINT_COLUMNS} FROM points WHERE activity_id = ? ORDER BY timestamp ASC, id ASC`,
    [id],
  );

  return {
    activity: mapActivity(activityRow),
    points: pointRows.map(mapTrackPoint),
  };
}

/** Deletes an activity by ID (associated points cascade via foreign key). */
export async function deleteActivity(db: SQLiteDatabase, id: number): Promise<void> {
  await db.runAsync('DELETE FROM activities WHERE id = ?', [id]);
}

export const activitiesRepo = {
  saveActivity,
  listActivities,
  getActivityWithPoints,
  deleteActivity,
} as const;
