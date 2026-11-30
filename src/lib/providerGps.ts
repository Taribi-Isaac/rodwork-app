import {getCurrentLocation} from './location';
import {postLocation} from './api';

/** Foreground-only ping cadence (no background tracking). */
export const LOCATION_PING_INTERVAL_MS = 5 * 60 * 1000;

export type LocationPingController = {
  stop: () => void;
};

/**
 * Send an immediate location ping, then repeat on an interval.
 * Caller must stop on unmount, toggle-off, or AppState background.
 */
export function startLocationPingInterval(
  pingFn: () => void | Promise<void> = defaultLocationPing,
  intervalMs: number = LOCATION_PING_INTERVAL_MS,
): LocationPingController {
  let stopped = false;
  const run = () => {
    if (stopped) {
      return;
    }
    Promise.resolve(pingFn()).catch(() => {});
  };
  run();
  const id = setInterval(run, intervalMs);
  return {
    stop: () => {
      stopped = true;
      clearInterval(id);
    },
  };
}

export async function defaultLocationPing(): Promise<void> {
  try {
    const coords = await getCurrentLocation();
    await postLocation(coords.lat, coords.lng);
  } catch {
    // Permission revoked / GPS unavailable — skip this ping quietly.
  }
}

/** Map artisan-friendly offline reasons to backend unavailable_reason values. */
export function offlineReasonCode(
  choice: 'break' | 'done' | 'other',
): 'paused' | 'offline' {
  if (choice === 'done') {
    return 'offline';
  }
  return 'paused';
}

export function formatRadiusKmLabel(radiusMeters: number): string {
  const km = radiusMeters / 1000;
  const nice = Number.isInteger(km) ? String(km) : km.toFixed(1);
  return `${nice}km`;
}
