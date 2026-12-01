import {API_BASE_URL, logApiDevConnectionFailure} from '../config/api';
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
  is_premium?: boolean;
  is_sponsored?: boolean;
  profile_photo_url?: string | null;
};

export type DiscoveryResponse = {
  data: DiscoveryProvider[];
  next_cursor: number | null;
};

let bearerToken: string | null = null;

/**
 * In-memory session token holder only.
 * Persist via react-native-keychain (`secureToken.ts`) — never AsyncStorage.
 */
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
  if (!API_BASE_URL) {
    return {
      ok: false,
      status: 0,
      error: {
        status: 'error',
        code: 'network_error',
        message:
          'API base URL is not configured. In __DEV__, check src/config/api.ts / adb reverse.',
      },
    };
  }

  const isFormData =
    typeof FormData !== 'undefined' && init.body instanceof FormData;
  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...(init.headers as Record<string, string> | undefined),
  };
  if (!isFormData && headers['Content-Type'] == null) {
    headers['Content-Type'] = 'application/json';
  }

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
    logApiDevConnectionFailure(API_BASE_URL);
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

export type PublicProviderService = {
  id: number;
  name: string;
  slug: string;
};

export type PublicProviderReview = {
  id: number;
  rating: number;
  text: string | null;
  provider_response: string | null;
  created_at: string | null;
  customer_name_masked: string;
};

export type PublicProviderDetail = {
  id: number;
  display_name: string | null;
  profile_type: string | null;
  is_mobile: boolean;
  is_discoverable: boolean;
  is_premium?: boolean;
  premium_expires_at?: string | null;
  profile_photo_url?: string | null;
  business_photo_url?: string | null;
  bio?: string | null;
  business_name?: string | null;
  portfolio_image_urls?: string[];
  availability_label: string;
  coverage_summary: {
    label: string;
    named_areas: string[];
    is_mobile: boolean;
    covers_all_services: boolean;
  };
  services: PublicProviderService[];
  average_rating: number | null;
  total_reviews: number;
  recent_reviews: PublicProviderReview[];
};

export async function fetchPublicProvider(
  providerId: number,
): Promise<ApiResult<{provider: PublicProviderDetail}>> {
  return apiRequest<{provider: PublicProviderDetail}>(
    `/api/providers/${providerId}`,
  );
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

export type VoiceCityLookup = Record<
  string,
  {lat: number; lng: number; display_name: string}
>;

export type VoiceSearchResponse = {
  parsed_query: string;
  parsed_lat: number;
  parsed_lng: number;
  parsed_area_label: string;
  service_category_id?: number | null;
  use_gps?: boolean;
  providers: DiscoveryProvider[];
};

/**
 * Parse a voice transcript into structured discovery params via the backend
 * intent parser, then return providers for the parsed query/location.
 */
export async function searchByVoice(
  transcript: string,
  lat: number,
  lng: number,
  cityLookup: VoiceCityLookup,
  areaLabel?: string,
): Promise<ApiResult<VoiceSearchResponse>> {
  return apiRequest<VoiceSearchResponse>('/api/voice-search', {
    method: 'POST',
    body: JSON.stringify({
      transcript,
      lat,
      lng,
      city_lookup: cityLookup,
      ...(areaLabel ? {area_label: areaLabel} : {}),
    }),
  });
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
  pending_closure?: boolean;
  closure_expires_at?: string | null;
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
    const attemptsRaw =
      body && typeof body === 'object'
        ? (body as {attempts_remaining?: unknown}).attempts_remaining
        : undefined;
    const attemptsRemaining =
      typeof attemptsRaw === 'number' ? attemptsRaw : undefined;

    if (
      codeName === 'otp_attempts_exceeded' ||
      codeName === 'otp_attempts_exhausted' ||
      attemptsRemaining === 0
    ) {
      throw new ApiAuthError(
        'Too many incorrect attempts. Please request a new code.',
        0,
        codeName || 'otp_attempts_exceeded',
      );
    }
    throw new ApiAuthError(
      'That code is incorrect. Please try again.',
      attemptsRemaining,
      codeName || 'otp_invalid',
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
    pending_closure: Boolean(
      (data as {pending_closure?: unknown}).pending_closure,
    ),
    closure_expires_at:
      typeof (data as {closure_expires_at?: unknown}).closure_expires_at ===
      'string'
        ? (data as {closure_expires_at: string}).closure_expires_at
        : null,
  };
}

export type AuthorizeAllowResponse = {
  decision: 'allow';
  authorisation_token: string;
  expires_at: string;
  provider: {
    id: number;
    display_name: string | null;
    phone_masked: string;
  };
};

export type AuthorizeDenyResponse = {
  decision: 'deny';
  provider_unavailable_label: string;
  reason_code: string;
};

export type AuthorizeCallResponse =
  | AuthorizeAllowResponse
  | AuthorizeDenyResponse;

export type HandoffResponse = {
  tel_uri: string;
  dialler_handoff_state: string;
  handoff_token: string;
};

function authHeaders(): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'Content-Type': 'application/json',
  };
  if (bearerToken) {
    headers.Authorization = `Bearer ${bearerToken}`;
  }
  return headers;
}

