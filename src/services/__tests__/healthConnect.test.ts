/// <reference types="jest" />
import { Platform } from 'react-native';
import {
  SdkAvailabilityStatus,
  aggregateRecord,
  getGrantedPermissions,
  getSdkStatus,
  initialize,
  openHealthConnectSettings,
  requestPermission,
} from 'react-native-health-connect';

import {
  checkHealthAvailability,
  fetchTodayHealth,
  fetchWeekSteps,
  hasHealthPermissions,
  localDayRange,
  openHealthSettings,
  requestHealthPermissions,
} from '../healthConnect';

jest.mock('react-native', () => ({
  Platform: {
    OS: 'android',
  },
}));

jest.mock('react-native-health-connect', () => ({
  SdkAvailabilityStatus: {
    SDK_UNAVAILABLE: 1,
    SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED: 2,
    SDK_AVAILABLE: 3,
  },
  getSdkStatus: jest.fn(),
  initialize: jest.fn(),
  getGrantedPermissions: jest.fn(),
  requestPermission: jest.fn(),
  aggregateRecord: jest.fn(),
  openHealthConnectSettings: jest.fn(),
}));

const mockPlatform = Platform as { OS: string };
const mockGetSdkStatus = getSdkStatus as jest.MockedFunction<typeof getSdkStatus>;
const mockInitialize = initialize as jest.MockedFunction<typeof initialize>;
const mockGetGrantedPermissions = getGrantedPermissions as jest.MockedFunction<
  typeof getGrantedPermissions
>;
const mockRequestPermission = requestPermission as jest.MockedFunction<
  typeof requestPermission
>;
const mockAggregateRecord = aggregateRecord as jest.MockedFunction<typeof aggregateRecord>;
const mockOpenHealthConnectSettings = openHealthConnectSettings as jest.MockedFunction<
  typeof openHealthConnectSettings
>;

