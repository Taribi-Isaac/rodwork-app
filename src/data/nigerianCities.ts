/**
 * City lookup is a temporary bridge until reverse-geocoding (ARCH-D07) closes.
 * Extend the city list as needed; the lookup is client-side only.
 * Also sent to POST /api/voice-search as city_lookup for voice intent parsing.
 */
export type NigerianCity = {
  key: string;
  displayName: string;
  lat: number;
  lng: number;
};

export type CityLookupEntry = {
  lat: number;
  lng: number;
  display_name: string;
};

export type CityLookupMap = Record<string, CityLookupEntry>;

export const NIGERIAN_CITIES: NigerianCity[] = [
  {key: 'lagos', displayName: 'Lagos', lat: 6.524, lng: 3.379},
  {key: 'ikeja', displayName: 'Ikeja', lat: 6.6018, lng: 3.3515},
  {key: 'yaba', displayName: 'Yaba', lat: 6.5095, lng: 3.3711},
  {key: 'lekki', displayName: 'Lekki', lat: 6.4474, lng: 3.472},
  {key: 'lagos-island', displayName: 'Lagos Island', lat: 6.4541, lng: 3.3947},
  {key: 'surulere', displayName: 'Surulere', lat: 6.5, lng: 3.358},
  {key: 'abuja', displayName: 'Abuja', lat: 9.076, lng: 7.399},
  {key: 'port-harcourt', displayName: 'Port Harcourt', lat: 4.815, lng: 7.05},
  {key: 'ibadan', displayName: 'Ibadan', lat: 7.377, lng: 3.947},
  {key: 'kano', displayName: 'Kano', lat: 12.002, lng: 8.592},
  {key: 'kaduna', displayName: 'Kaduna', lat: 10.51, lng: 7.416},
  {key: 'benin-city', displayName: 'Benin City', lat: 6.335, lng: 5.604},
  {key: 'enugu', displayName: 'Enugu', lat: 6.458, lng: 7.546},
  {key: 'onitsha', displayName: 'Onitsha', lat: 6.15, lng: 6.785},
  {key: 'aba', displayName: 'Aba', lat: 5.107, lng: 7.367},
  {key: 'uyo', displayName: 'Uyo', lat: 5.038, lng: 7.909},
  {key: 'calabar', displayName: 'Calabar', lat: 4.976, lng: 8.341},
  {key: 'jos', displayName: 'Jos', lat: 9.897, lng: 8.858},
  {key: 'ilorin', displayName: 'Ilorin', lat: 8.497, lng: 4.542},
  {key: 'abeokuta', displayName: 'Abeokuta', lat: 7.156, lng: 3.345},
  {key: 'akure', displayName: 'Akure', lat: 7.252, lng: 5.193},
  {key: 'owerri', displayName: 'Owerri', lat: 5.484, lng: 7.035},
  {key: 'warri', displayName: 'Warri', lat: 5.516, lng: 5.75},
  {key: 'asaba', displayName: 'Asaba', lat: 6.198, lng: 6.732},
  {key: 'sokoto', displayName: 'Sokoto', lat: 13.006, lng: 5.247},
];

/** Map keyed by lowercase display / key aliases for POST /api/voice-search. */
export function buildCityLookupMap(
  cities: NigerianCity[] = NIGERIAN_CITIES,
): CityLookupMap {
  const map: CityLookupMap = {};
  for (const city of cities) {
    const entry: CityLookupEntry = {
      lat: city.lat,
      lng: city.lng,
      display_name: city.displayName,
    };
    map[city.key] = entry;
    map[city.displayName.toLowerCase()] = entry;
  }
  return map;
}

export function lookupNigerianCity(input: string): NigerianCity | null {
  const needle = input.trim().toLowerCase().replace(/\s+/g, ' ');
  if (!needle) {
    return null;
  }

  return (
    NIGERIAN_CITIES.find(
      city =>
        city.displayName.toLowerCase() === needle ||
        city.key === needle.replace(/\s+/g, '-'),
    ) ?? null
  );
}