export type RecentContactApiRow = {
  id: number;
  provider_id: number;
  display_name: string | null;
  photo_url: string | null;
  created_at: string | null;
  provider_facing_visible_until: string | null;
  has_review: boolean;
};

export type RecentContactsResponse = {
  data: RecentContactApiRow[];
  meta: {
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
  };
};

export async function fetchRecentContacts(
  page = 1,
  perPage = 20,
): Promise<ApiResult<RecentContactsResponse>> {
  const qs = new URLSearchParams({
    page: String(page),
    per_page: String(perPage),
  });
  return apiRequest<RecentContactsResponse>(`/api/contacts/recent?${qs}`);
}

export async function closeAccount(
  reason: string,
): Promise<ApiResult<{success: boolean; expires_at?: string}>> {
  return apiRequest<{success: boolean; expires_at?: string}>(
    '/api/account/close',
    {
      method: 'POST',
      body: JSON.stringify({reason}),
    },
  );
}

export async function cancelAccountClosure(): Promise<
  ApiResult<{success: boolean}>
> {
  return apiRequest<{success: boolean}>('/api/account/cancel-closure', {
    method: 'POST',
    body: JSON.stringify({}),
  });
}

export async function initiateContact(
  providerId: number,
): Promise<{contact_reference_id: number}> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}/api/contacts/initiate`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({provider_id: providerId}),
    });
  } catch {
    throw new ApiNetworkError(
      "Couldn't start the call. Check your internet and try again.",
    );
  }
  const body = await readJsonBody(response);
  if (response.status === 401) {
    throw new ApiAuthError(
      'Your session expired. Please log in again.',
      undefined,
      'unauthenticated',
    );
  }
  if (!response.ok) {
    throw new ApiNetworkError(
      "Couldn't start the call. Check your internet and try again.",
    );
  }
  const id = (body as {contact_reference_id?: unknown})?.contact_reference_id;
  if (typeof id !== 'number') {
    throw new ApiNetworkError(
      "Couldn't start the call. Check your internet and try again.",
    );
  }
  return {contact_reference_id: id};
}

export async function authorizeCall(
  providerId: number,
  lat: number,
  lng: number,
  contactReferenceId: number | null,
  idempotencyKey: string,
  serviceCategoryId?: number | null,
): Promise<AuthorizeCallResponse> {
  let response: Response;
  try {
    const body: Record<string, unknown> = {
      provider_id: providerId,
      customer_lat: lat,
      customer_lng: lng,
      contact_reference_id: contactReferenceId,
      client_idempotency_key: idempotencyKey,
    };
    if (serviceCategoryId != null) {
      body.service_category_id = serviceCategoryId;
    }
    response = await fetch(`${API_BASE_URL}/api/calls/authorize`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify(body),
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
  if (response.status === 401) {
    throw new ApiAuthError(
      'Your session expired. Please log in again.',
      undefined,
      'unauthenticated',
    );
  }
  if (response.status === 422) {
    const codeName =
      body && typeof body === 'object'
        ? String((body as {code?: unknown}).code ?? '')
        : '';
    if (codeName === 'location_required') {
      throw new ApiValidationError(
        'We need your location to check which providers serve your area.',
        'location_required',
      );
    }
    throw new ApiValidationError(
      envelopeMessage(
        body,
        "Couldn't authorize this call. Please try again.",
      ),
      codeName || 'validation_error',
    );
  }
  if (!response.ok) {
    throw new ApiNetworkError(
      "Couldn't connect. Check your internet and try again.",
    );
  }

  const data = body as Partial<AuthorizeCallResponse> | null;
  if (!data || (data.decision !== 'allow' && data.decision !== 'deny')) {
    throw new ApiNetworkError(
      "Couldn't connect. Check your internet and try again.",
    );
  }
  return data as AuthorizeCallResponse;
}

export async function handoffCall(
  authToken: string,
): Promise<HandoffResponse> {
  let response: Response;
  try {
    response = await fetch(
      `${API_BASE_URL}/api/calls/${encodeURIComponent(authToken)}/handoff`,
      {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({}),
      },
    );
  } catch {
    throw new ApiNetworkError(
      "Couldn't connect. Check your internet and try again.",
    );
  }

  const body = await readJsonBody(response);

  if (response.status === 401 || response.status === 403) {
    throw new ApiAuthError(
      'Your session expired. Please log in again.',
      undefined,
      'unauthenticated',
    );
  }
  if (response.status === 422) {
    const codeName =
      body && typeof body === 'object'
        ? String((body as {code?: unknown}).code ?? '')
        : '';
    if (codeName === 'token_expired' || codeName === 'token_consumed') {
      throw new ApiAuthError(
        'Call session expired. Please try again.',
        undefined,
        'token_expired',
      );
    }
    throw new ApiAuthError(
      envelopeMessage(body, 'Call session expired. Please try again.'),
      undefined,
      codeName || 'auth_error',
    );
  }
  if (!response.ok) {
    throw new ApiNetworkError(
      "Couldn't connect. Check your internet and try again.",
    );
  }

  const data = body as Partial<HandoffResponse> | null;
  if (!data || typeof data.tel_uri !== 'string' || typeof data.handoff_token !== 'string') {
    throw new ApiNetworkError(
      "Couldn't connect. Check your internet and try again.",
    );
  }
  return {
    tel_uri: data.tel_uri,
    dialler_handoff_state: String(data.dialler_handoff_state ?? 'attempted'),
    handoff_token: data.handoff_token,
  };
}

export type HandoffOutcome =
  | 'user_confirmed_call'
  | 'user_cancelled'
  | 'os_unavailable'
  | 'unknown';

/** Fire-and-forget outcome report. Never blocks UI; never logs tokens. */
export function reportHandoffOutcome(
  handoffToken: string,
  outcome: HandoffOutcome,
): void {
  fetch(`${API_BASE_URL}/api/calls/handoff-outcome`, {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify({
      handoff_token: handoffToken,
      outcome,
    }),
  }).catch(() => {
    if (typeof __DEV__ !== 'undefined' && __DEV__) {
      console.warn('[api.dev] handoff-outcome failed');
    }
  });
}

export function makeIdempotencyKey(): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${Date.now()}_${rand}`;
}