describe('healthConnect service', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockPlatform.OS = 'android';
  });

  describe('localDayRange', () => {
    it('builds local midnight to 23:59:59.999 ISO range for a valid date key', () => {
      const range = localDayRange('2026-12-25');

      expect(range).toEqual({
        operator: 'between',
        startTime: new Date(2026, 11, 25, 0, 0, 0, 0).toISOString(),
        endTime: new Date(2026, 11, 25, 23, 59, 59, 999).toISOString(),
      });
    });

    it('throws on invalid calendar date keys', () => {
      expect(() => localDayRange('2023-02-29')).toThrow('Invalid date key');
      expect(() => localDayRange('not-a-date')).toThrow('Invalid date key');
    });
  });

  describe('checkHealthAvailability', () => {
    it('returns unavailable on non-Android without calling getSdkStatus', async () => {
      mockPlatform.OS = 'ios';

      await expect(checkHealthAvailability()).resolves.toBe('unavailable');
      expect(mockGetSdkStatus).not.toHaveBeenCalled();
    });

    it('maps SdkAvailabilityStatus constants accurately on Android', async () => {
      mockGetSdkStatus.mockResolvedValueOnce(SdkAvailabilityStatus.SDK_AVAILABLE);
      await expect(checkHealthAvailability()).resolves.toBe('available');

      mockGetSdkStatus.mockResolvedValueOnce(
        SdkAvailabilityStatus.SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED,
      );
      await expect(checkHealthAvailability()).resolves.toBe('update_required');

      mockGetSdkStatus.mockResolvedValueOnce(SdkAvailabilityStatus.SDK_UNAVAILABLE);
      await expect(checkHealthAvailability()).resolves.toBe('unavailable');
    });
  });

  describe('hasHealthPermissions', () => {
    it('returns false on non-Android without initializing', async () => {
      mockPlatform.OS = 'ios';

      await expect(hasHealthPermissions()).resolves.toBe(false);
      expect(mockInitialize).not.toHaveBeenCalled();
    });

    it('returns false when initialize returns false', async () => {
      mockInitialize.mockResolvedValueOnce(false);

      await expect(hasHealthPermissions()).resolves.toBe(false);
      expect(mockGetGrantedPermissions).not.toHaveBeenCalled();
    });

    it('returns true only when read permissions for both Steps and Distance are granted', async () => {
      mockInitialize.mockResolvedValue(true);
      mockGetGrantedPermissions.mockResolvedValueOnce([
        { accessType: 'read', recordType: 'Steps' },
        { accessType: 'read', recordType: 'Distance' },
      ]);
      await expect(hasHealthPermissions()).resolves.toBe(true);

      mockGetGrantedPermissions.mockResolvedValueOnce([
        { accessType: 'read', recordType: 'Steps' },
        { accessType: 'write', recordType: 'Distance' },
      ]);
      await expect(hasHealthPermissions()).resolves.toBe(false);
    });
  });

  describe('requestHealthPermissions', () => {
    it('returns denied when Health Connect is unavailable or needs update', async () => {
      mockGetSdkStatus.mockResolvedValueOnce(
        SdkAvailabilityStatus.SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED,
      );

      await expect(requestHealthPermissions()).resolves.toBe('denied');
      expect(mockInitialize).not.toHaveBeenCalled();
      expect(mockRequestPermission).not.toHaveBeenCalled();
    });

    it('returns denied when initialize returns false', async () => {
      mockGetSdkStatus.mockResolvedValueOnce(SdkAvailabilityStatus.SDK_AVAILABLE);
      mockInitialize.mockResolvedValueOnce(false);

      await expect(requestHealthPermissions()).resolves.toBe('denied');
      expect(mockRequestPermission).not.toHaveBeenCalled();
    });

    it('requests read Steps and Distance and returns granted when both are granted', async () => {
      mockGetSdkStatus.mockResolvedValueOnce(SdkAvailabilityStatus.SDK_AVAILABLE);
      mockInitialize.mockResolvedValueOnce(true);
      mockRequestPermission.mockResolvedValueOnce([
        { accessType: 'read', recordType: 'Steps' },
        { accessType: 'read', recordType: 'Distance' },
      ]);

      await expect(requestHealthPermissions()).resolves.toBe('granted');
      expect(mockRequestPermission).toHaveBeenCalledWith([
        { accessType: 'read', recordType: 'Steps' },
        { accessType: 'read', recordType: 'Distance' },
      ]);
    });

    it('returns denied when only partial permissions are granted', async () => {
      mockGetSdkStatus.mockResolvedValueOnce(SdkAvailabilityStatus.SDK_AVAILABLE);
      mockInitialize.mockResolvedValueOnce(true);
      mockRequestPermission.mockResolvedValueOnce([
        { accessType: 'read', recordType: 'Steps' },
      ]);

      await expect(requestHealthPermissions()).resolves.toBe('denied');
    });
  });

  describe('fetchTodayHealth', () => {
    it('aggregates Steps and Distance over the local day range', async () => {
      mockAggregateRecord
        .mockResolvedValueOnce({ COUNT_TOTAL: 6420, dataOrigins: [] } as never)
        .mockResolvedValueOnce({
          DISTANCE: { inMeters: 4850.5 },
          dataOrigins: [],
        } as never);

      const totals = await fetchTodayHealth('2026-12-25');

      const expectedRange = localDayRange('2026-12-25');
      expect(mockAggregateRecord).toHaveBeenNthCalledWith(1, {
        recordType: 'Steps',
        timeRangeFilter: expectedRange,
      });
      expect(mockAggregateRecord).toHaveBeenNthCalledWith(2, {
        recordType: 'Distance',
        timeRangeFilter: expectedRange,
      });
      expect(totals).toEqual({ steps: 6420, distanceM: 4850.5 });
    });

    it('defaults missing or invalid aggregate totals to 0', async () => {
      mockAggregateRecord
        .mockResolvedValueOnce({ dataOrigins: [] } as never)
        .mockResolvedValueOnce({ DISTANCE: undefined, dataOrigins: [] } as never);

      await expect(fetchTodayHealth('2026-12-25')).resolves.toEqual({
        steps: 0,
        distanceM: 0,
      });
    });
  });

  describe('fetchWeekSteps', () => {
    it('aggregates 7 local days oldest-first in parallel', async () => {
      const counts = [4000, 5200, 8100, undefined, 9000, 7300, 6400];
      counts.forEach((count) => {
        mockAggregateRecord.mockResolvedValueOnce({
          COUNT_TOTAL: count,
          dataOrigins: [],
        } as never);
      });

      const week = await fetchWeekSteps('2026-12-25');

      expect(mockAggregateRecord).toHaveBeenCalledTimes(7);
      expect(week).toEqual([
        { date: '2026-12-19', steps: 4000 },
        { date: '2026-12-20', steps: 5200 },
        { date: '2026-12-21', steps: 8100 },
        { date: '2026-12-22', steps: 0 },
        { date: '2026-12-23', steps: 9000 },
        { date: '2026-12-24', steps: 7300 },
        { date: '2026-12-25', steps: 6400 },
      ]);
      expect(mockAggregateRecord).toHaveBeenNthCalledWith(1, {
        recordType: 'Steps',
        timeRangeFilter: localDayRange('2026-12-19'),
      });
      expect(mockAggregateRecord).toHaveBeenNthCalledWith(7, {
        recordType: 'Steps',
        timeRangeFilter: localDayRange('2026-12-25'),
      });
    });
  });

  describe('openHealthSettings', () => {
    it('returns false on non-Android without calling openHealthConnectSettings', () => {
      mockPlatform.OS = 'ios';

      expect(openHealthSettings()).toBe(false);
      expect(mockOpenHealthConnectSettings).not.toHaveBeenCalled();
    });

    it('opens Health Connect settings on Android and returns true', () => {
      expect(openHealthSettings()).toBe(true);
      expect(mockOpenHealthConnectSettings).toHaveBeenCalledTimes(1);
    });

    it('catches native errors and returns false', () => {
      mockOpenHealthConnectSettings.mockImplementationOnce(() => {
        throw new Error('Activity not found');
      });

      expect(openHealthSettings()).toBe(false);
    });
  });
});
