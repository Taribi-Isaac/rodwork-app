/**
 * @format
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import Geolocation from '@react-native-community/geolocation';
import {PermissionsAndroid, Platform} from 'react-native';
import {
  clearManualLocation,
  getSearchLocation,
  LOCATION_CACHE_TTL_MS,
  SEARCH_LOCATION_KEY,
  setManualLocation,
} from '../src/lib/location';

const geo = Geolocation as jest.Mocked<typeof Geolocation>;

function mockGps(lat: number, lng: number) {
  jest.spyOn(PermissionsAndroid, 'request').mockResolvedValue(
    PermissionsAndroid.RESULTS.GRANTED as never,
  );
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

beforeEach(async () => {
  await AsyncStorage.clear();
  jest.clearAllMocks();
  Platform.OS = 'android';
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
