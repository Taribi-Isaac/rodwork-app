/**
 * @format
 */

import {
  ApiAuthError,
  ApiNetworkError,
  ApiRateLimitError,
  ApiValidationError,
  authorizeCall,
  handoffCall,
  reportHandoffOutcome,
  setBearerToken,
} from '../src/lib/api';

beforeEach(() => {
  setBearerToken('tok_test');
  jest.clearAllMocks();
});

function jsonResponse(status: number, body: unknown, headers?: HeadersInit) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: {
      get: (name: string) => new Headers(headers).get(name),
    },
    json: async () => body,
  };
}

test('authorizeCall allow returns decision allow', async () => {
  global.fetch = jest.fn().mockResolvedValue(
    jsonResponse(200, {
      decision: 'allow',
      authorisation_token: 'auth_tok',
      expires_at: '2026-01-01T00:00:30Z',
      provider: {id: 1, display_name: 'Ada', phone_masked: '***5678'},
    }),
  ) as unknown as typeof fetch;

  const result = await authorizeCall(1, 6.5, 3.3, 9, 'idem_12345678');
  expect(result.decision).toBe('allow');
  if (result.decision === 'allow') {
    expect(result.authorisation_token).toBe('auth_tok');
  }
});

test('authorizeCall deny returns label', async () => {
  global.fetch = jest.fn().mockResolvedValue(
    jsonResponse(200, {
      decision: 'deny',
      provider_unavailable_label: 'Provider unavailable',
      reason_code: 'outside_declared_coverage',
    }),
  ) as unknown as typeof fetch;

  const result = await authorizeCall(1, 6.5, 3.3, 9, 'idem_deny_01');
  expect(result.decision).toBe('deny');
  if (result.decision === 'deny') {
    expect(result.provider_unavailable_label).toBe('Provider unavailable');
  }
});

test('authorizeCall 422 location_required', async () => {
  global.fetch = jest.fn().mockResolvedValue(
    jsonResponse(422, {
      status: 'error',
      code: 'location_required',
      message: 'We need your location to check which providers serve your area.',
    }),
  ) as unknown as typeof fetch;

  await expect(
    authorizeCall(1, 6.5, 3.3, 9, 'idem_loc_01'),
  ).rejects.toMatchObject({
    name: 'ApiValidationError',
    code: 'location_required',
  });
  await expect(
    authorizeCall(1, 6.5, 3.3, 9, 'idem_loc_01'),
  ).rejects.toBeInstanceOf(ApiValidationError);
});

test('authorizeCall 429 throws ApiRateLimitError', async () => {
  global.fetch = jest.fn().mockResolvedValue(
    jsonResponse(
      429,
      {status: 'error', code: 'too_many_requests', message: 'slow'},
      {'Retry-After': '20'},
    ),
  ) as unknown as typeof fetch;

  await expect(
    authorizeCall(1, 6.5, 3.3, 9, 'idem_rate_01'),
  ).rejects.toBeInstanceOf(ApiRateLimitError);
});

test('authorizeCall 401 throws ApiAuthError', async () => {
  global.fetch = jest.fn().mockResolvedValue(
    jsonResponse(401, {
      status: 'error',
      code: 'unauthenticated',
      message: 'Authentication required.',
    }),
  ) as unknown as typeof fetch;

  await expect(
    authorizeCall(1, 6.5, 3.3, 9, 'idem_auth_01'),
  ).rejects.toBeInstanceOf(ApiAuthError);
});

test('authorizeCall network error', async () => {
  global.fetch = jest
    .fn()
    .mockRejectedValue(new Error('offline')) as unknown as typeof fetch;
  await expect(
    authorizeCall(1, 6.5, 3.3, 9, 'idem_net_01'),
  ).rejects.toBeInstanceOf(ApiNetworkError);
});

test('handoffCall success returns tel_uri and handoff_token', async () => {
  global.fetch = jest.fn().mockResolvedValue(
    jsonResponse(200, {
      tel_uri: 'tel:+2348010000000',
      dialler_handoff_state: 'attempted',
      handoff_token: 'handoff_abc',
    }),
  ) as unknown as typeof fetch;

  const result = await handoffCall('auth_tok');
  expect(result.handoff_token).toBe('handoff_abc');
  expect(result.tel_uri.startsWith('tel:')).toBe(true);
});

test('handoffCall token_expired throws ApiAuthError', async () => {
  global.fetch = jest.fn().mockResolvedValue(
    jsonResponse(422, {
      status: 'error',
      code: 'token_expired',
      message: 'Authorisation token has expired.',
    }),
  ) as unknown as typeof fetch;

  await expect(handoffCall('old')).rejects.toMatchObject({
    name: 'ApiAuthError',
    code: 'token_expired',
  });
});

test('reportHandoffOutcome fires fetch without throwing', () => {
  global.fetch = jest.fn().mockRejectedValue(new Error('fail')) as unknown as typeof fetch;
  expect(() =>
    reportHandoffOutcome('handoff_abc', 'user_confirmed_call'),
  ).not.toThrow();
  expect(global.fetch).toHaveBeenCalled();
});
