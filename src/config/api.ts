import {Platform} from 'react-native';
import {DEV_API_BASE_URL_OVERRIDE} from './dev-override';
import {resolveProductionApiBaseUrl} from './production';

export type ApiPlatformInfo = {
  OS: string;
  constants?: {
    Brand?: string;
    Model?: string;
  };
};

function isAndroidEmulator(platform: ApiPlatformInfo): boolean {
  const brand = String(platform.constants?.Brand ?? '').toLowerCase();
  const model = String(platform.constants?.Model ?? '').toLowerCase();
  return brand.includes('generic') || model.includes('sdk');
}

/**
 * Candidate URLs considered for this platform (dev diagnostics).
 */
export function listDevApiCandidates(
  platform: ApiPlatformInfo,
  override: string | null = DEV_API_BASE_URL_OVERRIDE,
): string[] {
  const candidates: string[] = [];
  if (typeof override === 'string' && override.trim() !== '') {
    candidates.push(override.trim());
  }
  if (platform.OS === 'android') {
    candidates.push('http://10.0.2.2:8000');
    candidates.push('http://localhost:8000');
  } else {
    candidates.push('http://localhost:8000');
  }
  return [...new Set(candidates)];
}

/**
 * Resolve backend base URL at runtime.
 *
 * Priority (dev):
 *  1. DEV_API_BASE_URL_OVERRIDE (local LAN IP safety net; keep null in git)
 *  2. Android emulator → 10.0.2.2:8000
 *  3. Android physical → localhost:8000 (adb reverse tcp:8000)
 *  4. iOS → localhost:8000
 *  5. Unknown → localhost:8000 + warn
 *
 * Production: process.env.API_BASE_URL, else https://api.rodworkapp.com.
 */
export function resolveApiBaseUrl(
  platform: ApiPlatformInfo,
  isDev: boolean,
  override: string | null = DEV_API_BASE_URL_OVERRIDE,
): string | undefined {
  if (!isDev) {
    return resolveProductionApiBaseUrl({
      API_BASE_URL:
        typeof process !== 'undefined' && process.env
          ? process.env.API_BASE_URL
          : null,
    });
  }

  const candidates = listDevApiCandidates(platform, override);
  let chosen: string;

  if (typeof override === 'string' && override.trim() !== '') {
    chosen = override.trim();
  } else if (platform.OS === 'ios') {
    chosen = 'http://localhost:8000';
  } else if (platform.OS === 'android') {
    const brand = platform.constants?.Brand;
    const model = platform.constants?.Model;
    if (
      (brand == null || brand === '') &&
      (model == null || model === '')
    ) {
      console.warn(
        '[api] Android emulator/physical detection failed; falling back to http://localhost:8000',
      );
      chosen = 'http://localhost:8000';
    } else if (isAndroidEmulator(platform)) {
      chosen = 'http://10.0.2.2:8000';
    } else {
      // Physical Android — pair with: adb reverse tcp:8000 tcp:8000
      chosen = 'http://localhost:8000';
    }
  } else {
    console.warn(
      '[api] Unknown platform; falling back to http://localhost:8000',
    );
    chosen = 'http://localhost:8000';
  }

  if (typeof __DEV__ !== 'undefined' && __DEV__) {
    console.log(
      `[api.dev] Using ${chosen}. Candidates considered: ${candidates.join(', ')}`,
    );
  }

  return chosen;
}

/**
 * Dev-only helper when a fetch fails to reach the API host.
 */
export function logApiDevConnectionFailure(url: string | undefined): void {
  if (typeof __DEV__ === 'undefined' || !__DEV__) {
    return;
  }
  const candidates = listDevApiCandidates(Platform as ApiPlatformInfo);
  const tried = candidates.length > 0 ? candidates.join(', ') : '(none)';
  console.warn(
    `[api.dev] Failed to reach ${url ?? '(unset)'}. Tried: ${tried}. ` +
      'Check that backend is running with --host=0.0.0.0 and that phone is on same WiFi OR adb reverse is active.',
  );
}

export const API_BASE_URL = resolveApiBaseUrl(
  Platform as ApiPlatformInfo,
  typeof __DEV__ !== 'undefined' ? __DEV__ : false,
);
