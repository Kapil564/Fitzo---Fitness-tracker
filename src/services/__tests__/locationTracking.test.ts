/// <reference types="jest" />
import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';

import { useRecordStore } from '@/src/store/recordStore';

import {
  BACKGROUND_LOCATION_TASK,
  requestTrackingPermissions,
  startBackgroundTracking,
  stopBackgroundTracking,
  stopTracking,
} from '../locationTracking';

jest.mock('expo-task-manager', () => ({
  defineTask: jest.fn(),
  isTaskRegisteredAsync: jest.fn(),
}));

jest.mock('expo-location', () => ({
  Accuracy: {
    High: 4,
  },
  requestForegroundPermissionsAsync: jest.fn(),
  requestBackgroundPermissionsAsync: jest.fn(),
  startLocationUpdatesAsync: jest.fn(),
  stopLocationUpdatesAsync: jest.fn(),
  watchPositionAsync: jest.fn(),
}));

const mockDefineTask = TaskManager.defineTask as jest.Mock;
const mockIsTaskRegisteredAsync = TaskManager.isTaskRegisteredAsync as jest.Mock;
const mockRequestForeground = Location.requestForegroundPermissionsAsync as jest.Mock;
const mockRequestBackground = Location.requestBackgroundPermissionsAsync as jest.Mock;
const mockStartUpdates = Location.startLocationUpdatesAsync as jest.Mock;
const mockStopUpdates = Location.stopLocationUpdatesAsync as jest.Mock;
const mockWatchPosition = Location.watchPositionAsync as jest.Mock;

