/**
 * @format
 */

import {
  buildCityLookupMap,
  lookupNigerianCity,
} from '../src/data/nigerianCities';

test('Lagos returns Lagos centroid', () => {
  const city = lookupNigerianCity('Lagos');
  expect(city).not.toBeNull();
  expect(city?.displayName).toBe('Lagos');
  expect(city?.lat).toBe(6.524);
  expect(city?.lng).toBe(3.379);
});

test('lagos is case-insensitive', () => {
  const city = lookupNigerianCity('lagos');
  expect(city?.displayName).toBe('Lagos');
});

test('Yaba and Ikeja resolve for voice lookup', () => {
  expect(lookupNigerianCity('Yaba')?.lat).toBe(6.5095);
  expect(lookupNigerianCity('Ikeja')?.lng).toBe(3.3515);
});

test('Narnia returns null (unrecognised)', () => {
  expect(lookupNigerianCity('Narnia')).toBeNull();
});

test('buildCityLookupMap includes yaba key for backend', () => {
  const map = buildCityLookupMap();
  expect(map.yaba).toEqual({
    lat: 6.5095,
    lng: 3.3711,
    display_name: 'Yaba',
  });
});
