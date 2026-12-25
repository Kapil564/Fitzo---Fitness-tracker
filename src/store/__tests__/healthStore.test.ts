/// <reference types="jest" />
import type { SQLiteDatabase } from 'expo-sqlite';

import { DEFAULT_DAILY_STEP_GOAL, ValidationError } from '@/src/db';
import {
  checkHealthAvailability,
  fetchTodayHealth,
  fetchWeekSteps,
  hasHealthPermissions,
  requestHealthPermissions,
} from '@/src/services/healthConnect';
import { useHealthStore } from '../healthStore';

jest.mock('@/src/services/healthConnect', () => ({
  checkHealthAvailability: jest.fn(),
  hasHealthPermissions: jest.fn(),
  requestHealthPermissions: jest.fn(),
  fetchTodayHealth: jest.fn(),
  fetchWeekSteps: jest.fn(),
}));

const mockCheckHealthAvailability = checkHealthAvailability as jest.MockedFunction<
  typeof checkHealthAvailability
>;
const mockHasHealthPermissions = hasHealthPermissions as jest.MockedFunction<
  typeof hasHealthPermissions
>;
const mockRequestHealthPermissions = requestHealthPermissions as jest.MockedFunction<
  typeof requestHealthPermissions
>;
const mockFetchTodayHealth = fetchTodayHealth as jest.MockedFunction<typeof fetchTodayHealth>;
const mockFetchWeekSteps = fetchWeekSteps as jest.MockedFunction<typeof fetchWeekSteps>;

function createMockDb(initialGoal: number | null = DEFAULT_DAILY_STEP_GOAL) {
  const mock = {
    getFirstAsync: jest.fn(async () =>
      initialGoal === null ? null : { daily_step_goal: initialGoal },
    ),
    runAsync: jest.fn(async () => ({ lastInsertRowId: 1, changes: 1 })),
  };
  return { db: mock as unknown as SQLiteDatabase, mock };
}

function resetStore() {
  useHealthStore.setState({
    status: 'idle',
    availability: 'unavailable',
    permissionState: 'unknown',
    todaySteps: 0,
    todayDistanceM: 0,
    dailyStepGoal: DEFAULT_DAILY_STEP_GOAL,
    weekDays: [],
    weekTotal: 0,
    weekAverage: 0,
    error: null,
  });
}

