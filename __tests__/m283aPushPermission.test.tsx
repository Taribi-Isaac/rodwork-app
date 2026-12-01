/**
 * @format
 */

import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import {Linking, PermissionsAndroid, Platform} from 'react-native';
import {NavigationContainer} from '@react-navigation/native';
import messaging from '@react-native-firebase/messaging';
import {ThemeProvider} from '../src/theme/ThemeProvider';
import {AuthProvider, useAuth} from '../src/contexts/AuthContext';
import {LocationProvider} from '../src/contexts/LocationContext';
import {AccountScreen} from '../src/screens/AccountScreen';
import {clearToken} from '../src/lib/secureToken';
import * as fcm from '../src/lib/fcm';
import * as api from '../src/lib/api';

jest.mock('../src/lib/api', () => {
  const actual = jest.requireActual('../src/lib/api');
  return {
    ...actual,
    apiRequest: jest.fn(async (path: string) => {
      if (path === '/api/user/fcm-token') {
        return {ok: true, data: {success: true}};
      }
      return {ok: false, error: {message: 'mock'}};
    }),
    getUserRecoveryEmail: jest.fn(async () => ({
      ok: true,
      data: {recovery_email: null, recovery_email_verified_at: null},
    })),
  };
});

jest.mock('../src/lib/toast', () => ({
  showError: jest.fn(),
  showSuccess: jest.fn(),
}));

function wrap(node: React.ReactElement) {
  return (
    <NavigationContainer>
      <ThemeProvider>
        <AuthProvider>
          <LocationProvider>{node}</LocationProvider>
        </AuthProvider>
      </ThemeProvider>
    </NavigationContainer>
  );
}

function SeededAuth({
  children,
  role = 'customer',
}: {
  children: React.ReactNode;
  role?: 'customer' | 'provider';
}) {
  const {login, setRole} = useAuth();
  React.useEffect(() => {
    (async () => {
      await login('+2348012345678', 1, 'tok');
      await setRole(role);
    })().catch(() => {});
  }, [login, role, setRole]);
  return <>{children}</>;
}

async function flush() {
  await ReactTestRenderer.act(async () => {
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
  });
}

beforeEach(async () => {
  await clearToken();
  jest.clearAllMocks();
  fcm.__resetPushLaunchConfigForTests();
  await fcm.setNotificationPermissionPref('unknown');
  Platform.OS = 'android';
  Object.defineProperty(Platform, 'Version', {configurable: true, value: 34});
  jest.spyOn(PermissionsAndroid, 'request').mockResolvedValue(
    PermissionsAndroid.RESULTS.GRANTED as never,
  );
  jest.spyOn(PermissionsAndroid, 'check').mockResolvedValue(false as never);
  jest.spyOn(Linking, 'openSettings').mockResolvedValue(undefined as never);
  (api.apiRequest as jest.Mock).mockImplementation(async (path: string) => {
    if (path === '/api/user/fcm-token') {
      return {ok: true, data: {success: true}};
    }
    return {ok: false, error: {message: 'mock'}};
  });
});

afterEach(() => {
  jest.restoreAllMocks();
});

test('requestNotificationPermission Android 13+ calls PermissionsAndroid.request', async () => {
  Platform.OS = 'android';
  Object.defineProperty(Platform, 'Version', {configurable: true, value: 34});
  const result = await fcm.requestNotificationPermission();
  expect(PermissionsAndroid.request).toHaveBeenCalledWith(
    PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS,
  );
  expect(result).toEqual({granted: true, needsSettings: false});
});

test('requestNotificationPermission Android 12- returns granted', async () => {
  Platform.OS = 'android';
  Object.defineProperty(Platform, 'Version', {configurable: true, value: 32});
  const result = await fcm.requestNotificationPermission();
  expect(PermissionsAndroid.request).not.toHaveBeenCalled();
  expect(result).toEqual({granted: true, needsSettings: false});
});

test('requestNotificationPermission iOS granted', async () => {
  Platform.OS = 'ios';
  (messaging() as any).requestPermission.mockResolvedValue(
    messaging.AuthorizationStatus.AUTHORIZED,
  );
  const result = await fcm.requestNotificationPermission();
  expect((messaging() as any).requestPermission).toHaveBeenCalled();
  expect(result.granted).toBe(true);
});

test('requestNotificationPermission iOS denied', async () => {
  Platform.OS = 'ios';
  (messaging() as any).requestPermission.mockResolvedValue(
    messaging.AuthorizationStatus.DENIED,
  );
  const result = await fcm.requestNotificationPermission();
  expect(result).toEqual({granted: false, needsSettings: true});
});

test('requestNotificationPermission never_ask_again needsSettings', async () => {
  Platform.OS = 'android';
  Object.defineProperty(Platform, 'Version', {configurable: true, value: 34});
  (PermissionsAndroid.request as jest.Mock).mockResolvedValue(
    PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN,
  );
  const result = await fcm.requestNotificationPermission();
  expect(result).toEqual({granted: false, needsSettings: true});
});

