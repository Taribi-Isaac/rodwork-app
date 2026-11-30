import {PermissionsAndroid, Platform} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Geolocation from '@react-native-community/geolocation';

export const SEARCH_LOCATION_KEY = 'rodwork.lastSearchLocation';
/** @deprecated Prefer SEARCH_LOCATION_KEY — kept for one-release migration. */
export const LEGACY_SEARCH_AREA_KEY = 'rodwork.lastSearchArea';

/** PO Decision 2B: cached search location TTL. */
export const LOCATION_CACHE_TTL_MS = 24 * 60 * 60 * 1000;

export type LocationPermissionStatus = 'granted' | 'denied' | 'restricted';

export type LocationAccuracy = 'high' | 'coarse' | 'cached';

export type LocationFix = {
  lat: number;
  lng: number;
  accuracy: LocationAccuracy;
};

export type LocationErrorCode =
  | 'permission_denied'
  | 'timeout'
  | 'unavailable';

export type LocationDiagnosticStep = {
  step: 'high' | 'coarse' | 'cache';
  outcome: 'success' | 'error' | 'hit' | 'miss';
  error?: {code?: number; message?: string} | null;
};

export class LocationError extends Error {
  readonly code: LocationErrorCode;
  readonly diagnostics: LocationDiagnosticStep[];

  constructor(
    code: LocationErrorCode,
    message: string,
    diagnostics: LocationDiagnosticStep[] = [],
  ) {
    super(message);
    this.name = 'LocationError';
    this.code = code;
    this.diagnostics = diagnostics;
  }
}

export function isLocationError(value: unknown): value is LocationError {
  return value instanceof LocationError;
}

export type SearchLocation = {
  lat: number;
  lng: number;
  source: 'gps' | 'manual' | 'cached';
  areaLabel?: string;
  /** ISO timestamp when this record was written (Decision 2B). */
  cachedAt?: string;
};

type GeoErrorLike = {code?: number; message?: string};

function normalizeGeoError(error: unknown): GeoErrorLike {
  if (!error || typeof error !== 'object') {
    return {message: String(error ?? 'unknown')};
  }
  const e = error as {code?: number; message?: string};
  return {
    code: typeof e.code === 'number' ? e.code : undefined,
    message: typeof e.message === 'string' ? e.message : undefined,
  };
}

function attemptGetPosition(options: {
  enableHighAccuracy: boolean;
  timeout: number;
  maximumAge: number;
}): Promise<{ok: true; lat: number; lng: number} | {ok: false; error: GeoErrorLike}> {
  return new Promise(resolve => {
    Geolocation.getCurrentPosition(
      position => {
        resolve({
          ok: true,
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        });
      },
      error => {
        resolve({ok: false, error: normalizeGeoError(error)});
      },
      options,
    );
  });
}

export async function requestLocationPermission(): Promise<LocationPermissionStatus> {
  if (Platform.OS === 'android') {
    try {
      const result = await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
        {
          title: 'Location permission',
          message:
            'Rodwork uses your location to find providers near you. You can type an area instead.',
          buttonPositive: 'Allow',
          buttonNegative: 'Not now',
        },
      );
      if (result === PermissionsAndroid.RESULTS.GRANTED) {
        return 'granted';
      }
      if (result === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN) {
        return 'restricted';
      }
      return 'denied';
    } catch {
      return 'denied';
    }
  }

  // iOS: permission is prompted by the OS on first getCurrentPosition.
  return 'granted';
}

async function checkLocationPermission(): Promise<LocationPermissionStatus> {
  if (Platform.OS === 'android') {
    try {
      const fine = await PermissionsAndroid.check(
        PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
      );
      if (fine) {
        return 'granted';
      }
      const coarse = await PermissionsAndroid.check(
        PermissionsAndroid.PERMISSIONS.ACCESS_COARSE_LOCATION,
      );
      return coarse ? 'granted' : 'denied';
    } catch {
      return 'denied';
    }
  }
  return 'granted';
}

