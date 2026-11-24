/**
 * @format
 */

import {resolveApiBaseUrl} from '../src/config/api';

afterEach(() => {
  jest.restoreAllMocks();
});

test('dev override LAN IP wins over platform defaults', () => {
  expect(
    resolveApiBaseUrl(
      {OS: 'android', constants: {Brand: 'TECNO', Model: 'KJ5'}},
      true,
      'http://192.168.1.21:8000',
    ),
  ).toBe('http://192.168.1.21:8000');
});

test('Android emulator detection returns 10.0.2.2', () => {
  expect(
    resolveApiBaseUrl(
      {OS: 'android', constants: {Brand: 'generic', Model: 'sdk_gphone64_arm64'}},
      true,
      null,
    ),
  ).toBe('http://10.0.2.2:8000');

  expect(
    resolveApiBaseUrl(
      {OS: 'android', constants: {Brand: 'Google', Model: 'sdk_gphone64_x86_64'}},
      true,
      null,
    ),
  ).toBe('http://10.0.2.2:8000');
});

test('Android physical detection returns localhost', () => {
  expect(
    resolveApiBaseUrl(
      {OS: 'android', constants: {Brand: 'TECNO', Model: 'KJ5'}},
      true,
      null,
    ),
  ).toBe('http://localhost:8000');
});

test('iOS returns localhost', () => {
  expect(resolveApiBaseUrl({OS: 'ios'}, true, null)).toBe(
    'http://localhost:8000',
  );
});

test('unknown platform falls back to localhost and warns', () => {
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  expect(resolveApiBaseUrl({OS: 'windows'}, true, null)).toBe(
    'http://localhost:8000',
  );
  expect(warn).toHaveBeenCalled();
});

test('Production returns undefined and warns', () => {
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  expect(
    resolveApiBaseUrl(
      {OS: 'android', constants: {Brand: 'generic', Model: 'sdk'}},
      false,
      null,
    ),
  ).toBeUndefined();
  expect(warn).toHaveBeenCalled();
  expect(String(warn.mock.calls[0]?.[0])).toMatch(/Production API_BASE_URL/i);
});
