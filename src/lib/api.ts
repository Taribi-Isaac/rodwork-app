import {API_BASE_URL} from '../config/api';

export type ApiEnvelopeError = {
  status: 'error';
  code: string;
  message: string;
};

export type ApiResult<T> =
  | {ok: true; data: T; status: number}
  | {ok: false; error: ApiEnvelopeError; status: number};

let bearerToken: string | null = null;

/** Session token holder (AsyncStorage for now — NOT for production secrets). */
export function setBearerToken(token: string | null): void {
  bearerToken = token;
}

export function getBearerToken(): string | null {
  return bearerToken;
}

function isEnvelopeError(value: unknown): value is ApiEnvelopeError {
  if (!value || typeof value !== 'object') {
    return false;
  }
  const v = value as Record<string, unknown>;
  return (
    v.status === 'error' &&
    typeof v.code === 'string' &&
    typeof v.message === 'string'
  );
}

/**
 * JSON fetch wrapper with optional bearer token and envelope normalisation.
 */
export async function apiRequest<T = unknown>(
  path: string,
  init: RequestInit = {},
): Promise<ApiResult<T>> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'Content-Type': 'application/json',
    ...(init.headers as Record<string, string> | undefined),
  };

  if (bearerToken) {
    headers.Authorization = `Bearer ${bearerToken}`;
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      headers,
    });
  } catch {
    return {
      ok: false,
      status: 0,
      error: {
        status: 'error',
        code: 'network_error',
        message: 'Unable to reach the server. Check your connection.',
      },
    };
  }

  let body: unknown;
  try {
    body = await response.json();
  } catch {
    return {
      ok: false,
      status: response.status,
      error: {
        status: 'error',
        code: 'malformed_response',
        message: 'The server returned an unexpected response.',
      },
    };
  }

  if (!response.ok) {
    if (isEnvelopeError(body)) {
      return {ok: false, status: response.status, error: body};
    }
    return {
      ok: false,
      status: response.status,
      error: {
        status: 'error',
        code: 'http_error',
        message: 'Request failed.',
      },
    };
  }

  if (isEnvelopeError(body)) {
    return {ok: false, status: response.status, error: body};
  }

  return {ok: true, status: response.status, data: body as T};
}

export async function getHealth(): Promise<
  ApiResult<{status: string; app: string; time: string}>
> {
  return apiRequest('/api/health');
}