/**
 * High-accuracy → coarse → fresh AsyncStorage cache.
 * Throws LocationError when all steps fail (classified for UI).
 */
export async function getCurrentLocation(): Promise<LocationFix> {
  const diagnostics: LocationDiagnosticStep[] = [];
  let lastError: GeoErrorLike | null = null;
  let sawPermissionDenied = false;
  let sawTimeout = false;

  // Step A — high accuracy (prefer fresh/recent GPS; maxAge 60s for indoors).
  const high = await attemptGetPosition({
    enableHighAccuracy: true,
    timeout: 8000,
    maximumAge: 60000,
  });
  if (high.ok) {
    diagnostics.push({step: 'high', outcome: 'success'});
    if (__DEV__) {
      // eslint-disable-next-line no-console
      console.log('[location] Step A (high): success → done');
    }
    return {lat: high.lat, lng: high.lng, accuracy: 'high'};
  }
  lastError = high.error;
  if (high.error.code === 1) {
    sawPermissionDenied = true;
  }
  if (high.error.code === 3) {
    sawTimeout = true;
  }
  diagnostics.push({step: 'high', outcome: 'error', error: high.error});

  // Step B — coarse / network (works indoors).
  const coarse = await attemptGetPosition({
    enableHighAccuracy: false,
    timeout: 5000,
    maximumAge: 300000,
  });
  if (coarse.ok) {
    diagnostics.push({step: 'coarse', outcome: 'success'});
    if (__DEV__) {
      // eslint-disable-next-line no-console
      console.log(
        `[location] Step A (high): ${JSON.stringify(high.error)} → Step B (coarse): success`,
      );
    }
    return {lat: coarse.lat, lng: coarse.lng, accuracy: 'coarse'};
  }
  lastError = coarse.error;
  if (coarse.error.code === 1) {
    sawPermissionDenied = true;
  }
  if (coarse.error.code === 3) {
    sawTimeout = true;
  }
  diagnostics.push({step: 'coarse', outcome: 'error', error: coarse.error});

  // Step C — fresh cached search location (<24h).
  const cached = await readStoredLocation();
  if (cached) {
    diagnostics.push({step: 'cache', outcome: 'hit'});
    if (__DEV__) {
      // eslint-disable-next-line no-console
      console.log(
        `[location] Step A (high): ${JSON.stringify(high.error)} → Step B (coarse): ${JSON.stringify(coarse.error)} → Step C (cache): hit`,
      );
    }
    return {lat: cached.lat, lng: cached.lng, accuracy: 'cached'};
  }
  diagnostics.push({step: 'cache', outcome: 'miss'});

  if (__DEV__) {
    // eslint-disable-next-line no-console
    console.log(
      `[location] Step A (high): ${JSON.stringify(high.error)} → Step B (coarse): ${JSON.stringify(coarse.error)} → Step C (cache): miss`,
    );
  }

  // Step D — classified failure.
  const permission = await checkLocationPermission();
  if (
    permission !== 'granted' ||
    sawPermissionDenied ||
    lastError?.code === 1
  ) {
    throw new LocationError(
      'permission_denied',
      'Location permission is off.',
      diagnostics,
    );
  }
  if (sawTimeout || lastError?.code === 3) {
    throw new LocationError(
      'timeout',
      'Location request timed out.',
      diagnostics,
    );
  }
  throw new LocationError(
    'unavailable',
    'Location is currently unavailable.',
    diagnostics,
  );
}

function isFreshCache(cachedAt: unknown): boolean {
  if (typeof cachedAt !== 'string' || cachedAt.trim() === '') {
    return false;
  }
  const ms = Date.parse(cachedAt);
  if (Number.isNaN(ms)) {
    return false;
  }
  return Date.now() - ms <= LOCATION_CACHE_TTL_MS;
}

/**
 * Read cache; returns null if missing, malformed, or older than 24h (Decision 2B).
 */
