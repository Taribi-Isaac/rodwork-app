/**
 * @format
 */

import {
  ApiAuthError,
  ApiNetworkError,
  ApiRateLimitError,
  ApiValidationError,
  requestOtp,
  verifyOtp,
} from '../src/lib/api';
import {saveToken, getToken, clearToken} from '../src/lib/secureToken';

beforeEach(async () => {
  await clearToken();
  jest.clearAllMocks();
});

function jsonResponse(status: number, body: unknown, headers?: HeadersInit) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: {
      get: (name: string) => {
        const h = new Headers(headers);
        return h.get(name);
      },
    },
    json: async () => body,
  };
}

test('requestOtp success returns expires_in_seconds', async () => {
  global.fetch = jest.fn().mockResolvedValue(
    jsonResponse(200, {status: 'sent', expires_in_seconds: 600}),
  ) as unknown as typeof fetch;

  await expect(requestOtp('+2348012345678')).resolves.toEqual({
    expires_in_seconds: 600,
    status: 'sent',
  });
});

test('requestOtp 429 throws ApiRateLimitError with retryAfter', async () => {
  global.fetch = jest.fn().mockResolvedValue(
    jsonResponse(
      429,
      {status: 'error', code: 'too_many_requests', message: 'slow down'},
      {'Retry-After': '45'},
    ),
  ) as unknown as typeof fetch;

  await expect(requestOtp('+2348012345678')).rejects.toBeInstanceOf(
    ApiRateLimitError,
  );
  try {
    await requestOtp('+2348012345678');
  } catch (err) {
    expect(err).toBeInstanceOf(ApiRateLimitError);
    expect((err as ApiRateLimitError).retryAfter).toBe(45);
  }
});

test('requestOtp network error throws ApiNetworkError', async () => {
  global.fetch = jest.fn().mockRejectedValue(new Error('offline')) as unknown as typeof fetch;
  await expect(requestOtp('+2348012345678')).rejects.toBeInstanceOf(
    ApiNetworkError,
  );
});

test('requestOtp 422 throws ApiValidationError', async () => {
  global.fetch = jest.fn().mockResolvedValue(
    jsonResponse(422, {
      status: 'error',
      code: 'validation_error',
      message: 'Invalid phone number.',
    }),
  ) as unknown as typeof fetch;

  await expect(requestOtp('bad')).rejects.toBeInstanceOf(ApiValidationError);
});

test('verifyOtp success returns token and does not auto-save', async () => {
  global.fetch = jest.fn().mockResolvedValue(
    jsonResponse(200, {
      token: 'tok_live',
      user: {id: 9, phone: '+2348012345678', account_status: 'active'},
    }),
  ) as unknown as typeof fetch;

  const result = await verifyOtp('+2348012345678', '123456');
  expect(result.token).toBe('tok_live');
  expect(result.user.id).toBe(9);
  await expect(getToken()).resolves.toBeNull();

  await saveToken(result.token);
  await expect(getToken()).resolves.toBe('tok_live');
});

test('verifyOtp 401/422 throws ApiAuthError', async () => {
  global.fetch = jest.fn().mockResolvedValue(
    jsonResponse(422, {
      status: 'error',
      code: 'otp_invalid',
      message: 'Invalid or expired code.',
    }),
  ) as unknown as typeof fetch;

  await expect(verifyOtp('+2348012345678', '000000')).rejects.toBeInstanceOf(
    ApiAuthError,
  );
});
