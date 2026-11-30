import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  cacheGpsLocation,
  clearManualLocation,
  loadCachedSearchLocation,
  setManualLocation,
  type SearchLocation,
} from '../lib/location';

type LocationContextValue = {
  location: SearchLocation | null;
  isHydrating: boolean;
  setLocation: (next: SearchLocation) => Promise<void>;
  clearLocation: () => Promise<void>;
  refreshFromCache: () => Promise<void>;
};

const LocationContext = createContext<LocationContextValue | null>(null);

export function LocationProvider({children}: {children: React.ReactNode}) {
  const [location, setLocationState] = useState<SearchLocation | null>(null);
  const [isHydrating, setIsHydrating] = useState(true);

  const refreshFromCache = useCallback(async () => {
    const cached = await loadCachedSearchLocation();
    setLocationState(cached);
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setIsHydrating(true);
      try {
        const cached = await loadCachedSearchLocation();
        if (!cancelled) {
          setLocationState(cached);
        }
      } finally {
        if (!cancelled) {
          setIsHydrating(false);
        }
      }
    })().catch(() => {
      if (!cancelled) {
        setIsHydrating(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const setLocation = useCallback(async (next: SearchLocation) => {
    if (next.source === 'manual' && next.areaLabel) {
      await setManualLocation({
        lat: next.lat,
        lng: next.lng,
        areaLabel: next.areaLabel,
      });
      setLocationState({
        ...next,
        cachedAt: next.cachedAt ?? new Date().toISOString(),
      });
      return;
    }
    if (next.source === 'gps') {
      const saved = await cacheGpsLocation({lat: next.lat, lng: next.lng});
      setLocationState(saved);
      return;
    }
    setLocationState(next);
  }, []);

  const clearLocation = useCallback(async () => {
    await clearManualLocation();
    setLocationState(null);
  }, []);

  const value = useMemo(
    () => ({
      location,
      isHydrating,
      setLocation,
      clearLocation,
      refreshFromCache,
    }),
    [location, isHydrating, setLocation, clearLocation, refreshFromCache],
  );

  return (
    <LocationContext.Provider value={value}>{children}</LocationContext.Provider>
  );
}

export function useLocationContext(): LocationContextValue {
  const ctx = useContext(LocationContext);
  if (!ctx) {
    throw new Error('useLocationContext must be used within LocationProvider');
  }
  return ctx;
}
