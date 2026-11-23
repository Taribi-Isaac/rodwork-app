/**
 * @format
 */

import {discoverProviders} from '../src/lib/api';

const originalFetch = global.fetch;

afterEach(() => {
  global.fetch = originalFetch;
  jest.resetAllMocks();
});

test('discoverProviders passes q in query string', async () => {
  global.fetch = jest.fn().mockResolvedValue({
    ok: true,
    status: 200,
    json: async () => ({data: [], next_cursor: null}),
  }) as unknown as typeof fetch;

  await discoverProviders({
    lat: 6.524,
    lng: 3.379,
    q: 'Electrician',
  });

  expect(global.fetch).toHaveBeenCalledWith(
    expect.stringMatching(/[?&]q=Electrician/),
    expect.any(Object),
  );
});
