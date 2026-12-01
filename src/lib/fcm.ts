import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  Linking,
  PermissionsAndroid,
  Platform,
} from 'react-native';
import messaging, {
  FirebaseMessagingTypes,
} from '@react-native-firebase/messaging';
import {apiRequest} from './api';

const PERMISSION_PREF_KEY = 'rodwork.notificationPermission';

export type NotificationPermissionPref = 'unknown' | 'granted' | 'denied';

export type LiveNotificationPermission =
  | 'granted'
  | 'denied'
  | 'not_determined';

export type PushPayload = {
  type?: string;
  provider_id?: string;
  customer_id?: string;
};

export type PermissionRequestResult = {
  granted: boolean;
  needsSettings: boolean;
};

export type EnablePushResult = {
  success: boolean;
  needsSettings?: boolean;
};

/**
 * Register the device FCM token with the backend.
 */
export async function registerFcmTokenWithBackend(
  token: string,
): Promise<boolean> {
  const result = await apiRequest<{success: boolean}>('/api/user/fcm-token', {
    method: 'POST',
    body: JSON.stringify({token}),
  });
  return result.ok && result.data.success === true;
}

export async function getNotificationPermissionPref(): Promise<NotificationPermissionPref> {
  try {
    const raw = await AsyncStorage.getItem(PERMISSION_PREF_KEY);
    if (raw === 'granted' || raw === 'denied' || raw === 'unknown') {
      return raw;
    }
  } catch {
    // ignore
  }
  return 'unknown';
}

export async function setNotificationPermissionPref(
  pref: NotificationPermissionPref,
): Promise<void> {
  try {
    await AsyncStorage.setItem(PERMISSION_PREF_KEY, pref);
  } catch {
    // ignore
  }
}

function isAndroid13Plus(): boolean {
  return Platform.OS === 'android' && Number(Platform.Version) >= 33;
}

/**
 * Live OS notification permission (not AsyncStorage pref).
 */
export async function checkNotificationPermission(): Promise<LiveNotificationPermission> {
  if (Platform.OS === 'android') {
    if (!isAndroid13Plus()) {
      return 'granted';
    }
    try {
      const granted = await PermissionsAndroid.check(
        PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS,
      );
      if (granted) {
        return 'granted';
      }
      // Android has no explicit "not determined"; use pref until first prompt.
      const pref = await getNotificationPermissionPref();
      return pref === 'unknown' ? 'not_determined' : 'denied';
    } catch {
      return 'denied';
    }
  }

  if (Platform.OS === 'ios') {
    try {
      const status = await messaging().hasPermission();
      if (
        status === messaging.AuthorizationStatus.AUTHORIZED ||
        status === messaging.AuthorizationStatus.PROVISIONAL
      ) {
        return 'granted';
      }
      if (status === messaging.AuthorizationStatus.NOT_DETERMINED) {
        return 'not_determined';
      }
      return 'denied';
    } catch {
      return 'denied';
    }
  }

  return 'denied';
}

/**
 * Request OS notification permission (Android 13+ uses POST_NOTIFICATIONS).
 */
export async function requestNotificationPermission(): Promise<PermissionRequestResult> {
  if (Platform.OS === 'android') {
    if (!isAndroid13Plus()) {
      return {granted: true, needsSettings: false};
    }
    try {
      const result = await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS,
      );
      if (result === PermissionsAndroid.RESULTS.GRANTED) {
        return {granted: true, needsSettings: false};
      }
      if (result === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN) {
        return {granted: false, needsSettings: true};
      }
      return {granted: false, needsSettings: false};
    } catch {
      return {granted: false, needsSettings: false};
    }
  }

  if (Platform.OS === 'ios') {
    try {
      const status = await messaging().requestPermission();
      const granted =
        status === messaging.AuthorizationStatus.AUTHORIZED ||
        status === messaging.AuthorizationStatus.PROVISIONAL;
      return {granted, needsSettings: !granted};
    } catch {
      return {granted: false, needsSettings: false};
    }
  }

  return {granted: false, needsSettings: false};
}

export async function openNotificationSettings(): Promise<void> {
  await Linking.openSettings();
}

/**
 * Request OS permission, fetch token, POST to backend.
 */
