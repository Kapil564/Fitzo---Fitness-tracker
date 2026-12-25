/// <reference types="jest" />
import type { SQLiteDatabase } from 'expo-sqlite';

import { activitiesRepo } from '@/src/db/repositories/activities';
import type { Activity } from '@/src/db/types';
import { haversineMeters } from '@/src/logic/gps';

import { useRecordStore } from '../recordStore';

function createMockDb(overrides?: {
  lastInsertRowId?: number;
  failWith?: Error;
}): SQLiteDatabase {
  const mock = {
    runAsync: jest.fn(async () => {
      if (overrides?.failWith) throw overrides.failWith;
      return { lastInsertRowId: overrides?.lastInsertRowId ?? 101, changes: 1 };
    }),
    getAllAsync: jest.fn(async () => []),
    getFirstAsync: jest.fn(async () => null),
    withTransactionAsync: jest.fn(async (task: () => Promise<void>) => {
      await task();
    }),
  };
  return mock as unknown as SQLiteDatabase;
}

function resetStore() {
  useRecordStore.setState({
    phase: 'idle',
    activityType: 'run',
    goalKm: null,
    startedAt: null,
    activeSegmentStartMs: null,
    accumulatedSec: 0,
    movingTimeSec: 0,
    points: [],
    distanceM: 0,
    permissionState: 'unknown',
    error: null,
  });
}

