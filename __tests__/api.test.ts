/**
 * @format
 */

import {apiRequest, setBearerToken} from '../src/lib/api';

const originalFetch = global.fetch;

afterEach(() => {
  global.fetch = originalFetch;
  setBearerToken(null);
  jest.resetAllMocks();
});

test('apiRequest success returns data', async () => {
  global.fetch = jest.fn().mockResolvedValue({
    ok: true,
    status: 200,
    json: async () => ({status: 'ok', app: 'rodwork-backend'}),
  }) as unknown as typeof fetch;

  const result = await apiRequest('/api/health');
  expect(result.ok).toBe(true);
  if (result.ok) {
    expect(result.data).toEqual({status: 'ok', app: 'rodwork-backend'});
  }
});

test('apiRequest network failure normalises error', async () => {
  global.fetch = jest
    .fn()
    .mockRejectedValue(new Error('offline')) as unknown as typeof fetch;

  const result = await apiRequest('/api/health');
  expect(result.ok).toBe(false);
  if (!result.ok) {
    expect(result.error.code).toBe('network_error');
    expect(result.status).toBe(0);
  }
});

test('apiRequest malformed response normalises error', async () => {
  global.fetch = jest.fn().mockResolvedValue({
    ok: true,
    status: 200,
    json: async () => {
      throw new Error('bad json');
    },
  }) as unknown as typeof fetch;

  const result = await apiRequest('/api/health');
  expect(result.ok).toBe(false);
  if (!result.ok) {
    expect(result.error.code).toBe('malformed_response');
  }
});

test('apiRequest 422 location_required is typed for UI', async () => {
  global.fetch = jest.fn().mockResolvedValue({
    ok: false,
    status: 422,
    json: async () => ({
      status: 'error',
      code: 'location_required',
      message: 'We need your location to check which providers serve your area.',
    }),
  }) as unknown as typeof fetch;

  const result = await apiRequest('/api/calls/authorize');
  expect(result.ok).toBe(false);
  if (!result.ok) {
    expect(result.status).toBe(422);
    expect(result.error.code).toBe('location_required');
    expect(result.error.message).toContain('location');
  }
});

test('apiRequest 429 rate-limit is typed for UI', async () => {
  global.fetch = jest.fn().mockResolvedValue({
    ok: false,
    status: 429,
    json: async () => ({not: 'envelope'}),
  }) as unknown as typeof fetch;

  const result = await apiRequest('/api/discovery/providers');
  expect(result.ok).toBe(false);
  if (!result.ok) {
    expect(result.status).toBe(429);
    expect(result.error.code).toBe('too_many_requests');
  }
});

test('apiRequest 5xx is typed for UI', async () => {
  global.fetch = jest.fn().mockResolvedValue({
    ok: false,
    status: 503,
    json: async () => ({not: 'envelope'}),
  }) as unknown as typeof fetch;

  const result = await apiRequest('/api/health');
  expect(result.ok).toBe(false);
  if (!result.ok) {
    expect(result.status).toBe(503);
    expect(result.error.code).toBe('server_error');
  }
});