describe('locationTracking service', () => {
  // Captured at module import before clearAllMocks wipes mock.calls.
  const defineTaskCalls = [...mockDefineTask.mock.calls];

  beforeEach(() => {
    jest.clearAllMocks();
    useRecordStore.getState().discardSession();
  });

  it('registers the background location task at module top-level scope', () => {
    expect(BACKGROUND_LOCATION_TASK).toBe('fitness-background-location');
    expect(defineTaskCalls).toHaveLength(1);
    expect(defineTaskCalls[0][0]).toBe(BACKGROUND_LOCATION_TASK);
    expect(typeof defineTaskCalls[0][1]).toBe('function');
  });

  it('forwards locations from the background task executor to recordStore.ingestLocations', async () => {
    const taskExecutor = defineTaskCalls[0][1] as (body: {
      data?: { locations?: Location.LocationObject[] };
      error?: { message: string } | null;
    }) => Promise<void>;

    const ingestSpy = jest.spyOn(useRecordStore.getState(), 'ingestLocations');
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});

    await taskExecutor({ data: {}, error: { message: 'GPS unavailable' } });
    expect(warnSpy).toHaveBeenCalled();
    expect(ingestSpy).not.toHaveBeenCalled();

    const sampleLoc = {
      coords: {
        latitude: 37.7749,
        longitude: -122.4194,
        altitude: 10,
        accuracy: 5,
        altitudeAccuracy: 3,
        heading: 0,
        speed: 2,
      },
      timestamp: 1_700_000_000_000,
    };

    await taskExecutor({ data: { locations: [sampleLoc] }, error: null });
    expect(ingestSpy).toHaveBeenCalledWith([sampleLoc]);

    warnSpy.mockRestore();
  });

  describe('requestTrackingPermissions', () => {
    it('returns denied without requesting background when foreground is denied', async () => {
      mockRequestForeground.mockResolvedValue({ status: 'denied' });

      await expect(requestTrackingPermissions()).resolves.toBe('denied');
      expect(mockRequestForeground).toHaveBeenCalledTimes(1);
      expect(mockRequestBackground).not.toHaveBeenCalled();
    });

    it('returns foreground_only when foreground is granted and background is denied', async () => {
      mockRequestForeground.mockResolvedValue({ status: 'granted' });
      mockRequestBackground.mockResolvedValue({ status: 'denied' });

      await expect(requestTrackingPermissions()).resolves.toBe('foreground_only');
      expect(mockRequestForeground).toHaveBeenCalledTimes(1);
      expect(mockRequestBackground).toHaveBeenCalledTimes(1);
    });

    it('returns granted when both foreground and background are granted', async () => {
      mockRequestForeground.mockResolvedValue({ status: 'granted' });
      mockRequestBackground.mockResolvedValue({ status: 'granted' });

      await expect(requestTrackingPermissions()).resolves.toBe('granted');
    });
  });

  describe('startBackgroundTracking', () => {
    it('starts background updates and foreground watcher when background permission is granted', async () => {
      const mockSub = { remove: jest.fn() };
      mockStartUpdates.mockResolvedValue(undefined);
      mockWatchPosition.mockImplementation(
        async (_opts: unknown, cb: (loc: Location.LocationObject) => void) => {
          cb({
            coords: {
              latitude: 37.7749,
              longitude: -122.4194,
              altitude: 5,
              accuracy: 4,
              altitudeAccuracy: 2,
              heading: 0,
              speed: 3,
            },
            timestamp: 1_700_000_001_000,
          });
          return mockSub;
        },
      );

      const ingestSpy = jest.spyOn(useRecordStore.getState(), 'ingestLocations');

      const watcher = await startBackgroundTracking(true);

      expect(watcher).toBe(mockSub);
      expect(mockStartUpdates).toHaveBeenCalledWith(BACKGROUND_LOCATION_TASK, {
        accuracy: Location.Accuracy.High,
        timeInterval: 3000,
        distanceInterval: 5,
        deferredUpdatesInterval: 3000,
        foregroundService: {
          notificationTitle: 'fitzo — Recording Activity',
          notificationBody: 'Tracking your route in the background.',
          notificationColor: '#208AEF',
        },
      });
      expect(mockWatchPosition).toHaveBeenCalledWith(
        {
          accuracy: Location.Accuracy.High,
          timeInterval: 2000,
          distanceInterval: 3,
        },
        expect.any(Function),
      );
      expect(ingestSpy).toHaveBeenCalledTimes(1);
    });

    it('starts only foreground watcher when background permission is not granted', async () => {
      const mockSub = { remove: jest.fn() };
      mockWatchPosition.mockResolvedValue(mockSub);

      const watcher = await startBackgroundTracking(false);

      expect(watcher).toBe(mockSub);
      expect(mockStartUpdates).not.toHaveBeenCalled();
      expect(mockWatchPosition).toHaveBeenCalledTimes(1);
    });

    it('cleans up background updates if foreground watchPositionAsync fails', async () => {
      mockStartUpdates.mockResolvedValue(undefined);
      mockWatchPosition.mockRejectedValue(new Error('Watcher failed'));
      mockIsTaskRegisteredAsync.mockResolvedValue(true);
      mockStopUpdates.mockResolvedValue(undefined);

      await expect(startBackgroundTracking(true)).rejects.toThrow('Watcher failed');
      expect(mockStopUpdates).toHaveBeenCalledWith(BACKGROUND_LOCATION_TASK);
    });
  });

  describe('stopBackgroundTracking and stopTracking', () => {
    it('stops background updates only when task is registered', async () => {
      mockIsTaskRegisteredAsync.mockResolvedValueOnce(false);
      await stopBackgroundTracking();
      expect(mockStopUpdates).not.toHaveBeenCalled();

      mockIsTaskRegisteredAsync.mockResolvedValueOnce(true);
      await stopBackgroundTracking();
      expect(mockStopUpdates).toHaveBeenCalledWith(BACKGROUND_LOCATION_TASK);
    });

    it('removes foreground watcher and stops background updates in stopTracking', async () => {
      const mockSub = { remove: jest.fn() };
      mockIsTaskRegisteredAsync.mockResolvedValue(true);
      mockStopUpdates.mockResolvedValue(undefined);

      await stopTracking(mockSub);

      expect(mockSub.remove).toHaveBeenCalledTimes(1);
      expect(mockStopUpdates).toHaveBeenCalledWith(BACKGROUND_LOCATION_TASK);
    });
  });
});
