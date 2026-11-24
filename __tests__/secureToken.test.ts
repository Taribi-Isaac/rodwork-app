/**
 * @format
 */

import * as Keychain from 'react-native-keychain';
import {
  clearToken,
  getToken,
  hasToken,
  saveToken,
} from '../src/lib/secureToken';

beforeEach(async () => {
  await clearToken();
  jest.clearAllMocks();
});

test('secureToken save/get/clear round-trip via Keychain', async () => {
  await saveToken('tok_test_abc');
  expect(Keychain.setGenericPassword).toHaveBeenCalledWith(
    'session',
    'tok_test_abc',
    expect.objectContaining({
      service: 'com.rodworkapp.auth',
      accessible: Keychain.ACCESSIBLE.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
    }),
  );
  await expect(getToken()).resolves.toBe('tok_test_abc');
  await expect(hasToken()).resolves.toBe(true);

  await clearToken();
  await expect(getToken()).resolves.toBeNull();
  await expect(hasToken()).resolves.toBe(false);
});

test('secureToken never touches AsyncStorage', async () => {
  const AsyncStorage = require('@react-native-async-storage/async-storage')
    .default;
  await saveToken('tok_x');
  await getToken();
  await clearToken();
  expect(AsyncStorage.setItem).not.toHaveBeenCalled();
  expect(AsyncStorage.getItem).not.toHaveBeenCalled();
});
