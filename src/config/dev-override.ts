/**
 * Local developer override for API base URL.
 *
 * // Set to your Mac LAN IP for physical device testing
 * // without adb reverse: 'http://192.168.1.21:8000'
 * // Leave as null to use localhost:8000 (requires
 * // adb reverse tcp:8000 tcp:8000).
 *
 * Keep `null` in git. Set a LAN IP locally only if reverse fails;
 * do not commit a real IP.
 */
export const DEV_API_BASE_URL_OVERRIDE: string | null = null;
