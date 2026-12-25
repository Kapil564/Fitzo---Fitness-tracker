/// <reference types="jest" />
import { mapActivity, mapTrackPoint } from '../types';

describe('row -> domain mappers', () => {
  it('maps activities, keeping nullable fields as null', () => {
    expect(
      mapActivity({
        id: 1,
        type: 'run',
        started_at: '2026-12-24T08:00:00.000Z',
        ended_at: '2026-12-24T08:30:00.000Z',
        moving_time_sec: 1800,
        distance_m: 5000,
        goal_km: 5,
        avg_pace_sec_per_km: 360,
        created_at: '2026-12-24T08:30:01.000Z',
      }),
    ).toEqual({
      id: 1,
      type: 'run',
      startedAt: '2026-12-24T08:00:00.000Z',
      endedAt: '2026-12-24T08:30:00.000Z',
      movingTimeSec: 1800,
      distanceM: 5000,
      goalKm: 5,
      avgPaceSecPerKm: 360,
      createdAt: '2026-12-24T08:30:01.000Z',
    });

    expect(
      mapActivity({
        id: 2,
        type: 'walk',
        started_at: '2026-12-24T09:00:00.000Z',
        ended_at: '2026-12-24T09:15:00.000Z',
        moving_time_sec: 900,
        distance_m: 0,
        goal_km: null,
        avg_pace_sec_per_km: null,
        created_at: '2026-12-24T09:15:01.000Z',
      }),
    ).toEqual({
      id: 2,
      type: 'walk',
      startedAt: '2026-12-24T09:00:00.000Z',
      endedAt: '2026-12-24T09:15:00.000Z',
      movingTimeSec: 900,
      distanceM: 0,
      goalKm: null,
      avgPaceSecPerKm: null,
      createdAt: '2026-12-24T09:15:01.000Z',
    });
  });

  it('maps track points, preserving altitude and accuracy or null', () => {
    expect(
      mapTrackPoint({
        id: 10,
        activity_id: 1,
        lat: 37.7749,
        lng: -122.4194,
        altitude: 15.2,
        accuracy: 4.5,
        timestamp: '2026-12-24T08:00:05.000Z',
      }),
    ).toEqual({
      id: 10,
      activityId: 1,
      lat: 37.7749,
      lng: -122.4194,
      altitude: 15.2,
      accuracy: 4.5,
      timestamp: '2026-12-24T08:00:05.000Z',
    });

    expect(
      mapTrackPoint({
        id: 11,
        activity_id: 1,
        lat: 37.775,
        lng: -122.4195,
        altitude: null,
        accuracy: null,
        timestamp: '2026-12-24T08:00:10.000Z',
      }),
    ).toEqual({
      id: 11,
      activityId: 1,
      lat: 37.775,
      lng: -122.4195,
      altitude: null,
      accuracy: null,
      timestamp: '2026-12-24T08:00:10.000Z',
    });
  });
});
