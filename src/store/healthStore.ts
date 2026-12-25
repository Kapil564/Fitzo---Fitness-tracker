import { create } from 'zustand';

import { DEFAULT_DAILY_STEP_GOAL, settingsRepo, type SQLiteDatabase } from '@/src/db';
import { summarizeWeekSteps } from '@/src/logic/health';
import {
  checkHealthAvailability,
  fetchTodayHealth,
  fetchWeekSteps,
  hasHealthPermissions,
  requestHealthPermissions,
  type DaySteps,
  type HealthAvailability,
  type HealthPermissionState,
} from '@/src/services/healthConnect';

export type HealthStoreStatus = 'idle' | 'loading' | 'ready' | 'error';

export type HealthStoreState = {
  status: HealthStoreStatus;
  availability: HealthAvailability;
  permissionState: HealthPermissionState;
  todaySteps: number;
  todayDistanceM: number;
  dailyStepGoal: number;
  weekDays: DaySteps[];
  weekTotal: number;
  weekAverage: number;
  error: string | null;
  loadHealthData: (db: SQLiteDatabase, todayKey?: string) => Promise<void>;
  connectAndSync: (db: SQLiteDatabase, todayKey?: string) => Promise<void>;
  updateStepGoal: (db: SQLiteDatabase, goal: number) => Promise<number>;
};

const ZEROED_METRICS = {
  todaySteps: 0,
  todayDistanceM: 0,
  weekDays: [] as DaySteps[],
  weekTotal: 0,
  weekAverage: 0,
};

function toErrorMessage(err: unknown, fallback: string): string {
  return err instanceof Error ? err.message : fallback;
}

export const useHealthStore = create<HealthStoreState>((set, get) => ({
  status: 'idle',
  availability: 'unavailable',
  permissionState: 'unknown',
  ...ZEROED_METRICS,
  dailyStepGoal: DEFAULT_DAILY_STEP_GOAL,
  error: null,

  loadHealthData: async (db, todayKey) => {
    set({ status: 'loading', error: null });
    try {
      const [dailyStepGoal, availability] = await Promise.all([
        settingsRepo.getDailyStepGoal(db),
        checkHealthAvailability(),
      ]);

      if (availability !== 'available') {
        set({
          status: 'ready',
          availability,
          permissionState: 'unknown',
          dailyStepGoal,
          ...ZEROED_METRICS,
          error: null,
        });
        return;
      }

      const granted = await hasHealthPermissions();
      if (!granted) {
        set({
          status: 'ready',
          availability,
          permissionState: 'denied',
          dailyStepGoal,
          ...ZEROED_METRICS,
          error: null,
        });
        return;
      }

      const [today, rawWeek] = await Promise.all([
        fetchTodayHealth(todayKey),
        fetchWeekSteps(todayKey),
      ]);
      const weekSummary = summarizeWeekSteps(rawWeek);

      set({
        status: 'ready',
        availability,
        permissionState: 'granted',
        dailyStepGoal,
        todaySteps: today.steps,
        todayDistanceM: today.distanceM,
        weekDays: weekSummary.days,
        weekTotal: weekSummary.total,
        weekAverage: weekSummary.average,
        error: null,
      });
    } catch (err) {
      set({
        status: 'error',
        error: toErrorMessage(err, 'Failed to load health data'),
      });
    }
  },

  connectAndSync: async (db, todayKey) => {
    set({ status: 'loading', error: null });
    try {
      const permission = await requestHealthPermissions();
      if (permission === 'granted') {
        await get().loadHealthData(db, todayKey);
        return;
      }
      set({
        status: 'ready',
        permissionState: 'denied',
        ...ZEROED_METRICS,
        error: null,
      });
    } catch (err) {
      set({
        status: 'error',
        error: toErrorMessage(err, 'Failed to connect Health Connect'),
      });
    }
  },

  updateStepGoal: async (db, goal) => {
    const savedGoal = await settingsRepo.setDailyStepGoal(db, goal);
    set({ dailyStepGoal: savedGoal });
    return savedGoal;
  },
}));
