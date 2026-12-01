jest.mock('react-native-gesture-handler', () => {
  const React = require('react');
  const {View} = require('react-native');
  return {
    GestureHandlerRootView: ({children, style}) =>
      React.createElement(View, {style}, children),
    Swipeable: View,
    DrawerLayout: View,
    State: {},
    PanGestureHandler: View,
    BaseButton: View,
    RectButton: View,
    BorderlessButton: View,
    Directions: {},
  };
});

jest.mock('react-native-reanimated', () => ({}), {virtual: true});

jest.mock('react-native-toast-message', () => {
  const React = require('react');
  return {
    __esModule: true,
    default: Object.assign(
      () => React.createElement(React.Fragment),
      {
        show: jest.fn(),
        hide: jest.fn(),
      },
    ),
  };
});

jest.mock('@react-native-async-storage/async-storage', () => {
  let store = {};
  return {
    __esModule: true,
    default: {
      setItem: jest.fn(async (key, value) => {
        store[key] = value;
      }),
      getItem: jest.fn(async key => store[key] ?? null),
      removeItem: jest.fn(async key => {
        delete store[key];
      }),
      multiRemove: jest.fn(async keys => {
        keys.forEach(key => {
          delete store[key];
        });
      }),
      clear: jest.fn(async () => {
        store = {};
      }),
    },
  };
});

jest.mock('@react-native-community/geolocation', () => ({
  __esModule: true,
  default: {
    getCurrentPosition: jest.fn(),
    watchPosition: jest.fn(),
    clearWatch: jest.fn(),
    stopObserving: jest.fn(),
    requestAuthorization: jest.fn(),
    setRNConfiguration: jest.fn(),
  },
}));

jest.mock('react-native-bootsplash', () => ({
  __esModule: true,
  default: {
    hide: jest.fn(async () => {}),
    isVisible: jest.fn(async () => false),
  },
}));

jest.mock('react-native-keychain', () => {
  let store = null;
  return {
    __esModule: true,
    ACCESSIBLE: {
      AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY:
        'AccessibleAfterFirstUnlockThisDeviceOnly',
    },
    setGenericPassword: jest.fn(async (username, password) => {
      store = {username, password, service: 'com.rodworkapp.auth'};
      return {service: 'com.rodworkapp.auth', storage: 'mock'};
    }),
    getGenericPassword: jest.fn(async () => store ?? false),
    resetGenericPassword: jest.fn(async () => {
      store = null;
      return true;
    }),
  };
});

jest.mock('@react-native-firebase/app', () => ({
  __esModule: true,
  default: () => ({}),
}));

jest.mock('@react-native-firebase/messaging', () => {
  const AuthorizationStatus = {
    NOT_DETERMINED: -1,
    DENIED: 0,
    AUTHORIZED: 1,
    PROVISIONAL: 2,
  };
  const instance = {
    requestPermission: jest.fn(async () => AuthorizationStatus.AUTHORIZED),
    hasPermission: jest.fn(async () => AuthorizationStatus.AUTHORIZED),
    getToken: jest.fn(async () => 'test-fcm-token'),
    onMessage: jest.fn(() => jest.fn()),
    onNotificationOpenedApp: jest.fn(() => jest.fn()),
    getInitialNotification: jest.fn(async () => null),
    onTokenRefresh: jest.fn(() => jest.fn()),
    setBackgroundMessageHandler: jest.fn(),
  };
  const messaging = () => instance;
  messaging.AuthorizationStatus = AuthorizationStatus;
  return {__esModule: true, default: messaging};
});

jest.mock('react-native-image-picker', () => ({
  __esModule: true,
  launchImageLibrary: jest.fn(async () => ({
    didCancel: true,
    assets: [],
  })),
  launchCamera: jest.fn(async () => ({
    didCancel: true,
    assets: [],
  })),
}));

jest.mock('react-native-webview', () => {
  const React = require('react');
  const {View} = require('react-native');
  return {
    __esModule: true,
    WebView: View,
    default: View,
  };
});

jest.mock('react-native-paystack-webview', () => {
  const React = require('react');
  const {View} = require('react-native');
  return {
    __esModule: true,
    PaystackProvider: ({children}) => React.createElement(View, null, children),
    Paystack: View,
  };
});

jest.mock('@dev-amirzubair/react-native-voice', () => {
  const handlers = {};
  return {
    __esModule: true,
    default: {
      start: jest.fn(async () => {
        handlers.onSpeechStart?.({});
      }),
      stop: jest.fn(async () => {
        handlers.onSpeechEnd?.({});
      }),
      cancel: jest.fn(async () => {}),
      destroy: jest.fn(async () => {}),
      removeAllListeners: jest.fn(() => {
        Object.keys(handlers).forEach(k => delete handlers[k]);
      }),
      isAvailable: jest.fn(async () => 1),
      isRecognizing: jest.fn(async () => 0),
      getSpeechRecognitionServices: jest.fn(async () => []),
      set onSpeechStart(fn) {
        handlers.onSpeechStart = fn;
      },
      set onSpeechEnd(fn) {
        handlers.onSpeechEnd = fn;
      },
      set onSpeechResults(fn) {
        handlers.onSpeechResults = fn;
      },
      set onSpeechPartialResults(fn) {
        handlers.onSpeechPartialResults = fn;
      },
      set onSpeechError(fn) {
        handlers.onSpeechError = fn;
      },
      set onSpeechRecognized(fn) {
        handlers.onSpeechRecognized = fn;
      },
      set onSpeechVolumeChanged(fn) {
        handlers.onSpeechVolumeChanged = fn;
      },
      __handlers: handlers,
    },
  };
});