async function readStoredLocation(): Promise<SearchLocation | null> {
  try {
    const raw =
      (await AsyncStorage.getItem(SEARCH_LOCATION_KEY)) ??
      (await AsyncStorage.getItem(LEGACY_SEARCH_AREA_KEY));
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw) as Partial<SearchLocation> & {
      areaLabel?: string;
      cachedAt?: string;
    };
    if (typeof parsed?.lat !== 'number' || typeof parsed?.lng !== 'number') {
      return null;
    }
    // Old format (no cachedAt) or stale → treat as no cache.
    if (!isFreshCache(parsed.cachedAt)) {
      return null;
    }
    return {
      lat: parsed.lat,
      lng: parsed.lng,
      source:
        parsed.source === 'manual' || parsed.source === 'gps'
          ? parsed.source
          : 'cached',
      areaLabel:
        typeof parsed.areaLabel === 'string' ? parsed.areaLabel : undefined,
      cachedAt: parsed.cachedAt,
    };
  } catch {
    return null;
  }
}

async function writeStoredLocation(location: SearchLocation): Promise<void> {
  const withStamp: SearchLocation = {
    ...location,
    cachedAt: location.cachedAt ?? new Date().toISOString(),
  };
  await AsyncStorage.setItem(SEARCH_LOCATION_KEY, JSON.stringify(withStamp));
  // Keep legacy key in sync so older helpers still work during M8.2.
  await AsyncStorage.setItem(
    LEGACY_SEARCH_AREA_KEY,
    JSON.stringify({
      lat: withStamp.lat,
      lng: withStamp.lng,
      areaLabel: withStamp.areaLabel ?? 'your current location',
      cachedAt: withStamp.cachedAt,
    }),
  );
}

/**
 * Cached (fresh &lt;24h) → GPS → null. Manual entries in cache always win (Decision 1C).
 */
export async function getSearchLocation(): Promise<SearchLocation | null> {
  const cached = await readStoredLocation();
  if (cached) {
    return {
      ...cached,
      source: 'cached',
      areaLabel: cached.areaLabel ?? 'your current location',
    };
  }

  const permission = await requestLocationPermission();
  if (permission !== 'granted') {
    return null;
  }

  try {
    const coords = await getCurrentLocation();
    const location: SearchLocation = {
      lat: coords.lat,
      lng: coords.lng,
      source: 'gps',
      areaLabel: 'your current location',
      cachedAt: new Date().toISOString(),
    };
    await writeStoredLocation(location);
    return location;
  } catch {
    return null;
  }
}

/** Persist a GPS fix as the active search location. */
export async function cacheGpsLocation(coords: {
  lat: number;
  lng: number;
}): Promise<SearchLocation> {
  const location: SearchLocation = {
    lat: coords.lat,
    lng: coords.lng,
    source: 'gps',
    areaLabel: 'your current location',
    cachedAt: new Date().toISOString(),
  };
  await writeStoredLocation(location);
  return location;
}

/** Manual ALWAYS overrides GPS per Decision 1C; always stamps fresh cachedAt. */
export async function setManualLocation(input: {
  lat: number;
  lng: number;
  areaLabel: string;
}): Promise<void> {
  await writeStoredLocation({
    lat: input.lat,
    lng: input.lng,
    source: 'manual',
    areaLabel: input.areaLabel,
    cachedAt: new Date().toISOString(),
  });
}

export async function clearManualLocation(): Promise<void> {
  await AsyncStorage.multiRemove([SEARCH_LOCATION_KEY, LEGACY_SEARCH_AREA_KEY]);
}

export async function loadCachedSearchLocation(): Promise<SearchLocation | null> {
  return readStoredLocation();
}

export function locationErrorBody(code: LocationErrorCode): string {
  switch (code) {
    case 'permission_denied':
      return 'Location permission is off. Open Settings to enable it, or use your last saved area.';
    case 'timeout':
      return 'Your GPS is taking longer than usual. You can try again, or use your last saved area.';
    case 'unavailable':
    default:
      return 'Location services are off. Turn them on, or use your last saved area.';
  }
}
