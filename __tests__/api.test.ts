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
  global.fetch = jest.fn().mockRejectedValue(new Error('offline')) as unknown as typeof fetch;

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

test('apiRequest attaches bearer token when set', async () => {
  setBearerToken('test-token');
  global.fetch = jest.fn().mockResolvedValue({
    ok: true,
    status: 200,
    json: async () => ({ok: true}),
  }) as unknown as typeof fetch;

  await apiRequest('/api/health');
  expect(global.fetch).toHaveBeenCalledWith(
    expect.stringContaining('/api/health'),
    expect.objectContaining({
      headers: expect.objectContaining({
        Authorization: 'Bearer test-token',
      }),
    }),
  );
});