export type ProviderOnboardingProfile = {
  id: number;
  display_name: string | null;
  profile_type: string | null;
  is_mobile: boolean;
  is_discoverable: boolean;
  is_premium?: boolean;
  premium_expires_at?: string | null;
  recovery_email_required_by?: string | null;
  bio?: string | null;
  business_name?: string | null;
  profile_photo_url?: string | null;
  business_photo_url?: string | null;
  portfolio_image_urls?: string[];
  service_category_ids?: number[];
};

export type EditableProviderProfile = {
  id: number;
  display_name: string | null;
  business_name: string | null;
  bio: string | null;
  profile_type: string | null;
  is_mobile: boolean;
  phone: string | null;
  recovery_email: string | null;
  recovery_email_verified_at: string | null;
  profile_photo_url: string | null;
  business_photo_url: string | null;
  portfolio_images: string[];
  portfolio_image_urls: string[];
  service_category_ids?: number[];
};

export type Plan = {
  id: number;
  name: string;
  type: 'premium' | 'promotion' | string;
  price: number;
  price_ngn: number;
  duration_days: number;
  is_active: boolean;
};

export type PlansResponse = {
  data: Plan[];
  by_type: {
    premium: Plan[];
    promotion: Plan[];
    [key: string]: Plan[];
  };
};

