import {Platform} from 'react-native';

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
 * - Android emulator → 10.0.2.2 (host loopback from AVD)
 * - Android physical → localhost (pair with `adb reverse tcp:8000 tcp:8000`)
 * - iOS (sim) → localhost; physical iOS Mac LAN IP deferred
 *
 * TODO: production host from a build-time env var (e.g. process.env.API_BASE_URL).
 */
export function resolveApiBaseUrl(
  platform: ApiPlatformInfo,
  isDev: boolean,
): string | undefined {
  if (!isDev) {
    // TODO: read real API host from a build-time env var; leave unset for now.
    console.warn(
      '[api] Production API_BASE_URL is unset; configure a build-time env var.',
    );
    return undefined;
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
