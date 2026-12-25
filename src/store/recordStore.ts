import type { SQLiteDatabase } from 'expo-sqlite';
import { create } from 'zustand';

import { activitiesRepo } from '@/src/db/repositories/activities';
import type { Activity, ActivityType, TrackPointInput } from '@/src/db/types';
import { computeAvgPaceSecPerKm, haversineMeters, isAcceptableGpsPoint } from '@/src/logic/gps';

export type RecordPhase = 'idle' | 'recording' | 'paused' | 'saving';
export type LocationPermissionState = 'unknown' | 'granted' | 'foreground_only' | 'denied';

export interface RawLocationSample {
  coords: {
    latitude: number;
    longitude: number;
    altitude?: number | null;
    accuracy?: number | null;
  };
  timestamp: number;
}

export interface RecordState {
  phase: RecordPhase;
  activityType: ActivityType;
  goalKm: number | null;
  startedAt: string | null;
  activeSegmentStartMs: number | null;
  accumulatedSec: number;
  movingTimeSec: number;
  points: Omit<TrackPointInput, 'activityId'>[];
  distanceM: number;
  permissionState: LocationPermissionState;
  error: string | null;

  setActivityType: (type: ActivityType) => void;
  setGoalKm: (goalKm: number | null) => void;
  setPermissionState: (state: LocationPermissionState) => void;
  beginSession: (nowMs?: number, nowIsoStr?: string) => void;
  pauseSession: (nowMs?: number) => void;
  resumeSession: (nowMs?: number) => void;
  tickTimer: (nowMs?: number) => void;
  ingestLocations: (locations: readonly RawLocationSample[]) => void;
  finishAndSave: (db: SQLiteDatabase, nowMs?: number, nowIsoStr?: string) => Promise<Activity>;
  discardSession: () => void;
}

const IDLE_SESSION_RESET = {
  phase: 'idle' as const,
  startedAt: null,
  activeSegmentStartMs: null,
  accumulatedSec: 0,
  movingTimeSec: 0,
  points: [] as Omit<TrackPointInput, 'activityId'>[],
  distanceM: 0,
  error: null,
};

