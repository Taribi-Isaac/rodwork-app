/**
 * Compatibility shim over the M8.2 location pipeline.
 * Prefer importing from ./location for new code.
 */
import {
  loadCachedSearchLocation,
  setManualLocation,
  type SearchLocation,
} from './location';

export const SEARCH_AREA_KEY = 'rodwork.lastSearchArea';

export type SearchArea = {
  lat: number;
  lng: number;
  areaLabel: string;
};

export async function loadSearchArea(): Promise<SearchArea | null> {
  const loc = await loadCachedSearchLocation();
  if (!loc) {
    return null;
  }
  return {
    lat: loc.lat,
    lng: loc.lng,
    areaLabel: loc.areaLabel ?? 'your current location',
  };
}

export async function saveSearchArea(area: SearchArea): Promise<void> {
  await setManualLocation(area);
}

export function toSearchArea(loc: SearchLocation): SearchArea {
  return {
    lat: loc.lat,
    lng: loc.lng,
    areaLabel: loc.areaLabel ?? 'your current location',
  };
}
