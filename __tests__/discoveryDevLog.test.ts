/**
 * @format
 */

import {logDiscoveryDevRequest} from '../src/lib/api';

afterEach(() => {
  jest.restoreAllMocks();
});

test('dev logging fires when isDev true', () => {
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  logDiscoveryDevRequest('/api/discovery/providers?lat=6.524&lng=3.379', {
    lat: 6.5244,
    lng: 3.3792,
    q: 'electrician',
    location_source: 'cached',
  }, true);
  expect(warn).toHaveBeenCalledWith(
    '[api.dev]',
    expect.objectContaining({
      endpoint: '/api/discovery/providers',
      lat: 6.52,
      lng: 3.38,
      q: 'electrician',
      source: 'cached',
    }),
  );
});

test('dev logging does not fire when isDev false', () => {
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  logDiscoveryDevRequest('/api/discovery/providers?lat=6.524&lng=3.379', {
    lat: 6.5244,
    lng: 3.3792,
    q: 'electrician',
  }, false);
  expect(warn).not.toHaveBeenCalled();
});
