/**
 * Production API host resolution for release builds.
 *
 * Prefer a build-time env (EAS `extra` / RN Config / Gradle resValue).
 * Falls back to the public API host when unset.
 *
 * Do not import secrets here — URL only.
 */

export const PRODUCTION_API_FALLBACK = 'https://api.rodworkapp.com';

type ProductionEnvSource = {
  API_BASE_URL?: string | null;
};

/**
 * Resolve the production API base URL.
 * Pass process.env / Config from react-native-config / EAS extras.
 */
export function resolveProductionApiBaseUrl(
  env: ProductionEnvSource = {},
): string {
  const fromEnv =
    typeof env.API_BASE_URL === 'string' ? env.API_BASE_URL.trim() : '';
  const resolved =
    fromEnv !== '' ? fromEnv.replace(/\/$/, '') : PRODUCTION_API_FALLBACK;

  if (typeof __DEV__ !== 'undefined' && __DEV__) {
    // eslint-disable-next-line no-console
    console.log(`[api.production] Resolved API_BASE_URL=${resolved}`);
  }

  return resolved;
}

export const PRODUCTION_API_BASE_URL = resolveProductionApiBaseUrl({
  // Prefer native build-time injection when wired (EAS / RN Config).
  API_BASE_URL:
    typeof process !== 'undefined' && process.env
      ? process.env.API_BASE_URL
      : undefined,
});
