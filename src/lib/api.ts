import {API_BASE_URL} from '../config/api';
import {
  ApiAuthError,
  ApiNetworkError,
  ApiRateLimitError,
  ApiValidationError,
} from './apiErrors';

export {
  ApiAuthError,
  ApiError,
  ApiNetworkError,
  ApiRateLimitError,
  ApiValidationError,
} from './apiErrors';

export type ApiEnvelopeError = {
  status: 'error';
  code: string;
  message: string;
};

export type ApiResult<T> =
  | {ok: true; data: T; status: number}
  | {ok: false; error: ApiEnvelopeError; status: number};

export type DiscoveryProvider = {
  provider_id: number;
  display_name: string | null;
  approximate_distance_km: number | null;
  is_live_nearby: boolean;
  availability_label: string;
  coverage_label?: string;
};

export type DiscoveryResponse = {
  data: DiscoveryProvider[];
  next_cursor: number | null;
};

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

function fallbackErrorForStatus(status: number): ApiEnvelopeError {
  if (status === 422) {
    return {
      status: 'error',
      code: 'location_required',
      message: 'We need your location to check which providers serve your area.',
    };
  }
  if (status === 429) {
    return {
      status: 'error',
      code: 'too_many_requests',
      message: 'Too many requests. Please wait a moment and try again.',
    };
  }
  if (status >= 500) {
    return {
      status: 'error',
      code: 'server_error',
      message: 'Something went wrong on our side. Please try again.',
    };
  }
  return {
    status: 'error',
    code: 'http_error',
    message: 'Request failed.',
  };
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
      error: fallbackErrorForStatus(response.status),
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

export type TaxonomyCategory = {
  id: number;
  slug: string;
  name: string;
  parent_id: number | null;
};

export type TaxonomyCategoriesResponse = {
  data: Array<{
    id: number;
    parent_id: number | null;
    slug: string;
    name: string;
  }>;
};

export async function fetchTaxonomyCategories(
  limit: number = 50,
): Promise<ApiResult<TaxonomyCategoriesResponse>> {
  return apiRequest<TaxonomyCategoriesResponse>(
    `/api/taxonomy/categories?limit=${limit}`,
  );
}

export type DiscoverProvidersParams = {
  lat: number;
  lng: number;
  radius_km?: number;
  limit?: number;
  service_category_id?: number;
  q?: string;
  named_area?: string;
  /** Optional location source for __DEV__ logging only (PO Decision 5). */
  location_source?: 'gps' | 'manual' | 'cached';
};

/** @internal Exported for unit tests. */
export function logDiscoveryDevRequest(
  path: string,
  params: DiscoverProvidersParams,
  isDev: boolean = typeof __DEV__ !== 'undefined' ? __DEV__ : false,
): void {
  if (!isDev) {
    return;
  }
  console.warn('[api.dev]', {
    endpoint: path.split('?')[0],
    lat: Number(params.lat.toFixed(2)),
    lng: Number(params.lng.toFixed(2)),
    q: params.q ?? null,
    source: params.location_source ?? null,
  });
}

export async function discoverProviders(
  params: DiscoverProvidersParams,
): Promise<ApiResult<DiscoveryResponse>> {
  const query = new URLSearchParams();
  query.set('lat', String(params.lat));
  query.set('lng', String(params.lng));
  query.set('radius_km', String(params.radius_km ?? 25));
  query.set('limit', String(params.limit ?? 20));
  if (params.service_category_id != null) {
    query.set('service_category_id', String(params.service_category_id));
  }
  if (params.q) {
    query.set('q', params.q);
  }
  if (params.named_area) {
    query.set('named_area', params.named_area);
  }
  const path = `/api/discovery/providers?${query.toString()}`;
  logDiscoveryDevRequest(path, params);
  return apiRequest<DiscoveryResponse>(path);
}

export function formatDistanceKm(km: number | null | undefined): string {
  if (km == null || Number.isNaN(km)) {
    return 'Distance unknown';
  }
  if (km < 1) {
    return 'Less than 1 km away';
  }
  return `${km.toFixed(1)} km away`;
}

export type OtpRequestResponse = {
  status?: string;
  expires_in_seconds: number;
};

export type OtpVerifyResponse = {
  token: string;
  user: {
    id: number;
    phone: string;
    account_status: string;
  };
};

function parseRetryAfter(response: Response): number {
  const header = response.headers?.get?.('Retry-After');
  const parsed = header != null ? Number(header) : NaN;
  if (Number.isFinite(parsed) && parsed > 0) {
    return Math.ceil(parsed);
  }
  return 60;
}

async function readJsonBody(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

function envelopeMessage(body: unknown, fallback: string): string {
  if (body && typeof body === 'object') {
    const message = (body as {message?: unknown}).message;
    if (typeof message === 'string' && message.trim()) {
      return message;
    }
  }
  return fallback;
}

/**
 * Request an SMS OTP. Does not log the phone number.
 * Caller owns navigation / UX.
 */
export async function requestOtp(
  phone: string,
): Promise<OtpRequestResponse> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}/api/auth/otp/request`, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({phone}),
    });
  } catch {
    throw new ApiNetworkError(
      "Couldn't connect. Check your internet and try again.",
    );
  }

  const body = await readJsonBody(response);

  if (response.status === 429) {
    throw new ApiRateLimitError(parseRetryAfter(response));
  }

  if (response.status === 422) {
    throw new ApiValidationError(
      envelopeMessage(
        body,
        'That phone number does not look right. Check the digits and try again.',
      ),
    );
  }

  if (!response.ok) {
    throw new ApiNetworkError(
      "Couldn't send a code. Check your internet and try again.",
    );
  }

  const data = body as Partial<OtpRequestResponse> | null;
  if (
    !data ||
    typeof data.expires_in_seconds !== 'number' ||
    !Number.isFinite(data.expires_in_seconds)
  ) {
    throw new ApiNetworkError(
      "Couldn't send a code. Check your internet and try again.",
    );
  }

  return {expires_in_seconds: data.expires_in_seconds, status: data.status};
}

/**
 * Verify OTP and return token + user. Does NOT store the token —
 * caller must call saveToken / AuthContext.login.
 */
export async function verifyOtp(
  phone: string,
  code: string,
): Promise<OtpVerifyResponse> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}/api/auth/otp/verify`, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({phone, code}),
    });
  } catch {
    throw new ApiNetworkError(
      "Couldn't verify. Check your internet and try again.",
    );
  }

  const body = await readJsonBody(response);

  if (response.status === 429) {
    throw new ApiRateLimitError(parseRetryAfter(response));
  }

  // Backend uses 422 for wrong/exhausted codes; also accept 401.
  if (response.status === 401 || response.status === 422) {
    const codeName =
      body && typeof body === 'object'
        ? String((body as {code?: unknown}).code ?? '')
        : '';
    if (codeName === 'otp_attempts_exhausted') {
      throw new ApiAuthError(
        'Too many incorrect attempts. Please request a new code.',
        0,
      );
    }
    const attemptsRaw =
      body && typeof body === 'object'
        ? (body as {attempts_remaining?: unknown}).attempts_remaining
        : undefined;
    const attemptsRemaining =
      typeof attemptsRaw === 'number' ? attemptsRaw : undefined;
    throw new ApiAuthError(
      'That code is incorrect. Please try again.',
      attemptsRemaining,
    );
  }

  if (!response.ok) {
    throw new ApiNetworkError(
      "Couldn't verify. Check your internet and try again.",
    );
  }

  const data = body as Partial<OtpVerifyResponse> | null;
  if (
    !data ||
    typeof data.token !== 'string' ||
    !data.user ||
    typeof data.user.id !== 'number'
  ) {
    throw new ApiNetworkError(
      "Couldn't verify. Check your internet and try again.",
    );
  }

  return {
    token: data.token,
    user: {
      id: data.user.id,
      phone: String(data.user.phone ?? phone),
      account_status: String(data.user.account_status ?? 'active'),
    },
  };
}
