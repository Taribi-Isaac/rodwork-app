import {API_BASE_URL} from '../config/api';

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
