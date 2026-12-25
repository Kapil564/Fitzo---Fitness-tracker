/**
 * Domain types (camelCase) and row -> domain mappers.
 * Row types mirror the SQLite columns exactly (snake_case).
 */
import type { ACTIVITY_TYPES } from './schema';

// ---------- Domain types ----------

export type ActivityType = (typeof ACTIVITY_TYPES)[number];

export interface Activity {
  id: number;
  type: ActivityType;
  startedAt: string;
  endedAt: string;
  movingTimeSec: number;
  distanceM: number;
  goalKm: number | null;
  avgPaceSecPerKm: number | null;
  createdAt: string;
}

export interface ActivityInput {
  type: ActivityType;
  startedAt: string;
  endedAt: string;
  movingTimeSec: number;
  distanceM: number;
  goalKm?: number | null;
  avgPaceSecPerKm?: number | null;
}

export interface TrackPoint {
  id: number;
  activityId: number;
  lat: number;
  lng: number;
  altitude: number | null;
  accuracy: number | null;
  timestamp: string;
}

export interface TrackPointInput {
  activityId: number;
  lat: number;
  lng: number;
  altitude?: number | null;
  accuracy?: number | null;
  timestamp: string;
}

export interface Settings {
  id: number;
  dailyStepGoal: number;
  updatedAt: string;
}

// ---------- Row types ----------

export interface ActivityRow {
  id: number;
  type: string;
  started_at: string;
  ended_at: string;
  moving_time_sec: number;
  distance_m: number;
  goal_km: number | null;
  avg_pace_sec_per_km: number | null;
  created_at: string;
}

export interface TrackPointRow {
  id: number;
  activity_id: number;
  lat: number;
  lng: number;
  altitude: number | null;
  accuracy: number | null;
  timestamp: string;
}

export interface SettingsRow {
  id: number;
  daily_step_goal: number;
  updated_at: string;
}

// ---------- Mappers ----------

export function mapActivity(r: ActivityRow): Activity {
  return {
    id: r.id,
    type: r.type as ActivityType,
    startedAt: r.started_at,
    endedAt: r.ended_at,
    movingTimeSec: r.moving_time_sec,
    distanceM: r.distance_m,
    goalKm: r.goal_km ?? null,
    avgPaceSecPerKm: r.avg_pace_sec_per_km ?? null,
    createdAt: r.created_at,
  };
}

export function mapTrackPoint(r: TrackPointRow): TrackPoint {
  return {
    id: r.id,
    activityId: r.activity_id,
    lat: r.lat,
    lng: r.lng,
    altitude: r.altitude ?? null,
    accuracy: r.accuracy ?? null,
    timestamp: r.timestamp,
  };
}

export function mapSettings(r: SettingsRow): Settings {
  return {
    id: r.id,
    dailyStepGoal: r.daily_step_goal,
    updatedAt: r.updated_at,
  };
}