/** Live workout recording store managing timer segments, GPS filtering, and SQLite persistence. */
export const useRecordStore = create<RecordState>()((set, get) => ({
  ...IDLE_SESSION_RESET,
  activityType: 'run',
  goalKm: null,
  permissionState: 'unknown',

  setActivityType: (type) => {
    if (get().phase !== 'idle') return;
    set({ activityType: type });
  },

  setGoalKm: (goalKm) => {
    if (get().phase === 'saving') return;
    set({ goalKm });
  },

  setPermissionState: (permissionState) => {
    set({ permissionState });
  },

  beginSession: (nowMs, nowIsoStr) => {
    const ms = nowMs ?? Date.now();
    set({
      phase: 'recording',
      startedAt: nowIsoStr ?? new Date(ms).toISOString(),
      activeSegmentStartMs: ms,
      accumulatedSec: 0,
      movingTimeSec: 0,
      points: [],
      distanceM: 0,
      error: null,
    });
  },

  pauseSession: (nowMs) => {
    const state = get();
    if (state.phase !== 'recording') return;
    const ms = nowMs ?? Date.now();
    const segSec =
      state.activeSegmentStartMs != null
        ? Math.max(0, Math.floor((ms - state.activeSegmentStartMs) / 1000))
        : 0;
    const totalSec = state.accumulatedSec + segSec;
    set({
      phase: 'paused',
      accumulatedSec: totalSec,
      movingTimeSec: totalSec,
      activeSegmentStartMs: null,
    });
  },

  resumeSession: (nowMs) => {
    if (get().phase !== 'paused') return;
    set({
      phase: 'recording',
      activeSegmentStartMs: nowMs ?? Date.now(),
    });
  },

  tickTimer: (nowMs) => {
    const state = get();
    if (state.phase !== 'recording' || state.activeSegmentStartMs == null) return;
    const ms = nowMs ?? Date.now();
    const nextMovingTimeSec =
      state.accumulatedSec + Math.max(0, Math.floor((ms - state.activeSegmentStartMs) / 1000));
    if (nextMovingTimeSec !== state.movingTimeSec) {
      set({ movingTimeSec: nextMovingTimeSec });
    }
  },

  ingestLocations: (locations) => {
    const state = get();
    if (state.phase !== 'recording' || locations.length === 0) return;

    const existingPoints = state.points;
    const lastStored = existingPoints.length > 0 ? existingPoints[existingPoints.length - 1] : null;
    let prev: { lat: number; lng: number; timestampMs: number } | undefined = lastStored
      ? {
          lat: lastStored.lat,
          lng: lastStored.lng,
          timestampMs: Date.parse(lastStored.timestamp),
        }
      : undefined;

    const accepted: Omit<TrackPointInput, 'activityId'>[] = [];
    let addedDistanceM = 0;

    for (const loc of locations) {
      if (!loc?.coords || !Number.isFinite(loc.timestamp)) continue;
      const tsDate = new Date(loc.timestamp);
      if (Number.isNaN(tsDate.getTime())) continue;

      const candidate = {
        lat: loc.coords.latitude,
        lng: loc.coords.longitude,
        accuracy: loc.coords.accuracy ?? null,
        timestampMs: loc.timestamp,
      };

      if (!isAcceptableGpsPoint(candidate, prev)) {
        continue;
      }

      if (prev) {
        addedDistanceM += haversineMeters(prev, candidate);
      }

      accepted.push({
        lat: candidate.lat,
        lng: candidate.lng,
        altitude: loc.coords.altitude ?? null,
        accuracy: candidate.accuracy,
        timestamp: tsDate.toISOString(),
      });

      prev = {
        lat: candidate.lat,
        lng: candidate.lng,
        timestampMs: candidate.timestampMs,
      };
    }

    if (accepted.length === 0) return;

    set({
      points: [...existingPoints, ...accepted],
      distanceM: state.distanceM + addedDistanceM,
    });
  },

  finishAndSave: async (db, nowMs, nowIsoStr) => {
    const state = get();
    if (state.phase !== 'recording' && state.phase !== 'paused') {
      throw new Error('Cannot save workout: no active recording or paused session.');
    }

    const ms = nowMs ?? Date.now();
    const segSec =
      state.phase === 'recording' && state.activeSegmentStartMs != null
        ? Math.max(0, Math.floor((ms - state.activeSegmentStartMs) / 1000))
        : 0;
    const finalMovingTimeSec = state.accumulatedSec + segSec;
    const startedAt = state.startedAt ?? new Date(ms).toISOString();
    const endedAt = nowIsoStr ?? new Date(ms).toISOString();
    const avgPaceSecPerKm = computeAvgPaceSecPerKm(state.distanceM, finalMovingTimeSec);

    // Freeze timer totals before entering 'saving' so a failed save restores an accurate 'paused' state.
    set({
      phase: 'saving',
      accumulatedSec: finalMovingTimeSec,
      movingTimeSec: finalMovingTimeSec,
      activeSegmentStartMs: null,
      error: null,
    });

    try {
      const saved = await activitiesRepo.saveActivity(
        db,
        {
          type: state.activityType,
          startedAt,
          endedAt,
          movingTimeSec: finalMovingTimeSec,
          distanceM: state.distanceM,
          goalKm: state.goalKm,
          avgPaceSecPerKm,
        },
        state.points,
      );

      set({ ...IDLE_SESSION_RESET, points: [] });
      return saved;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to save workout.';
      set({
        phase: 'paused',
        error: message,
      });
      throw err;
    }
  },

  discardSession: () => {
    set({ ...IDLE_SESSION_RESET, points: [] });
  },
}));