export type PremiumInitializeResponse = {
  authorization_url: string;
  access_code: string;
  reference: string;
  public_key: string;
  amount: number;
  currency: string;
  purpose?: string;
  plan_id?: number;
  discount_applied?: boolean;
  discount_amount?: number;
  list_amount?: number;
};

export type PremiumVerifyResponse = {
  success: boolean;
  status: string;
  reference: string;
  purpose?: string;
  plan_id?: number | null;
  is_premium?: boolean;
  premium_expires_at?: string | null;
  promotion?: {
    id: number;
    starts_at: string | null;
    ends_at: string | null;
    status: string;
    service_category_id: number | null;
  } | null;
};

export type ProviderPromotion = {
  id: number;
  status: string;
  starts_at: string | null;
  ends_at: string | null;
  is_active: boolean;
  service_category: {id: number; name: string; slug: string} | null;
};

export type ProviderPromotionsResponse = {
  data: ProviderPromotion[];
  active: ProviderPromotion[];
  is_premium?: boolean;
  premium_discount_percent?: number;
};

export type LocationShareCreateResponse = {
  share_token: string;
  expires_at: string | null;
};

export type LocationShareTrackResponse = {
  lat: number;
  lng: number;
  expires_at: string | null;
  customer_first_name: string;
};

export type ProviderActiveShare = {
  token: string;
  lat: number;
  lng: number;
  expires_at: string | null;
  customer_first_name: string;
  minutes_remaining: number;
};