test('checkNotificationPermission returns live OS state', async () => {
  Platform.OS = 'android';
  Object.defineProperty(Platform, 'Version', {configurable: true, value: 34});
  (PermissionsAndroid.check as jest.Mock).mockResolvedValue(true);
  expect(await fcm.checkNotificationPermission()).toBe('granted');

  (PermissionsAndroid.check as jest.Mock).mockResolvedValue(false);
  await fcm.setNotificationPermissionPref('unknown');
  expect(await fcm.checkNotificationPermission()).toBe('not_determined');

  await fcm.setNotificationPermissionPref('denied');
  expect(await fcm.checkNotificationPermission()).toBe('denied');
});

test('enablePushNotifications registers FCM token after grant', async () => {
  Platform.OS = 'android';
  Object.defineProperty(Platform, 'Version', {configurable: true, value: 34});
  (PermissionsAndroid.request as jest.Mock).mockResolvedValue(
    PermissionsAndroid.RESULTS.GRANTED,
  );
  const result = await fcm.enablePushNotifications();
  expect(result.success).toBe(true);
  expect((messaging() as any).getToken).toHaveBeenCalled();
  expect(api.apiRequest).toHaveBeenCalledWith(
    '/api/user/fcm-token',
    expect.objectContaining({method: 'POST'}),
  );
});

test('configurePushAtLaunch registers token refresh and background handler', () => {
  fcm.configurePushAtLaunch();
  expect((messaging() as any).setBackgroundMessageHandler).toHaveBeenCalled();
  expect((messaging() as any).onTokenRefresh).toHaveBeenCalled();
});

test('attachPushListeners wires open + initial notification', () => {
  const onOpened = jest.fn();
  fcm.attachPushListeners({
    onForeground: jest.fn(),
    onOpened,
  });
  expect((messaging() as any).onNotificationOpenedApp).toHaveBeenCalled();
  expect((messaging() as any).getInitialNotification).toHaveBeenCalled();
});

test('routeForPushType maps known types', () => {
  expect(fcm.routeForPushType('incoming_call')).toBe('incoming_call');
  expect(fcm.routeForPushType('availability_reminder')).toBe(
    'availability_reminder',
  );
  expect(fcm.routeForPushType('other')).toBeNull();
});

test('Account banner hides when granted', async () => {
  jest.spyOn(fcm, 'checkNotificationPermission').mockResolvedValue('granted');

  let tree: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(() => {
    tree = ReactTestRenderer.create(
      wrap(
        <SeededAuth role="customer">
          <AccountScreen />
        </SeededAuth>,
      ),
    );
  });
  await flush();
  await flush();
  expect(() =>
    tree!.root.findByProps({testID: 'notifications-off-note'}),
  ).toThrow();
});

test('Account banner shows provider role copy when denied', async () => {
  jest.spyOn(fcm, 'checkNotificationPermission').mockResolvedValue('denied');

  let tree: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(() => {
    tree = ReactTestRenderer.create(
      wrap(
        <SeededAuth role="provider">
          <AccountScreen />
        </SeededAuth>,
      ),
    );
  });
  await flush();
  await flush();
  expect(tree!.root.findByProps({testID: 'notifications-off-note'})).toBeTruthy();
  expect(
    String(tree!.root.findByProps({testID: 'notifications-off-copy'}).props.children),
  ).toContain('customer calls and job requests');
});

test('Account banner customer copy and denied tap opens settings', async () => {
  jest.spyOn(fcm, 'checkNotificationPermission').mockResolvedValue('denied');
  const openSpy = jest
    .spyOn(fcm, 'openNotificationSettings')
    .mockResolvedValue();

  let tree: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(() => {
    tree = ReactTestRenderer.create(
      wrap(
        <SeededAuth role="customer">
          <AccountScreen />
        </SeededAuth>,
      ),
    );
  });
  await flush();
  await flush();

  expect(
    String(tree!.root.findByProps({testID: 'notifications-off-copy'}).props.children),
  ).toContain('call alerts from providers');

  await ReactTestRenderer.act(async () => {
    await tree!.root
      .findByProps({testID: 'account-enable-notifications'})
      .props.onPress();
  });
  expect(openSpy).toHaveBeenCalled();
});

test('Account banner not_determined tap enables push', async () => {
  jest
    .spyOn(fcm, 'checkNotificationPermission')
    .mockResolvedValue('not_determined');
  const enableSpy = jest
    .spyOn(fcm, 'enablePushNotifications')
    .mockResolvedValue({success: true});

  let tree: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(() => {
    tree = ReactTestRenderer.create(
      wrap(
        <SeededAuth>
          <AccountScreen />
        </SeededAuth>,
      ),
    );
  });
  await flush();
  await flush();

  await ReactTestRenderer.act(async () => {
    await tree!.root
      .findByProps({testID: 'account-enable-notifications'})
      .props.onPress();
  });
  expect(enableSpy).toHaveBeenCalled();
});
