/**
 * Local developer override for API base URL.
 * Used when adb reverse is unavailable — see README.
 * Keep `null` in git. Set a LAN IP locally only if reverse fails;
 * do not commit a real IP.
 */
export const DEV_API_BASE_URL_OVERRIDE: string | null = null;
