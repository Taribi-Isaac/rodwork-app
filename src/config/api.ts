import {Platform} from 'react-native';
import {DEV_API_BASE_URL_OVERRIDE} from './dev-override';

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
 * Resolve backend base URL at runtime.
 *
 * Priority (dev):
 *  1. DEV_API_BASE_URL_OVERRIDE (local LAN IP safety net; keep null in git)
 *  2. Android emulator → 10.0.2.2:8000
 *  3. Android physical → localhost:8000 (adb reverse tcp:8000)
 *  4. iOS → localhost:8000
 *  5. Unknown → localhost:8000 + warn
 *
 * Production: unset until build-time env is wired.
 */
export function resolveApiBaseUrl(
  platform: ApiPlatformInfo,
  isDev: boolean,
  override: string | null = DEV_API_BASE_URL_OVERRIDE,
): string | undefined {
  if (!isDev) {
    // TODO: read real API host from a build-time env var; leave unset for now.
    console.warn(
      '[api] Production API_BASE_URL is unset; configure a build-time env var.',
    );
    return undefined;
  }

  if (typeof override === 'string' && override.trim() !== '') {
    return override.trim();
  }

  if (platform.OS === 'ios') {
    return 'http://localhost:8000';
  }

  if (platform.OS === 'android') {
    const brand = platform.constants?.Brand;
    const model = platform.constants?.Model;
    if (
      (brand == null || brand === '') &&
      (model == null || model === '')
    ) {
      console.warn(
        '[api] Android emulator/physical detection failed; falling back to http://localhost:8000',
      );
      return 'http://localhost:8000';
    }
    if (isAndroidEmulator(platform)) {
      return 'http://10.0.2.2:8000';
    }
    // Physical Android — pair with: adb reverse tcp:8000 tcp:8000
    return 'http://localhost:8000';
  }

  console.warn(
    '[api] Unknown platform; falling back to http://localhost:8000',
  );
  return 'http://localhost:8000';
}

export const API_BASE_URL = resolveApiBaseUrl(
  Platform as ApiPlatformInfo,
  typeof __DEV__ !== 'undefined' ? __DEV__ : false,
);
