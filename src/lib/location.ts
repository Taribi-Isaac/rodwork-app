import {PermissionsAndroid, Platform} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Geolocation from '@react-native-community/geolocation';

export const SEARCH_LOCATION_KEY = 'rodwork.lastSearchLocation';
/** @deprecated Prefer SEARCH_LOCATION_KEY — kept for one-release migration. */
export const LEGACY_SEARCH_AREA_KEY = 'rodwork.lastSearchArea';

/** PO Decision 2B: cached search location TTL. */
export const LOCATION_CACHE_TTL_MS = 24 * 60 * 60 * 1000;

export type LocationPermissionStatus = 'granted' | 'denied' | 'restricted';

export type SearchLocation = {
  lat: number;
  lng: number;
  source: 'gps' | 'manual' | 'cached';
  areaLabel?: string;
  /** ISO timestamp when this record was written (Decision 2B). */
  cachedAt?: string;
};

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

export function getCurrentLocation(): Promise<{lat: number; lng: number} | null> {
  return new Promise(resolve => {
    Geolocation.getCurrentPosition(
      position => {
        resolve({
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        });
      },
      () => resolve(null),
      {enableHighAccuracy: true, timeout: 10000, maximumAge: 0},
    );
  });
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

  const coords = await getCurrentLocation();
  if (!coords) {
    return null;
  }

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