export async function enablePushNotifications(): Promise<EnablePushResult> {
  try {
    const permission = await requestNotificationPermission();
    if (permission.needsSettings && !permission.granted) {
      await setNotificationPermissionPref('denied');
      return {success: false, needsSettings: true};
    }
    if (!permission.granted) {
      await setNotificationPermissionPref('denied');
      return {success: false};
    }

    const token = await messaging().getToken();
    if (typeof token === 'string' && token.length > 0) {
      await registerFcmTokenWithBackend(token);
    }
    await setNotificationPermissionPref('granted');
    return {success: true};
  } catch {
    await setNotificationPermissionPref('denied');
    return {success: false};
  }
}

/** Silent token register when OS permission already granted. */
export async function registerFcmTokenIfPermitted(): Promise<void> {
  const live = await checkNotificationPermission();
  if (live !== 'granted') {
    return;
  }
  try {
    const token = await messaging().getToken();
    if (typeof token === 'string' && token.length > 0) {
      await registerFcmTokenWithBackend(token);
    }
    await setNotificationPermissionPref('granted');
  } catch {
    // ignore
  }
}

/** @deprecated Prefer enablePushNotifications after the pre-permission modal. */
export async function initPushNotifications(): Promise<void> {
  const live = await checkNotificationPermission();
  if (live === 'granted') {
    await registerFcmTokenIfPermitted();
  }
}

export function parsePushData(data: Record<string, unknown> | undefined): PushPayload {
  if (!data || typeof data !== 'object') {
    return {};
  }
  return {
    type: typeof data.type === 'string' ? data.type : undefined,
    provider_id:
      typeof data.provider_id === 'string' ? data.provider_id : undefined,
    customer_id:
      typeof data.customer_id === 'string' ? data.customer_id : undefined,
  };
}

export type MessagingUnsubscribers = Array<() => void>;

/**
 * Attach FCM foreground / open listeners. Returns unsubscribe functions.
 */
export function attachPushListeners(handlers: {
  onForeground: (payload: PushPayload, title?: string, body?: string) => void;
  onOpened: (payload: PushPayload) => void;
}): MessagingUnsubscribers {
  const unsubs: MessagingUnsubscribers = [];

  try {
    unsubs.push(
      messaging().onMessage(async (remoteMessage: FirebaseMessagingTypes.RemoteMessage) => {
        const payload = parsePushData(remoteMessage?.data as Record<string, unknown>);
        handlers.onForeground(
          payload,
          remoteMessage?.notification?.title,
          remoteMessage?.notification?.body,
        );
      }),
    );
  } catch {
    // ignore
  }

  try {
    unsubs.push(
      messaging().onNotificationOpenedApp(
        (remoteMessage: FirebaseMessagingTypes.RemoteMessage) => {
          handlers.onOpened(
            parsePushData(remoteMessage?.data as Record<string, unknown>),
          );
        },
      ),
    );
  } catch {
    // ignore
  }

  try {
    messaging()
      .getInitialNotification()
      .then((remoteMessage: FirebaseMessagingTypes.RemoteMessage | null) => {
        if (remoteMessage) {
          handlers.onOpened(
            parsePushData(remoteMessage?.data as Record<string, unknown>),
          );
        }
      })
      .catch(() => {});
  } catch {
    // ignore
  }

  return unsubs;
}

export function routeForPushType(
  type: string | undefined,
): 'incoming_call' | 'availability_reminder' | null {
  if (type === 'incoming_call') {
    return 'incoming_call';
  }
  if (type === 'availability_reminder') {
    return 'availability_reminder';
  }
  return null;
}

let pushLaunchConfigured = false;

/**
 * Top-level FCM handlers (background + token refresh). Call once at app entry.
 */
export function configurePushAtLaunch(): void {
  if (pushLaunchConfigured) {
    return;
  }
  pushLaunchConfigured = true;

  try {
    messaging().setBackgroundMessageHandler(async remoteMessage => {
      if (typeof __DEV__ !== 'undefined' && __DEV__) {
        console.log(
          '[fcm.background] Message received:',
          remoteMessage.messageId,
        );
      }
      // OS displays the notification; resolve to satisfy FCM.
      return Promise.resolve();
    });
  } catch {
    // Native module may be unavailable in tests / web.
  }

  try {
    messaging().onTokenRefresh(async (newToken: string) => {
      if (typeof newToken === 'string' && newToken.length > 0) {
        await registerFcmTokenWithBackend(newToken);
      }
    });
  } catch {
    // ignore
  }
}

/** Test helper — reset one-shot guard. */
export function __resetPushLaunchConfigForTests(): void {
  pushLaunchConfigured = false;
}
