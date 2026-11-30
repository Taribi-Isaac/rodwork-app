/**
 * @format
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import Geolocation from '@react-native-community/geolocation';
import {PermissionsAndroid, Platform} from 'react-native';
import {
  clearManualLocation,
  getCurrentLocation,
  getSearchLocation,
  isLocationError,
  LOCATION_CACHE_TTL_MS,
  LocationError,
  SEARCH_LOCATION_KEY,
  setManualLocation,
} from '../src/lib/location';

const geo = Geolocation as jest.Mocked<typeof Geolocation>;

function mockGps(lat: number, lng: number) {
  jest.spyOn(PermissionsAndroid, 'request').mockResolvedValue(
    PermissionsAndroid.RESULTS.GRANTED as never,
  );
  jest.spyOn(PermissionsAndroid, 'check').mockResolvedValue(true as never);
  geo.getCurrentPosition.mockImplementation(success => {
    success(
      {
        coords: {
          latitude: lat,
          longitude: lng,
          altitude: null,
          accuracy: 10,
          altitudeAccuracy: null,
          heading: null,
          speed: null,
        },
        timestamp: Date.now(),
      },
      undefined as never,
    );
  });
}

function failWith(code: number, message: string) {
  return (_success: unknown, error: (e: {code: number; message: string}) => void) => {
    error({code, message});
  };
}

beforeEach(async () => {
  await AsyncStorage.clear();
  jest.clearAllMocks();
  Platform.OS = 'android';
  jest.spyOn(PermissionsAndroid, 'check').mockResolvedValue(true as never);
  jest.spyOn(PermissionsAndroid, 'request').mockResolvedValue(
    PermissionsAndroid.RESULTS.GRANTED as never,
  );
});

test('cached location wins over GPS', async () => {
  await setManualLocation({lat: 6.524, lng: 3.379, areaLabel: 'Lagos'});
  const loc = await getSearchLocation();
  expect(loc?.lat).toBe(6.524);
  expect(loc?.areaLabel).toBe('Lagos');
  expect(loc?.source).toBe('cached');
  expect(geo.getCurrentPosition).not.toHaveBeenCalled();
});

test('cached location <24h old returned without GPS call', async () => {
  await AsyncStorage.setItem(
    SEARCH_LOCATION_KEY,
    JSON.stringify({
      lat: 6.52,
      lng: 3.38,
      source: 'manual',
      areaLabel: 'Lagos',
      cachedAt: new Date(Date.now() - 60 * 60 * 1000).toISOString(),
    }),
  );
  const loc = await getSearchLocation();
  expect(loc?.lat).toBe(6.52);
  expect(loc?.source).toBe('cached');
  expect(geo.getCurrentPosition).not.toHaveBeenCalled();
});

test('cached location >24h old requests GPS', async () => {
  mockGps(9.076, 7.399);
  await AsyncStorage.setItem(
    SEARCH_LOCATION_KEY,
    JSON.stringify({
      lat: 6.52,
      lng: 3.38,
      source: 'manual',
      areaLabel: 'Lagos',
      cachedAt: new Date(
        Date.now() - LOCATION_CACHE_TTL_MS - 60_000,
      ).toISOString(),
    }),
  );
  const loc = await getSearchLocation();
  expect(geo.getCurrentPosition).toHaveBeenCalled();
  expect(loc?.lat).toBe(9.076);
  expect(loc?.source).toBe('gps');
});

test('malformed cache (no cachedAt) requests GPS', async () => {
  mockGps(4.815, 7.05);
  await AsyncStorage.setItem(
    SEARCH_LOCATION_KEY,
    JSON.stringify({lat: 6.52, lng: 3.38, areaLabel: 'Lagos'}),
  );
  const loc = await getSearchLocation();
  expect(geo.getCurrentPosition).toHaveBeenCalled();
  expect(loc?.lat).toBe(4.815);
});

test('GPS used when cache empty and permission granted', async () => {
  mockGps(9.076, 7.399);
  const loc = await getSearchLocation();
  expect(loc?.lat).toBe(9.076);
  expect(loc?.source).toBe('gps');
  const stored = await AsyncStorage.getItem(SEARCH_LOCATION_KEY);
  expect(stored).toContain('9.076');
  expect(stored).toContain('cachedAt');
});

test('denied permission returns null', async () => {
  jest.spyOn(PermissionsAndroid, 'request').mockResolvedValue(
    PermissionsAndroid.RESULTS.DENIED as never,
  );
  const loc = await getSearchLocation();
  expect(loc).toBeNull();
  expect(geo.getCurrentPosition).not.toHaveBeenCalled();
});

test('clearManualLocation removes cache', async () => {
  await setManualLocation({lat: 6.5, lng: 3.3, areaLabel: 'Lagos'});
  await clearManualLocation();
  expect(await AsyncStorage.getItem(SEARCH_LOCATION_KEY)).toBeNull();
});

test('getCurrentLocation Step A high accuracy succeeds immediately', async () => {
  geo.getCurrentPosition.mockImplementation((success, _error, options) => {
    expect(options?.enableHighAccuracy).toBe(true);
    expect(options?.timeout).toBe(8000);
    expect(options?.maximumAge).toBe(60000);
    success({
      coords: {
        latitude: 6.5,
        longitude: 3.4,
        altitude: null,
        accuracy: 8,
        altitudeAccuracy: null,
        heading: null,
        speed: null,
      },
      timestamp: Date.now(),
    } as never);
  });

  const fix = await getCurrentLocation();
  expect(fix).toEqual({lat: 6.5, lng: 3.4, accuracy: 'high'});
  expect(geo.getCurrentPosition).toHaveBeenCalledTimes(1);
});

test('getCurrentLocation Step A fails then Step B coarse succeeds', async () => {
  geo.getCurrentPosition.mockImplementation((success, error, options) => {
    if (options?.enableHighAccuracy) {
      error?.({code: 3, message: 'Timeout expired'} as never);
      return;
    }
    expect(options?.timeout).toBe(5000);
    expect(options?.maximumAge).toBe(300000);
    success({
      coords: {
        latitude: 6.51,
        longitude: 3.41,
        altitude: null,
        accuracy: 100,
        altitudeAccuracy: null,
        heading: null,
        speed: null,
      },
      timestamp: Date.now(),
    } as never);
  });

  const fix = await getCurrentLocation();
  expect(fix).toEqual({lat: 6.51, lng: 3.41, accuracy: 'coarse'});
  expect(geo.getCurrentPosition).toHaveBeenCalledTimes(2);
});

test('getCurrentLocation A+B fail then cache hit returns cached', async () => {
  await setManualLocation({lat: 6.6, lng: 3.5, areaLabel: 'Yaba'});
  geo.getCurrentPosition.mockImplementation(failWith(3, 'Timeout'));

  const fix = await getCurrentLocation();
  expect(fix).toEqual({lat: 6.6, lng: 3.5, accuracy: 'cached'});
  expect(geo.getCurrentPosition).toHaveBeenCalledTimes(2);
});

test('getCurrentLocation stale cache treated as miss then throws', async () => {
  await AsyncStorage.setItem(
    SEARCH_LOCATION_KEY,
    JSON.stringify({
      lat: 1,
      lng: 2,
      source: 'manual',
      areaLabel: 'Old',
      cachedAt: new Date(
        Date.now() - LOCATION_CACHE_TTL_MS - 60_000,
      ).toISOString(),
    }),
  );
  geo.getCurrentPosition.mockImplementation(failWith(3, 'Timeout'));

  await expect(getCurrentLocation()).rejects.toMatchObject({
    code: 'timeout',
  });
});

test('getCurrentLocation all fail throws classified timeout', async () => {
  geo.getCurrentPosition.mockImplementation(failWith(3, 'Timeout expired'));

  try {
    await getCurrentLocation();
    throw new Error('expected throw');
  } catch (err) {
    expect(isLocationError(err)).toBe(true);
    expect((err as LocationError).code).toBe('timeout');
    expect((err as LocationError).diagnostics.length).toBeGreaterThanOrEqual(3);
  }
});

test('getCurrentLocation permission denied classifies correctly', async () => {
  jest.spyOn(PermissionsAndroid, 'check').mockResolvedValue(false as never);
  geo.getCurrentPosition.mockImplementation(
    failWith(1, 'Location permission denied'),
  );

  await expect(getCurrentLocation()).rejects.toMatchObject({
    code: 'permission_denied',
  });
});

test('getCurrentLocation unavailable when position unavailable', async () => {
  geo.getCurrentPosition.mockImplementation(
    failWith(2, 'Position unavailable'),
  );

  await expect(getCurrentLocation()).rejects.toMatchObject({
    code: 'unavailable',
  });
});
