/// <reference types="jest" />
import type { SQLiteDatabase } from 'expo-sqlite';

import {
  activitiesRepo,
  deleteActivity,
  getActivityWithPoints,
  listActivities,
  saveActivity,
} from '../repositories/activities';
import type { ActivityInput, ActivityRow, TrackPointInput, TrackPointRow } from '../types';
import { ValidationError } from '../validation';

function createMockDb() {
  const mock = {
    runAsync: jest.fn(async (_sql: string, _params?: unknown[]) => ({
      lastInsertRowId: 42,
      changes: 1,
    })),
    getAllAsync: jest.fn(async (_sql: string, _params?: unknown[]): Promise<unknown[]> => []),
    getFirstAsync: jest.fn(async (_sql: string, _params?: unknown[]): Promise<unknown | null> => null),
    withTransactionAsync: jest.fn(async (task: () => Promise<void>) => {
      await task();
    }),
  };
  return { db: mock as unknown as SQLiteDatabase, mock };
}

const sampleActivity: ActivityInput = {
  type: 'run',
  startedAt: '2026-12-25T07:00:00.000Z',
  endedAt: '2026-12-25T07:30:00.000Z',
  movingTimeSec: 1800,
  distanceM: 5200,
  goalKm: 5,
  avgPaceSecPerKm: 346.15,
};

const samplePoints: readonly Omit<TrackPointInput, 'activityId'>[] = [
  {
    lat: 37.7749,
    lng: -122.4194,
    altitude: 10,
    accuracy: 4.5,
    timestamp: '2026-12-25T07:00:00.000Z',
  },
  {
    lat: 37.7755,
    lng: -122.419,
    timestamp: '2026-12-25T07:00:10.000Z',
  },
];