describe('useRecordStore', () => {
  beforeEach(() => {
    resetStore();
    jest.restoreAllMocks();
  });

  it('starts in idle state with expected defaults', () => {
    const s = useRecordStore.getState();
    expect(s.phase).toBe('idle');
    expect(s.activityType).toBe('run');
    expect(s.goalKm).toBeNull();
    expect(s.startedAt).toBeNull();
    expect(s.activeSegmentStartMs).toBeNull();
    expect(s.accumulatedSec).toBe(0);
    expect(s.movingTimeSec).toBe(0);
    expect(s.points).toEqual([]);
    expect(s.distanceM).toBe(0);
    expect(s.permissionState).toBe('unknown');
    expect(s.error).toBeNull();
  });

  it('allows setActivityType only when idle and setGoalKm both idle and live', () => {
    useRecordStore.getState().setActivityType('walk');
    useRecordStore.getState().setGoalKm(5);
    useRecordStore.getState().setPermissionState('granted');
    expect(useRecordStore.getState().activityType).toBe('walk');
    expect(useRecordStore.getState().goalKm).toBe(5);
    expect(useRecordStore.getState().permissionState).toBe('granted');

    useRecordStore.getState().beginSession(1_000_000, '2026-12-25T08:00:00.000Z');
    useRecordStore.getState().setActivityType('jog');
    useRecordStore.getState().setGoalKm(10);
    expect(useRecordStore.getState().activityType).toBe('walk');
    expect(useRecordStore.getState().goalKm).toBe(10);

    useRecordStore.getState().pauseSession(1_005_000);
    useRecordStore.getState().setActivityType('run');
    useRecordStore.getState().setGoalKm(null);
    expect(useRecordStore.getState().activityType).toBe('walk');
    expect(useRecordStore.getState().goalKm).toBeNull();
  });

  it('tracks wall-clock elapsed time across tickTimer, pauseSession, and resumeSession', () => {
    useRecordStore.getState().beginSession(1_000_000, '2026-12-25T08:00:00.000Z');
    expect(useRecordStore.getState().phase).toBe('recording');
    expect(useRecordStore.getState().startedAt).toBe('2026-12-25T08:00:00.000Z');

    // Simulates screen-off jump of 45.8s -> floors to 45s
    useRecordStore.getState().tickTimer(1_045_800);
    expect(useRecordStore.getState().movingTimeSec).toBe(45);

    // Pause at +60s
    useRecordStore.getState().pauseSession(1_060_000);
    expect(useRecordStore.getState().phase).toBe('paused');
    expect(useRecordStore.getState().accumulatedSec).toBe(60);
    expect(useRecordStore.getState().movingTimeSec).toBe(60);
    expect(useRecordStore.getState().activeSegmentStartMs).toBeNull();

    // Ticking while paused does nothing
    useRecordStore.getState().tickTimer(1_200_000);
    expect(useRecordStore.getState().movingTimeSec).toBe(60);

    // Resume at +120s, tick at +135s -> 60 + 15 = 75s
    useRecordStore.getState().resumeSession(1_120_000);
    expect(useRecordStore.getState().phase).toBe('recording');
    expect(useRecordStore.getState().activeSegmentStartMs).toBe(1_120_000);

    useRecordStore.getState().tickTimer(1_135_000);
    expect(useRecordStore.getState().movingTimeSec).toBe(75);
  });

  it('filters noisy GPS points and accumulates haversine distance only while recording', () => {
    const t0 = Date.parse('2026-12-25T08:00:00.000Z');

    // Ignored when idle
    useRecordStore.getState().ingestLocations([
      { coords: { latitude: 37.7749, longitude: -122.4194, accuracy: 5 }, timestamp: t0 },
    ]);
    expect(useRecordStore.getState().points).toHaveLength(0);

    useRecordStore.getState().beginSession(t0, '2026-12-25T08:00:00.000Z');

    const p1 = { latitude: 37.7749, longitude: -122.4194, altitude: 12, accuracy: 6 };
    const pBadAccuracy = { latitude: 37.775, longitude: -122.4194, altitude: 12, accuracy: 45 };
    const pJitter = { latitude: 37.774903, longitude: -122.4194, altitude: 12, accuracy: 5 };
    const pTeleport = { latitude: 37.78, longitude: -122.4194, altitude: 12, accuracy: 5 };
    const p2 = { latitude: 37.775, longitude: -122.4194, altitude: null, accuracy: 8 };

    useRecordStore.getState().ingestLocations([
      { coords: pBadAccuracy, timestamp: t0 },
      { coords: p1, timestamp: t0 + 1000 },
      { coords: pJitter, timestamp: t0 + 3000 },
      { coords: pTeleport, timestamp: t0 + 4000 },
      { coords: p2, timestamp: t0 + 6000 },
    ]);

    const state = useRecordStore.getState();
    expect(state.points).toHaveLength(2);
    expect(state.points[0]).toEqual({
      lat: p1.latitude,
      lng: p1.longitude,
      altitude: 12,
      accuracy: 6,
      timestamp: new Date(t0 + 1000).toISOString(),
    });
    expect(state.points[1]).toEqual({
      lat: p2.latitude,
      lng: p2.longitude,
      altitude: null,
      accuracy: 8,
      timestamp: new Date(t0 + 6000).toISOString(),
    });

    const expectedDist = haversineMeters(
      { lat: p1.latitude, lng: p1.longitude },
      { lat: p2.latitude, lng: p2.longitude },
    );
    expect(state.distanceM).toBeCloseTo(expectedDist, 5);

    // Ignored when paused
    useRecordStore.getState().pauseSession(t0 + 7000);
    useRecordStore.getState().ingestLocations([
      { coords: { latitude: 37.7751, longitude: -122.4194, accuracy: 5 }, timestamp: t0 + 10_000 },
    ]);
    expect(useRecordStore.getState().points).toHaveLength(2);
  });

  it('finishAndSave computes final metrics, sets saving phase, saves via repo, and resets to idle', async () => {
    const t0 = Date.parse('2026-12-25T08:00:00.000Z');
    const db = createMockDb({ lastInsertRowId: 7 });

    useRecordStore.getState().setActivityType('jog');
    useRecordStore.getState().setGoalKm(5);
    useRecordStore.getState().beginSession(t0, '2026-12-25T08:00:00.000Z');

    useRecordStore.getState().ingestLocations([
      { coords: { latitude: 37.7749, longitude: -122.4194, accuracy: 5 }, timestamp: t0 + 1000 },
      { coords: { latitude: 37.7758, longitude: -122.4194, accuracy: 5 }, timestamp: t0 + 30_000 },
    ]);

    let observedPhaseDuringSave: string | null = null;
    const savedStub: Activity = {
      id: 7,
      type: 'jog',
      startedAt: '2026-12-25T08:00:00.000Z',
      endedAt: '2026-12-25T08:01:40.000Z',
      movingTimeSec: 100,
      distanceM: useRecordStore.getState().distanceM,
      goalKm: 5,
      avgPaceSecPerKm: 100 / (useRecordStore.getState().distanceM / 1000),
      createdAt: '2026-12-25T08:01:40.000Z',
    };

    const saveSpy = jest.spyOn(activitiesRepo, 'saveActivity').mockImplementation(async () => {
      observedPhaseDuringSave = useRecordStore.getState().phase;
      return savedStub;
    });

    const result = await useRecordStore
      .getState()
      .finishAndSave(db, t0 + 100_000, '2026-12-25T08:01:40.000Z');

    expect(observedPhaseDuringSave).toBe('saving');
    expect(saveSpy).toHaveBeenCalledTimes(1);
    const [, activityInput, savedPoints] = saveSpy.mock.calls[0];
    expect(activityInput.type).toBe('jog');
    expect(activityInput.movingTimeSec).toBe(100);
    expect(activityInput.goalKm).toBe(5);
    expect(activityInput.avgPaceSecPerKm).toBeCloseTo(
      100 / (savedStub.distanceM / 1000),
      5,
    );
    expect(savedPoints).toHaveLength(2);
    expect(result).toEqual(savedStub);

    const after = useRecordStore.getState();
    expect(after.phase).toBe('idle');
    expect(after.startedAt).toBeNull();
    expect(after.movingTimeSec).toBe(0);
    expect(after.distanceM).toBe(0);
    expect(after.points).toEqual([]);
    expect(after.error).toBeNull();
  });

  it('restores paused state with error when finishAndSave fails', async () => {
    const t0 = Date.parse('2026-12-25T08:00:00.000Z');
    const db = createMockDb({ failWith: new Error('Disk full') });

    useRecordStore.getState().beginSession(t0, '2026-12-25T08:00:00.000Z');
    useRecordStore.getState().ingestLocations([
      { coords: { latitude: 37.7749, longitude: -122.4194, accuracy: 5 }, timestamp: t0 + 1000 },
    ]);

    await expect(
      useRecordStore.getState().finishAndSave(db, t0 + 25_000, '2026-12-25T08:00:25.000Z'),
    ).rejects.toThrow('Disk full');

    const after = useRecordStore.getState();
    expect(after.phase).toBe('paused');
    expect(after.movingTimeSec).toBe(25);
    expect(after.accumulatedSec).toBe(25);
    expect(after.activeSegmentStartMs).toBeNull();
    expect(after.points).toHaveLength(1);
    expect(after.error).toBe('Disk full');
  });

  it('rejects finishAndSave when idle and resets cleanly on discardSession', async () => {
    const db = createMockDb();
    await expect(useRecordStore.getState().finishAndSave(db)).rejects.toThrow(
      'Cannot save workout',
    );

    const t0 = Date.parse('2026-12-25T08:00:00.000Z');
    useRecordStore.getState().beginSession(t0, '2026-12-25T08:00:00.000Z');
    useRecordStore.getState().ingestLocations([
      { coords: { latitude: 37.7749, longitude: -122.4194, accuracy: 5 }, timestamp: t0 + 1000 },
    ]);
    useRecordStore.getState().discardSession();

    const after = useRecordStore.getState();
    expect(after.phase).toBe('idle');
    expect(after.startedAt).toBeNull();
    expect(after.points).toEqual([]);
    expect(after.distanceM).toBe(0);
    expect(after.movingTimeSec).toBe(0);
  });
});
