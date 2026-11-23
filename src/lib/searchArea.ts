import AsyncStorage from '@react-native-async-storage/async-storage';

export const SEARCH_AREA_KEY = 'rodwork.lastSearchArea';

/**
 * Provisional Port Harcourt centroid used when the customer types an area
 * name without GPS (reverse-geocoding deferred — ARCH-D07).
 */
export const PROVISIONAL_AREA_COORDS = {
  lat: 4.8156,
  lng: 7.0498,
} as const;

export type SearchArea = {
  lat: number;
  lng: number;
  areaLabel: string;
};

export async function loadSearchArea(): Promise<SearchArea | null> {
  try {
    const raw = await AsyncStorage.getItem(SEARCH_AREA_KEY);
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw) as SearchArea;
    if (
      typeof parsed?.lat === 'number' &&
      typeof parsed?.lng === 'number' &&
      typeof parsed?.areaLabel === 'string'
    ) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export async function saveSearchArea(area: SearchArea): Promise<void> {
  await AsyncStorage.setItem(SEARCH_AREA_KEY, JSON.stringify(area));
}