describe('activitiesRepo', () => {
  it('exposes all repository methods on activitiesRepo', () => {
    expect(activitiesRepo.saveActivity).toBe(saveActivity);
    expect(activitiesRepo.listActivities).toBe(listActivities);
    expect(activitiesRepo.getActivityWithPoints).toBe(getActivityWithPoints);
    expect(activitiesRepo.deleteActivity).toBe(deleteActivity);
  });

  describe('saveActivity', () => {
    it('validates activity and points before starting a transaction', async () => {
      const { db, mock } = createMockDb();

      await expect(
        saveActivity(db, { ...sampleActivity, movingTimeSec: -5 }, samplePoints),
      ).rejects.toBeInstanceOf(ValidationError);

      await expect(
        saveActivity(db, sampleActivity, [
          ...samplePoints,
          { lat: 95, lng: 0, timestamp: '2026-12-25T07:00:20.000Z' },
        ]),
      ).rejects.toBeInstanceOf(ValidationError);

      expect(mock.withTransactionAsync).not.toHaveBeenCalled();
      expect(mock.runAsync).not.toHaveBeenCalled();
    });

    it('inserts activity and points inside a transaction and returns the saved Activity', async () => {
      const { db, mock } = createMockDb();

      const saved = await saveActivity(db, sampleActivity, samplePoints);

      expect(mock.withTransactionAsync).toHaveBeenCalledTimes(1);
      expect(mock.runAsync).toHaveBeenCalledTimes(3);

      const [activitySql, activityParams] = mock.runAsync.mock.calls[0];
      expect(activitySql).toContain('INSERT INTO activities');
      expect((activityParams as unknown[]).slice(0, 7)).toEqual([
        'run',
        sampleActivity.startedAt,
        sampleActivity.endedAt,
        1800,
        5200,
        5,
        346.15,
      ]);
      expect(typeof (activityParams as unknown[])[7]).toBe('string');

      const [point1Sql, point1Params] = mock.runAsync.mock.calls[1];
      expect(point1Sql).toContain('INSERT INTO points');
      expect(point1Params).toEqual([
        42,
        37.7749,
        -122.4194,
        10,
        4.5,
        '2026-12-25T07:00:00.000Z',
      ]);

      const [, point2Params] = mock.runAsync.mock.calls[2];
      expect(point2Params).toEqual([
        42,
        37.7755,
        -122.419,
        null,
        null,
        '2026-12-25T07:00:10.000Z',
      ]);

      expect(saved).toEqual({
        id: 42,
        type: 'run',
        startedAt: sampleActivity.startedAt,
        endedAt: sampleActivity.endedAt,
        movingTimeSec: 1800,
        distanceM: 5200,
        goalKm: 5,
        avgPaceSecPerKm: 346.15,
        createdAt: (activityParams as unknown[])[7],
      });
    });

    it('normalises omitted optional activity fields to null', async () => {
      const { db } = createMockDb();
      const saved = await saveActivity(
        db,
        {
          type: 'walk',
          startedAt: '2026-12-25T08:00:00.000Z',
          endedAt: '2026-12-25T08:10:00.000Z',
          movingTimeSec: 600,
          distanceM: 800,
        },
        [],
      );
      expect(saved.goalKm).toBeNull();
      expect(saved.avgPaceSecPerKm).toBeNull();
    });
  });

  describe('listActivities', () => {
    it('queries activities ordered by started_at DESC, id DESC and maps rows', async () => {
      const { db, mock } = createMockDb();
      const rows: ActivityRow[] = [
        {
          id: 2,
          type: 'jog',
          started_at: '2026-12-25T09:00:00.000Z',
          ended_at: '2026-12-25T09:20:00.000Z',
          moving_time_sec: 1200,
          distance_m: 2500,
          goal_km: null,
          avg_pace_sec_per_km: 480,
          created_at: '2026-12-25T09:20:01.000Z',
        },
      ];
      mock.getAllAsync.mockResolvedValueOnce(rows as never);

      const result = await listActivities(db);

      expect(mock.getAllAsync).toHaveBeenCalledTimes(1);
      const [sql] = mock.getAllAsync.mock.calls[0] as unknown as [string];
      expect(sql).toContain('ORDER BY started_at DESC, id DESC');
      expect(result).toEqual([
        {
          id: 2,
          type: 'jog',
          startedAt: '2026-12-25T09:00:00.000Z',
          endedAt: '2026-12-25T09:20:00.000Z',
          movingTimeSec: 1200,
          distanceM: 2500,
          goalKm: null,
          avgPaceSecPerKm: 480,
          createdAt: '2026-12-25T09:20:01.000Z',
        },
      ]);
    });
  });

  describe('getActivityWithPoints', () => {
    it('returns null if the activity does not exist', async () => {
      const { db, mock } = createMockDb();
      mock.getFirstAsync.mockResolvedValueOnce(null as never);

      const result = await getActivityWithPoints(db, 99);

      expect(result).toBeNull();
      expect(mock.getAllAsync).not.toHaveBeenCalled();
    });

    it('loads the activity and its points ordered by timestamp ASC, id ASC', async () => {
      const { db, mock } = createMockDb();
      const activityRow: ActivityRow = {
        id: 7,
        type: 'run',
        started_at: '2026-12-25T07:00:00.000Z',
        ended_at: '2026-12-25T07:30:00.000Z',
        moving_time_sec: 1800,
        distance_m: 5000,
        goal_km: 5,
        avg_pace_sec_per_km: 360,
        created_at: '2026-12-25T07:30:01.000Z',
      };
      const pointRows: TrackPointRow[] = [
        {
          id: 1,
          activity_id: 7,
          lat: 37.7749,
          lng: -122.4194,
          altitude: 12,
          accuracy: 5,
          timestamp: '2026-12-25T07:00:00.000Z',
        },
      ];
      mock.getFirstAsync.mockResolvedValueOnce(activityRow as never);
      mock.getAllAsync.mockResolvedValueOnce(pointRows as never);

      const result = await getActivityWithPoints(db, 7);

      expect(mock.getFirstAsync).toHaveBeenCalledWith(expect.stringContaining('WHERE id = ?'), [7]);
      expect(mock.getAllAsync).toHaveBeenCalledWith(
        expect.stringContaining('ORDER BY timestamp ASC, id ASC'),
        [7],
      );
      expect(result).toEqual({
        activity: {
          id: 7,
          type: 'run',
          startedAt: '2026-12-25T07:00:00.000Z',
          endedAt: '2026-12-25T07:30:00.000Z',
          movingTimeSec: 1800,
          distanceM: 5000,
          goalKm: 5,
          avgPaceSecPerKm: 360,
          createdAt: '2026-12-25T07:30:01.000Z',
        },
        points: [
          {
            id: 1,
            activityId: 7,
            lat: 37.7749,
            lng: -122.4194,
            altitude: 12,
            accuracy: 5,
            timestamp: '2026-12-25T07:00:00.000Z',
          },
        ],
      });
    });
  });

  describe('deleteActivity', () => {
    it('deletes the activity by id', async () => {
      const { db, mock } = createMockDb();

      await deleteActivity(db, 7);

      expect(mock.runAsync).toHaveBeenCalledWith('DELETE FROM activities WHERE id = ?', [7]);
    });
  });
});
