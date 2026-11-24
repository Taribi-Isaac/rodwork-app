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
