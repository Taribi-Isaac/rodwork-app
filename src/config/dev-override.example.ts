/**
 * Reference for physical-device testing when `adb reverse` is unavailable.
 * Edit `dev-override.ts` (same export). Do NOT commit a real LAN IP.
 *
 * Example:
 *   export const DEV_API_BASE_URL_OVERRIDE = 'http://192.168.1.21:8000';
 */
export const DEV_API_BASE_URL_OVERRIDE: string | null = null;
