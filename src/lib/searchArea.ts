import AsyncStorage from '@react-native-async-storage/async-storage';

export const SEARCH_AREA_KEY = 'rodwork.lastSearchArea';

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
