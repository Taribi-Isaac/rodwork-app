/**
 * @format
 */

import {lookupNigerianCity} from '../src/data/nigerianCities';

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

test('Narnia returns null (unrecognised)', () => {
  expect(lookupNigerianCity('Narnia')).toBeNull();
});
