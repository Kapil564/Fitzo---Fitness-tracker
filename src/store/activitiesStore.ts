import type { SQLiteDatabase } from 'expo-sqlite';
import { create } from 'zustand';

import { activitiesRepo } from '@/src/db/repositories/activities';
import type { Activity, TrackPoint } from '@/src/db/types';

export type ActivitiesStatus = 'idle' | 'loading' | 'ready' | 'error';

export interface ActivityDetail {
  activity: Activity;
  points: TrackPoint[];
}

export interface ActivitiesState {
  activities: Activity[];
  selected: ActivityDetail | null;
  status: ActivitiesStatus;
  error: string | null;

  loadActivities: (db: SQLiteDatabase) => Promise<void>;
  loadActivityDetail: (db: SQLiteDatabase, id: number) => Promise<void>;
  deleteActivity: (db: SQLiteDatabase, id: number) => Promise<void>;
  clearSelected: () => void;
}

/** Store for saved workout history, selected activity detail, and deletions. */
export const useActivitiesStore = create<ActivitiesState>()((set, get) => ({
  activities: [],
  selected: null,
  status: 'idle',
  error: null,

  loadActivities: async (db) => {
    set({ status: 'loading', error: null });
    try {
      const activities = await activitiesRepo.listActivities(db);
      set({ activities, status: 'ready', error: null });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to load activities.';
      set({ status: 'error', error: message });
    }
  },

  loadActivityDetail: async (db, id) => {
    const prevSelected = get().selected;
    set({
      status: 'loading',
      error: null,
      selected: prevSelected?.activity.id === id ? prevSelected : null,
    });
    try {
      const detail = await activitiesRepo.getActivityWithPoints(db, id);
      set({ selected: detail, status: 'ready', error: null });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to load activity details.';
      set({ selected: null, status: 'error', error: message });
    }
  },

  deleteActivity: async (db, id) => {
    set({ error: null });
    try {
      await activitiesRepo.deleteActivity(db, id);
      set((state) => ({
        activities: state.activities.filter((activity) => activity.id !== id),
        selected: state.selected?.activity.id === id ? null : state.selected,
      }));
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to delete activity.';
      set({ error: message });
      throw err;
    }
  },

  clearSelected: () => {
    set({ selected: null });
  },
}));