export async function createLocationShare(input: {
  provider_id: number;
  duration_minutes: 15 | 30 | 60 | 120;
  lat: number;
  lng: number;
}): Promise<ApiResult<LocationShareCreateResponse>> {
  return apiRequest<LocationShareCreateResponse>('/api/location/share', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function revokeLocationShare(
  token: string,
): Promise<ApiResult<{status: string}>> {
  return apiRequest<{status: string}>(
    `/api/location/revoke/${encodeURIComponent(token)}`,
    {method: 'POST', body: JSON.stringify({})},
  );
}

export async function trackLocationShare(
  token: string,
): Promise<ApiResult<LocationShareTrackResponse>> {
  return apiRequest<LocationShareTrackResponse>(
    `/api/location/track/${encodeURIComponent(token)}`,
  );
}

export async function fetchProviderActiveShares(): Promise<
  ApiResult<{data: ProviderActiveShare[]}>
> {
  return apiRequest<{data: ProviderActiveShare[]}>(
    '/api/provider/active-shares',
  );
}

export async function fetchPlans(): Promise<ApiResult<PlansResponse>> {
  return apiRequest<PlansResponse>('/api/plans');
}

export async function uploadProviderPhoto(input: {
  type: 'profile' | 'business';
  uri: string;
  fileName?: string | null;
  typeMime?: string | null;
}): Promise<ApiResult<{photo_url: string; type: string}>> {
  const form = new FormData();
  form.append('type', input.type);
  const name =
    input.fileName && input.fileName.trim() !== ''
      ? input.fileName
      : `photo_${Date.now()}.jpg`;
  const mime =
    input.typeMime && input.typeMime.trim() !== ''
      ? input.typeMime
      : 'image/jpeg';
  form.append('photo', {
    uri: input.uri,
    name,
    type: mime,
  } as unknown as Blob);

  return apiRequest<{photo_url: string; type: string}>(
    '/api/provider/upload-photo',
    {
      method: 'POST',
      body: form,
    },
  );
}

export async function deleteProviderPhoto(
  type: 'profile' | 'business',
): Promise<ApiResult<{success: boolean; type: string}>> {
  return apiRequest<{success: boolean; type: string}>(
    `/api/provider/upload-photo/${type}`,
    {method: 'DELETE', body: JSON.stringify({})},
  );
}

export async function getEditableProviderProfile(): Promise<
  ApiResult<{profile: EditableProviderProfile}>
> {
  return apiRequest<{profile: EditableProviderProfile}>('/api/provider/profile');
}

export async function updateProviderProfile(input: {
  display_name: string;
  business_name?: string | null;
  recovery_email?: string | null;
  bio?: string | null;
  service_category_ids?: number[];
}): Promise<
  ApiResult<{
    profile: EditableProviderProfile;
    requires_email_verification?: boolean;
  }>
> {
  return apiRequest<{
    profile: EditableProviderProfile;
    requires_email_verification?: boolean;
  }>('/api/provider/profile', {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
}

export async function uploadPortfolioImage(input: {
  uri: string;
  fileName?: string | null;
  typeMime?: string | null;
  index?: number;
}): Promise<
  ApiResult<{portfolio_images: string[]; portfolio_image_urls: string[]}>
> {
  const form = new FormData();
  const name =
    input.fileName && input.fileName.trim() !== ''
      ? input.fileName
      : `portfolio_${Date.now()}.jpg`;
  const mime =
    input.typeMime && input.typeMime.trim() !== ''
      ? input.typeMime
      : 'image/jpeg';
  form.append('image', {
    uri: input.uri,
    name,
    type: mime,
  } as unknown as Blob);
  if (typeof input.index === 'number') {
    form.append('index', String(input.index));
  }

  return apiRequest<{
    portfolio_images: string[];
    portfolio_image_urls: string[];
  }>('/api/provider/portfolio', {
    method: 'POST',
    body: form,
  });
}

export async function deletePortfolioImage(
  index: number,
): Promise<
  ApiResult<{portfolio_images: string[]; portfolio_image_urls: string[]}>
> {
  return apiRequest<{
    portfolio_images: string[];
    portfolio_image_urls: string[];
  }>(`/api/provider/portfolio/${index}`, {
    method: 'DELETE',
    body: JSON.stringify({}),
  });
}

export async function initializePremiumPayment(
  planId: number,
): Promise<ApiResult<PremiumInitializeResponse>> {
  return apiRequest<PremiumInitializeResponse>('/api/payments/initialize', {
    method: 'POST',
    body: JSON.stringify({plan_id: planId}),
  });
}

export async function verifyPremiumPayment(
  reference: string,
): Promise<ApiResult<PremiumVerifyResponse>> {
  return apiRequest<PremiumVerifyResponse>('/api/payments/verify', {
    method: 'POST',
    body: JSON.stringify({reference}),
  });
}

export async function fetchProviderPromotions(): Promise<
  ApiResult<ProviderPromotionsResponse>
> {
  return apiRequest<ProviderPromotionsResponse>('/api/provider/promotions');
}

export type ProviderOnboardingSnapshot = {
  state: string;
  next: Array<{step: string; label: string}>;
  profile?: ProviderOnboardingProfile;
};

export type ProviderDetailsPayload = {
  display_name: string;
  profile_type: 'individual' | 'business';
  is_mobile: boolean;
};

export type ProviderAvailabilityResponse = {
  is_available: boolean;
  unavailable_reason: string | null;
  label: string;
};

export type ProviderCoverageArea = {
  id: number;
  provider_id: number;
  service_category_id: number | null;
  area_type: string;
  named_area: string | null;
  centroid_lat?: string | number | null;
  centroid_lng?: string | number | null;
  radius_meters?: number | null;
  is_active: boolean;
};

export async function startProviderOnboarding(): Promise<
  ApiResult<ProviderOnboardingSnapshot>
> {
  return apiRequest<ProviderOnboardingSnapshot>(
    '/api/provider/onboarding/start',
    {method: 'POST', body: JSON.stringify({})},
  );
}

export async function getProviderOnboardingState(): Promise<
  ApiResult<ProviderOnboardingSnapshot>
> {
  return apiRequest<ProviderOnboardingSnapshot>(
    '/api/provider/onboarding/state',
  );
}

export async function advanceProviderOnboardingStep(
  step: string,
  payload?: Record<string, unknown>,
): Promise<ApiResult<ProviderOnboardingSnapshot>> {
  return apiRequest<ProviderOnboardingSnapshot>(
    '/api/provider/onboarding/step',
    {
      method: 'POST',
      body: JSON.stringify({
        step,
        ...(payload ? {payload} : {}),
      }),
    },
  );
}

export async function requestProviderRecoveryEmail(
  email: string,
): Promise<ApiResult<{status: string; expires_in_seconds?: number}>> {
  return apiRequest('/api/provider/onboarding/recovery-email/request', {
    method: 'POST',
    body: JSON.stringify({email}),
  });
}

export async function verifyProviderRecoveryEmail(
  token: string,
): Promise<ApiResult<{status: string}>> {
  return apiRequest('/api/provider/onboarding/recovery-email/verify', {
    method: 'POST',
    body: JSON.stringify({token}),
  });
}

export type UserRecoveryEmailStatus = {
  recovery_email: string | null;
  recovery_email_verified_at: string | null;
};

/** Canonical recovery-email status for customers and providers (M28.2). */
export async function getUserRecoveryEmail(): Promise<
  ApiResult<UserRecoveryEmailStatus>
> {
  return apiRequest<UserRecoveryEmailStatus>('/api/user/recovery-email');
}

export async function requestUserRecoveryEmail(
  email: string,
): Promise<ApiResult<{success: boolean; expires_in: number}>> {
  return apiRequest('/api/user/recovery-email/request', {
    method: 'POST',
    body: JSON.stringify({email}),
  });
}

export async function verifyUserRecoveryEmail(
  email: string,
  code: string,
): Promise<ApiResult<{success: boolean}>> {
  return apiRequest('/api/user/recovery-email/verify', {
    method: 'POST',
    body: JSON.stringify({email, code}),
  });
}

export async function getProviderAvailability(): Promise<
  ApiResult<ProviderAvailabilityResponse>
> {
  return apiRequest<ProviderAvailabilityResponse>('/api/provider/availability');
}

export async function putProviderAvailability(
  isAvailable: boolean,
  unavailableReason?: string | null,
): Promise<ApiResult<ProviderAvailabilityResponse>> {
  return apiRequest<ProviderAvailabilityResponse>(
    '/api/provider/availability',
    {
      method: 'PUT',
      body: JSON.stringify({
        is_available: isAvailable,
        ...(isAvailable
          ? {}
          : {unavailable_reason: unavailableReason ?? 'paused'}),
      }),
    },
  );
}

/** Alias used by provider availability UI (M12b). */
export async function updateAvailability(
  isAvailable: boolean,
  unavailableReason?: string,
): Promise<ApiResult<ProviderAvailabilityResponse>> {
  return putProviderAvailability(isAvailable, unavailableReason);
}

export async function listProviderCoverage(
  limit: number = 20,
): Promise<ApiResult<{coverage: ProviderCoverageArea[]}>> {
  return apiRequest<{coverage: ProviderCoverageArea[]}>(
    `/api/provider/coverage?limit=${limit}`,
  );
}

/**
 * Create or update an active radius coverage using the provider's current
 * lat/lng as the centroid.
 */
export async function setCoverage(
  radiusMeters: number,
  lat: number,
  lng: number,
): Promise<ApiResult<{coverage: ProviderCoverageArea}>> {
  if (
    typeof lat !== 'number' ||
    typeof lng !== 'number' ||
    !Number.isFinite(lat) ||
    !Number.isFinite(lng)
  ) {
    return {
      ok: false,
      status: 0,
      error: {
        status: 'error',
        code: 'coverage_incomplete',
        message: 'Your location is required to set a service radius.',
      },
    };
  }

  const payload = {
    area_type: 'radius' as const,
    centroid_lat: lat,
    centroid_lng: lng,
    radius_meters: Math.round(radiusMeters),
  };

  if (__DEV__) {
    // eslint-disable-next-line no-console
    console.log('[coverage] setCoverage request', payload);
  }

  // Backend upserts active radius on POST — avoid GET→POST races.
  const result = await apiRequest<{coverage: ProviderCoverageArea}>(
    '/api/provider/coverage',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
  );

  if (__DEV__) {
    // eslint-disable-next-line no-console
    console.log(
      '[coverage] setCoverage response',
      result.ok ? {ok: true, id: result.data.coverage?.id} : result,
    );
  }

  return result;
}

export type ProviderLocationResponse = {
  observed?: boolean;
  [key: string]: unknown;
};

/** Foreground GPS ping for mobile providers. */
export async function postLocation(
  lat: number,
  lng: number,
  accuracyMeters?: number | null,
): Promise<ApiResult<ProviderLocationResponse>> {
  return apiRequest<ProviderLocationResponse>('/api/provider/location', {
    method: 'POST',
    body: JSON.stringify({
      lat,
      lng,
      ...(accuracyMeters != null ? {accuracy_meters: accuracyMeters} : {}),
      captured_at: new Date().toISOString(),
    }),
  });
}

export type ReviewPayload = {
  id: number;
  rating: number;
  text: string | null;
  provider_response: string | null;
  created_at: string | null;
  customer_name_masked: string;
  customer_user_id?: number;
};

export type ReportReasonCategory =
  | 'no_show'
  | 'unprofessional'
  | 'fraud'
  | 'safety'
  | 'other';

export type ProviderReviewsResponse = {
  data: ReviewPayload[];
  average_rating: number | null;
  total: number;
  current_page: number;
  last_page: number;
  per_page: number;
};

export async function createReview(input: {
  provider_id: number;
  contact_reference_id: number;
  rating: number;
  text?: string | null;
}): Promise<ApiResult<{review: ReviewPayload}>> {
  return apiRequest<{review: ReviewPayload}>('/api/reviews', {
    method: 'POST',
    body: JSON.stringify({
      provider_id: input.provider_id,
      contact_reference_id: input.contact_reference_id,
      rating: input.rating,
      text: input.text ?? null,
    }),
  });
}

export async function fetchProviderReviews(
  providerId: number,
  perPage: number = 20,
): Promise<ApiResult<ProviderReviewsResponse>> {
  return apiRequest<ProviderReviewsResponse>(
    `/api/providers/${providerId}/reviews?per_page=${perPage}`,
  );
}

/** Own-profile reviews (includes customer_user_id for blocking). */
export async function fetchOwnProviderReviews(
  perPage: number = 20,
): Promise<ApiResult<ProviderReviewsResponse>> {
  return apiRequest<ProviderReviewsResponse>(
    `/api/provider/reviews?per_page=${perPage}`,
  );
}

export async function respondToReview(
  reviewId: number,
  responseText: string,
): Promise<ApiResult<{review: ReviewPayload}>> {
  return apiRequest<{review: ReviewPayload}>(
    `/api/provider/reviews/${reviewId}/response`,
    {
      method: 'POST',
      body: JSON.stringify({response_text: responseText}),
    },
  );
}

export async function createReport(input: {
  provider_id: number;
  reason_category: ReportReasonCategory;
  description?: string | null;
}): Promise<ApiResult<{ok: boolean; report: {id: number; status: string}}>> {
  return apiRequest<{ok: boolean; report: {id: number; status: string}}>(
    '/api/reports',
    {
      method: 'POST',
      body: JSON.stringify({
        provider_id: input.provider_id,
        reason_category: input.reason_category,
        description: input.description ?? null,
      }),
    },
  );
}

export async function blockCustomer(
  customerUserId: number,
): Promise<
  ApiResult<{
    ok: boolean;
    blocked: {id: number; provider_id: number; customer_user_id: number};
  }>
> {
  return apiRequest<{
    ok: boolean;
    blocked: {id: number; provider_id: number; customer_user_id: number};
  }>('/api/provider/block-customer', {
    method: 'POST',
    body: JSON.stringify({customer_user_id: customerUserId}),
  });
}
