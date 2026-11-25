import * as Keychain from 'react-native-keychain';

const SERVICE = 'com.rodworkapp.auth';
const USERNAME = 'session';

const OPTIONS: Keychain.SetOptions = {
  service: SERVICE,
  accessible: Keychain.ACCESSIBLE.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
};

/**
 * Persist the Sanctum session token in the platform keystore/keychain.
 * Never write tokens to AsyncStorage.
 *
 * Allowed AsyncStorage keys (non-secrets only):
 * - rodwork.theme
 * - rodwork.recentContacts
 * - rodwork.currentRole (UI preference)
 * - rodwork.lastSearchLocation / rodwork.lastSearchArea (search UX)
 * - rodwork.pendingReview (local review prompt state)
 */
export async function saveToken(token: string): Promise<void> {
  const result = await Keychain.setGenericPassword(USERNAME, token, OPTIONS);
  if (result === false) {
    throw new Error('Unable to store session securely. Please try again.');
  }
}

export async function getToken(): Promise<string | null> {
  const result = await Keychain.getGenericPassword({service: SERVICE});
  if (!result) {
    return null;
  }
  return result.password || null;
}

export async function clearToken(): Promise<void> {
  await Keychain.resetGenericPassword({service: SERVICE});
}

export async function hasToken(): Promise<boolean> {
  const token = await getToken();
  return Boolean(token);
}
