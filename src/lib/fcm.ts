import AsyncStorage from '@react-native-async-storage/async-storage';
import {apiRequest} from './api';

const PERMISSION_PREF_KEY = 'rodwork.notificationPermission';

export type NotificationPermissionPref = 'unknown' | 'granted' | 'denied';

export type PushPayload = {
  type?: string;
  provider_id?: string;
  customer_id?: string;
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

function getMessaging(): any | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const messagingMod = require('@react-native-firebase/messaging');
    return typeof messagingMod === 'function'
      ? messagingMod
      : messagingMod.default;
  } catch {
    return null;
  }
}

/**
 * Request OS permission, fetch token, POST to backend.
 */
export async function enablePushNotifications(): Promise<boolean> {
  const messaging = getMessaging();
  if (!messaging) {
    await setNotificationPermissionPref('denied');
    return false;
  }

  try {
    const authStatus = await messaging().requestPermission();
    const enabled =
      authStatus === messaging.AuthorizationStatus.AUTHORIZED ||
      authStatus === messaging.AuthorizationStatus.PROVISIONAL;

    if (!enabled) {
      await setNotificationPermissionPref('denied');
      return false;
    }

    const token = await messaging().getToken();
    if (typeof token === 'string' && token.length > 0) {
      await registerFcmTokenWithBackend(token);
    }
    await setNotificationPermissionPref('granted');
    return true;
  } catch {
    await setNotificationPermissionPref('denied');
    return false;
  }
}

/** @deprecated Prefer enablePushNotifications after the pre-permission modal. */
export async function initPushNotifications(): Promise<void> {
  const pref = await getNotificationPermissionPref();
  if (pref === 'granted') {
    await enablePushNotifications();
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
 * Attach FCM listeners. Returns unsubscribe functions.
 */
export function attachPushListeners(handlers: {
  onForeground: (payload: PushPayload, title?: string, body?: string) => void;
  onOpened: (payload: PushPayload) => void;
}): MessagingUnsubscribers {
  const messaging = getMessaging();
  if (!messaging) {
    return [];
  }

  const unsubs: MessagingUnsubscribers = [];

  try {
    unsubs.push(
      messaging().onMessage(async (remoteMessage: any) => {
        const payload = parsePushData(remoteMessage?.data);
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
      messaging().onNotificationOpenedApp((remoteMessage: any) => {
        handlers.onOpened(parsePushData(remoteMessage?.data));
      }),
    );
  } catch {
    // ignore
  }

  try {
    messaging()
      .getInitialNotification()
      .then((remoteMessage: any) => {
        if (remoteMessage) {
          handlers.onOpened(parsePushData(remoteMessage?.data));
        }
      })
      .catch(() => {});
  } catch {
    // ignore
  }

  return unsubs;
}

export function routeForPushType(type: string | undefined): 'incoming_call' | 'availability_reminder' | null {
  if (type === 'incoming_call') {
    return 'incoming_call';
  }
  if (type === 'availability_reminder') {
    return 'availability_reminder';
  }
  return null;
}
