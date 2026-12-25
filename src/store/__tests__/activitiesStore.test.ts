/// <reference types="jest" />
import type { SQLiteDatabase } from 'expo-sqlite';

import type { ActivityRow, TrackPointRow } from '@/src/db/types';

import { useActivitiesStore } from '../activitiesStore';

function createMockDb() {
  const mock = {
    runAsync: jest.fn(async (_sql: string, _params?: unknown[]) => ({
      lastInsertRowId: 1,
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

const row1: ActivityRow = {
  id: 1,
  type: 'run',
  started_at: '2026-12-25T07:00:00.000Z',
  ended_at: '2026-12-25T07:30:00.000Z',
  moving_time_sec: 1800,
  distance_m: 5000,
  goal_km: 5,
  avg_pace_sec_per_km: 360,
  created_at: '2026-12-25T07:30:01.000Z',
};

const row2: ActivityRow = {
  id: 2,
  type: 'walk',
  started_at: '2026-12-24T08:00:00.000Z',
  ended_at: '2026-12-24T08:20:00.000Z',
  moving_time_sec: 1200,
  distance_m: 1600,
  goal_km: null,
  avg_pace_sec_per_km: 750,
  created_at: '2026-12-24T08:20:01.000Z',
};

const pointRow: TrackPointRow = {
  id: 10,
  activity_id: 1,
  lat: 37.7749,
  lng: -122.4194,
  altitude: 15,
  accuracy: 4,
  timestamp: '2026-12-25T07:00:05.000Z',
};

describe('useActivitiesStore', () => {
  beforeEach(() => {
    useActivitiesStore.setState({
      activities: [],
      selected: null,
      status: 'idle',
      error: null,
    });
  });

  it('starts in idle state', () => {
    const s = useActivitiesStore.getState();
    expect(s.activities).toEqual([]);
    expect(s.selected).toBeNull();
    expect(s.status).toBe('idle');
    expect(s.error).toBeNull();
  });

  it('loadActivities populates activities and transitions to ready', async () => {
    const { db, mock } = createMockDb();
    mock.getAllAsync.mockResolvedValueOnce([row1, row2]);

    const promise = useActivitiesStore.getState().loadActivities(db);
    expect(useActivitiesStore.getState().status).toBe('loading');
    await promise;

    const s = useActivitiesStore.getState();
    expect(s.status).toBe('ready');
    expect(s.error).toBeNull();
    expect(s.activities).toHaveLength(2);
    expect(s.activities[0].id).toBe(1);
    expect(s.activities[1].id).toBe(2);
  });

  it('loadActivities captures error state on DB failure', async () => {
    const { db, mock } = createMockDb();
    mock.getAllAsync.mockRejectedValueOnce(new Error('SQLite read failed'));

    await useActivitiesStore.getState().loadActivities(db);

    const s = useActivitiesStore.getState();
    expect(s.status).toBe('error');
    expect(s.error).toBe('SQLite read failed');
  });

  it('loadActivityDetail loads activity + points and handles not found', async () => {
    const { db, mock } = createMockDb();
    mock.getFirstAsync.mockResolvedValueOnce(row1);
    mock.getAllAsync.mockResolvedValueOnce([pointRow]);

    await useActivitiesStore.getState().loadActivityDetail(db, 1);

    let s = useActivitiesStore.getState();
    expect(s.status).toBe('ready');
    expect(s.selected).not.toBeNull();
    expect(s.selected?.activity.id).toBe(1);
    expect(s.selected?.points).toHaveLength(1);
    expect(s.selected?.points[0].activityId).toBe(1);

    mock.getFirstAsync.mockResolvedValueOnce(null);
    await useActivitiesStore.getState().loadActivityDetail(db, 999);

    s = useActivitiesStore.getState();
    expect(s.status).toBe('ready');
    expect(s.selected).toBeNull();
  });

  it('loadActivityDetail sets error state when query rejects', async () => {
    const { db, mock } = createMockDb();
    mock.getFirstAsync.mockRejectedValueOnce(new Error('Corrupt row'));

    await useActivitiesStore.getState().loadActivityDetail(db, 1);

    const s = useActivitiesStore.getState();
    expect(s.status).toBe('error');
    expect(s.selected).toBeNull();
    expect(s.error).toBe('Corrupt row');
  });

  it('deleteActivity removes the activity and clears selected only if matching', async () => {
    const { db, mock } = createMockDb();
    mock.getAllAsync.mockResolvedValueOnce([row1, row2]);
    await useActivitiesStore.getState().loadActivities(db);

    mock.getFirstAsync.mockResolvedValueOnce(row1);
    mock.getAllAsync.mockResolvedValueOnce([pointRow]);
    await useActivitiesStore.getState().loadActivityDetail(db, 1);

    // Deleting a different activity preserves selected
    await useActivitiesStore.getState().deleteActivity(db, 2);
    expect(useActivitiesStore.getState().activities.map((a) => a.id)).toEqual([1]);
    expect(useActivitiesStore.getState().selected?.activity.id).toBe(1);

    // Deleting selected activity clears selected
    await useActivitiesStore.getState().deleteActivity(db, 1);
    expect(useActivitiesStore.getState().activities).toEqual([]);
    expect(useActivitiesStore.getState().selected).toBeNull();
  });

  it('deleteActivity sets error and rethrows on failure', async () => {
    const { db, mock } = createMockDb();
    mock.runAsync.mockRejectedValueOnce(new Error('Delete blocked'));

    await expect(useActivitiesStore.getState().deleteActivity(db, 1)).rejects.toThrow(
      'Delete blocked',
    );
    expect(useActivitiesStore.getState().error).toBe('Delete blocked');
  });

  it('clearSelected resets selected to null', async () => {
    const { db, mock } = createMockDb();
    mock.getFirstAsync.mockResolvedValueOnce(row1);
    mock.getAllAsync.mockResolvedValueOnce([pointRow]);
    await useActivitiesStore.getState().loadActivityDetail(db, 1);

    expect(useActivitiesStore.getState().selected).not.toBeNull();
    useActivitiesStore.getState().clearSelected();
    expect(useActivitiesStore.getState().selected).toBeNull();
  });
});