describe('useHealthStore', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    resetStore();
  });

  it('starts in idle state with default daily step goal and zeroed metrics', () => {
    const state = useHealthStore.getState();
    expect(state.status).toBe('idle');
    expect(state.availability).toBe('unavailable');
    expect(state.permissionState).toBe('unknown');
    expect(state.dailyStepGoal).toBe(DEFAULT_DAILY_STEP_GOAL);
    expect(state.todaySteps).toBe(0);
    expect(state.todayDistanceM).toBe(0);
    expect(state.weekDays).toEqual([]);
    expect(state.weekTotal).toBe(0);
    expect(state.weekAverage).toBe(0);
    expect(state.error).toBeNull();
  });

  describe('loadHealthData', () => {
    it('loads daily step goal, today totals, and summarized week steps when available and granted', async () => {
      const { db } = createMockDb(10000);
      mockCheckHealthAvailability.mockResolvedValueOnce('available');
      mockHasHealthPermissions.mockResolvedValueOnce(true);
      mockFetchTodayHealth.mockResolvedValueOnce({ steps: 7450, distanceM: 5620 });
      mockFetchWeekSteps.mockResolvedValueOnce([
        { date: '2026-12-19', steps: 6000 },
        { date: '2026-12-20', steps: 8000 },
        { date: '2026-12-21', steps: 10000 },
        { date: '2026-12-22', steps: 7000 },
        { date: '2026-12-23', steps: 9000 },
        { date: '2026-12-24', steps: 4550 },
        { date: '2026-12-25', steps: 7450 },
      ]);

      await useHealthStore.getState().loadHealthData(db, '2026-12-25');

      const state = useHealthStore.getState();
      expect(mockFetchTodayHealth).toHaveBeenCalledWith('2026-12-25');
      expect(mockFetchWeekSteps).toHaveBeenCalledWith('2026-12-25');
      expect(state.status).toBe('ready');
      expect(state.availability).toBe('available');
      expect(state.permissionState).toBe('granted');
      expect(state.dailyStepGoal).toBe(10000);
      expect(state.todaySteps).toBe(7450);
      expect(state.todayDistanceM).toBe(5620);
      expect(state.weekDays).toHaveLength(7);
      expect(state.weekTotal).toBe(52000);
      expect(state.weekAverage).toBe(Math.round(52000 / 7));
      expect(state.error).toBeNull();
    });

    it('sets ready with zeroed metrics and unknown permission when Health Connect is unavailable', async () => {
      const { db } = createMockDb(9000);
      useHealthStore.setState({
        todaySteps: 5000,
        todayDistanceM: 3200,
        weekTotal: 5000,
        weekAverage: 714,
      });
      mockCheckHealthAvailability.mockResolvedValueOnce('unavailable');

      await useHealthStore.getState().loadHealthData(db, '2026-12-25');

      const state = useHealthStore.getState();
      expect(mockHasHealthPermissions).not.toHaveBeenCalled();
      expect(mockFetchTodayHealth).not.toHaveBeenCalled();
      expect(state.status).toBe('ready');
      expect(state.availability).toBe('unavailable');
      expect(state.permissionState).toBe('unknown');
      expect(state.dailyStepGoal).toBe(9000);
      expect(state.todaySteps).toBe(0);
      expect(state.todayDistanceM).toBe(0);
      expect(state.weekDays).toEqual([]);
      expect(state.weekTotal).toBe(0);
      expect(state.weekAverage).toBe(0);
    });

    it('sets ready with update_required availability and unknown permission when provider update is needed', async () => {
      const { db } = createMockDb(null);
      mockCheckHealthAvailability.mockResolvedValueOnce('update_required');

      await useHealthStore.getState().loadHealthData(db, '2026-12-25');

      const state = useHealthStore.getState();
      expect(state.status).toBe('ready');
      expect(state.availability).toBe('update_required');
      expect(state.permissionState).toBe('unknown');
      expect(state.dailyStepGoal).toBe(DEFAULT_DAILY_STEP_GOAL);
    });

    it('sets ready with denied permission and zeroed metrics when available but not granted', async () => {
      const { db } = createMockDb(8500);
      mockCheckHealthAvailability.mockResolvedValueOnce('available');
      mockHasHealthPermissions.mockResolvedValueOnce(false);

      await useHealthStore.getState().loadHealthData(db, '2026-12-25');

      const state = useHealthStore.getState();
      expect(mockFetchTodayHealth).not.toHaveBeenCalled();
      expect(mockFetchWeekSteps).not.toHaveBeenCalled();
      expect(state.status).toBe('ready');
      expect(state.availability).toBe('available');
      expect(state.permissionState).toBe('denied');
      expect(state.dailyStepGoal).toBe(8500);
      expect(state.todaySteps).toBe(0);
      expect(state.todayDistanceM).toBe(0);
      expect(state.weekDays).toEqual([]);
    });

    it('sets error status when fetching fails', async () => {
      const { db } = createMockDb(8000);
      mockCheckHealthAvailability.mockResolvedValueOnce('available');
      mockHasHealthPermissions.mockResolvedValueOnce(true);
      mockFetchTodayHealth.mockRejectedValueOnce(new Error('Health Connect IPC failure'));
      mockFetchWeekSteps.mockResolvedValueOnce([]);

      await useHealthStore.getState().loadHealthData(db, '2026-12-25');

      const state = useHealthStore.getState();
      expect(state.status).toBe('error');
      expect(state.error).toBe('Health Connect IPC failure');
    });
  });

  describe('connectAndSync', () => {
    it('reloads health data when permissions are granted', async () => {
      const { db } = createMockDb(11000);
      mockRequestHealthPermissions.mockResolvedValueOnce('granted');
      mockCheckHealthAvailability.mockResolvedValueOnce('available');
      mockHasHealthPermissions.mockResolvedValueOnce(true);
      mockFetchTodayHealth.mockResolvedValueOnce({ steps: 3200, distanceM: 2400 });
      mockFetchWeekSteps.mockResolvedValueOnce([{ date: '2026-12-25', steps: 3200 }]);

      await useHealthStore.getState().connectAndSync(db, '2026-12-25');

      const state = useHealthStore.getState();
      expect(mockRequestHealthPermissions).toHaveBeenCalledTimes(1);
      expect(state.status).toBe('ready');
      expect(state.permissionState).toBe('granted');
      expect(state.todaySteps).toBe(3200);
      expect(state.todayDistanceM).toBe(2400);
      expect(state.dailyStepGoal).toBe(11000);
      expect(state.weekTotal).toBe(3200);
    });

    it('sets ready and denied without fetching metrics when permissions are denied', async () => {
      const { db } = createMockDb(8000);
      mockRequestHealthPermissions.mockResolvedValueOnce('denied');

      await useHealthStore.getState().connectAndSync(db, '2026-12-25');

      const state = useHealthStore.getState();
      expect(mockFetchTodayHealth).not.toHaveBeenCalled();
      expect(mockFetchWeekSteps).not.toHaveBeenCalled();
      expect(state.status).toBe('ready');
      expect(state.permissionState).toBe('denied');
      expect(state.todaySteps).toBe(0);
      expect(state.todayDistanceM).toBe(0);
      expect(state.weekDays).toEqual([]);
      expect(state.error).toBeNull();
    });

    it('sets error status when requesting permissions throws', async () => {
      const { db } = createMockDb(8000);
      mockRequestHealthPermissions.mockRejectedValueOnce(new Error('Permission launcher failed'));

      await useHealthStore.getState().connectAndSync(db, '2026-12-25');

      const state = useHealthStore.getState();
      expect(state.status).toBe('error');
      expect(state.error).toBe('Permission launcher failed');
    });
  });

  describe('updateStepGoal', () => {
    it('persists a valid step goal via settingsRepo and updates store state', async () => {
      const { db, mock } = createMockDb(8000);

      const saved = await useHealthStore.getState().updateStepGoal(db, 12500);

      expect(saved).toBe(12500);
      expect(mock.runAsync).toHaveBeenCalledTimes(1);
      expect(useHealthStore.getState().dailyStepGoal).toBe(12500);
    });

    it('propagates ValidationError and leaves store dailyStepGoal unchanged on invalid input', async () => {
      const { db, mock } = createMockDb(8000);

      await expect(useHealthStore.getState().updateStepGoal(db, 500)).rejects.toBeInstanceOf(
        ValidationError,
      );
      expect(mock.runAsync).not.toHaveBeenCalled();
      expect(useHealthStore.getState().dailyStepGoal).toBe(DEFAULT_DAILY_STEP_GOAL);
    });
  });
});
