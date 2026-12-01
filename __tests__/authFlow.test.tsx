/**
 * @format
 */

import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import {Text} from 'react-native';
import {NavigationContainer} from '@react-navigation/native';
import {ThemeProvider} from '../src/theme/ThemeProvider';
import {AuthProvider, useAuth} from '../src/contexts/AuthContext';
import {LocationProvider} from '../src/contexts/LocationContext';
import {LoginPhoneScreen} from '../src/screens/auth/LoginPhoneScreen';
import {LoginOtpScreen} from '../src/screens/auth/LoginOtpScreen';
import {ProviderDetailScreen} from '../src/screens/ProviderDetailScreen';
import {AccountScreen} from '../src/screens/AccountScreen';
import {clearToken} from '../src/lib/secureToken';
import {ApiRateLimitError, requestOtp, verifyOtp} from '../src/lib/api';

jest.mock('../src/lib/api', () => {
  const actual = jest.requireActual('../src/lib/api');
  return {
    ...actual,
    requestOtp: jest.fn(),
    verifyOtp: jest.fn(),
    getUserRecoveryEmail: jest.fn(async () => ({
      ok: true,
      data: {recovery_email: null, recovery_email_verified_at: null},
    })),
    fetchPublicProvider: jest.fn(async () => ({
      ok: true,
      data: {
        provider: {
          provider_id: 1,
          display_name: 'Ada Fixes',
          approximate_distance_km: 1.2,
          is_live_nearby: false,
          availability_label: 'Available',
          services: [],
          recent_reviews: [],
          average_rating: null,
          total_reviews: 0,
        },
      },
    })),
  };
});

jest.mock('../src/lib/location', () => {
  const actual = jest.requireActual('../src/lib/location');
  return {
    ...actual,
    loadCachedSearchLocation: jest.fn(async () => null),
    getSearchLocation: jest.fn(async () => null),
  };
});

const nav = {
  navigate: jest.fn(),
  goBack: jest.fn(),
  setOptions: jest.fn(),
  getParent: jest.fn(() => ({
    navigate: jest.fn(),
    dispatch: jest.fn(),
    getParent: jest.fn(() => ({
      navigate: jest.fn(),
      dispatch: jest.fn(),
    })),
  })),
  dispatch: jest.fn(),
};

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

async function flush() {
  await ReactTestRenderer.act(async () => {
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
  });
}

beforeEach(async () => {
  jest.useRealTimers();
  await clearToken();
  jest.clearAllMocks();
  (requestOtp as jest.Mock).mockReset();
  (verifyOtp as jest.Mock).mockReset();
});

afterEach(() => {
  jest.useRealTimers();
});

test('LoginPhoneScreen renders and shows validation error', async () => {
  let tree: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(() => {
    tree = ReactTestRenderer.create(
      wrap(
        <LoginPhoneScreen
          navigation={nav as never}
          route={{key: 'p', name: 'LoginPhone', params: undefined} as never}
        />,
      ),
    );
  });
  await flush();

  expect(tree!.root.findByProps({testID: 'screen-LoginPhone'})).toBeTruthy();
  const send = tree!.root.findByProps({accessibilityLabel: 'Send code'});
  await ReactTestRenderer.act(() => {
    send.props.onPress();
  });
  expect(
    String(tree!.root.findByProps({testID: 'login-phone-error'}).props.children),
  ).toContain('valid phone');
  expect(requestOtp).not.toHaveBeenCalled();
});

test('LoginPhoneScreen navigates to OTP on success', async () => {
  (requestOtp as jest.Mock).mockResolvedValue({expires_in_seconds: 600});
  let tree: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(() => {
    tree = ReactTestRenderer.create(
      wrap(
        <LoginPhoneScreen
          navigation={nav as never}
          route={{key: 'p', name: 'LoginPhone', params: undefined} as never}
        />,
      ),
    );
  });
  await flush();

  const input = tree!.root.findByProps({accessibilityLabel: 'Phone number'});
  await ReactTestRenderer.act(() => {
    input.props.onChangeText('8012345678');
  });
  await ReactTestRenderer.act(async () => {
    await tree!.root.findByProps({accessibilityLabel: 'Send code'}).props.onPress();
  });
  await flush();

  expect(requestOtp).toHaveBeenCalledWith('+2348012345678');
  expect(nav.navigate).toHaveBeenCalledWith('LoginOtp', {
    phone: '+2348012345678',
  });
});

test('LoginOtpScreen verify button requires 6 digits (no auto-verify)', async () => {
  jest.useFakeTimers();
  (verifyOtp as jest.Mock).mockResolvedValue({
    token: 'tok',
    user: {id: 1, phone: '+2348012345678', account_status: 'active'},
  });
  let tree: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(() => {
    tree = ReactTestRenderer.create(
      wrap(
        <LoginOtpScreen
          navigation={nav as never}
          route={
            {
              key: 'o',
              name: 'LoginOtp',
              params: {phone: '+2348012345678'},
            } as never
          }
        />,
      ),
    );
  });
  await flush();

  const input = tree!.root.findByProps({testID: 'otp-input'});
  await ReactTestRenderer.act(() => {
    input.props.onChangeText('123456');
  });
  expect(verifyOtp).not.toHaveBeenCalled();

  await ReactTestRenderer.act(async () => {
    await tree!.root
      .findByProps({accessibilityLabel: 'Verify'})
      .props.onPress();
  });
  await flush();
  expect(verifyOtp).toHaveBeenCalledWith('+2348012345678', '123456');
  const Toast = require('react-native-toast-message').default;
  expect(Toast.show).toHaveBeenCalledWith(
    expect.objectContaining({
      type: 'success',
      text1: "Phone verified — you're logged in",
    }),
  );
  await ReactTestRenderer.act(() => {
    tree!.unmount();
  });
  jest.useRealTimers();
});

test('LoginOtpScreen shows rate-limit message', async () => {
  (verifyOtp as jest.Mock).mockRejectedValue(new ApiRateLimitError(30));
  let tree: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(() => {
    tree = ReactTestRenderer.create(
      wrap(
        <LoginOtpScreen
          navigation={nav as never}
          route={
            {
              key: 'o',
              name: 'LoginOtp',
              params: {phone: '+2348012345678'},
            } as never
          }
        />,
      ),
    );
  });
  await flush();
  await ReactTestRenderer.act(() => {
    tree!.root.findByProps({testID: 'otp-input'}).props.onChangeText('123456');
  });
  await ReactTestRenderer.act(async () => {
    await tree!.root.findByProps({accessibilityLabel: 'Verify'}).props.onPress();
  });
  await flush();
  expect(
    String(tree!.root.findByProps({testID: 'login-otp-error'}).props.children),
  ).toMatch(/too quickly/i);
});

test('LoginOtpScreen resend starts cooldown', async () => {
  jest.useFakeTimers();
  (requestOtp as jest.Mock).mockResolvedValue({expires_in_seconds: 600});
  let tree: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(() => {
    tree = ReactTestRenderer.create(
      wrap(
        <LoginOtpScreen
          navigation={nav as never}
          route={
            {
              key: 'o',
              name: 'LoginOtp',
              params: {phone: '+2348012345678'},
            } as never
          }
        />,
      ),
    );
  });
  await flush();
  await ReactTestRenderer.act(async () => {
    await tree!.root.findByProps({testID: 'otp-resend'}).props.onPress();
  });
  await flush();
  expect(requestOtp).toHaveBeenCalled();
  expect(
    String(
      tree!.root.findByProps({testID: 'otp-resend'}).props.accessibilityLabel,
    ),
  ).toMatch(/Resend in/);
  await ReactTestRenderer.act(() => {
    tree!.unmount();
  });
  jest.useRealTimers();
});

function AuthProbe() {
  const auth = useAuth();
  return (
    <Text testID="auth-probe">
      {JSON.stringify({
        isAuthenticated: auth.isAuthenticated,
        isLoading: auth.isLoading,
        phone: auth.phone ?? null,
        userId: auth.userId ?? null,
      })}
    </Text>
  );
}

test('AuthContext login/logout state transitions', async () => {
  let tree: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(() => {
    tree = ReactTestRenderer.create(wrap(<AuthProbe />));
  });
  await flush();

  let payload = JSON.parse(
    String(tree!.root.findByProps({testID: 'auth-probe'}).props.children),
  );
  expect(payload.isLoading).toBe(false);
  expect(payload.isAuthenticated).toBe(false);

  // Drive login via a tiny helper component
  function LoginBtn() {
    const {login, logout} = useAuth();
    return (
      <>
        <Text
          testID="do-login"
          onPress={() => {
            login('+2348012345678', 7, 'tok_abc').catch(() => {});
          }}
        />
        <Text
          testID="do-logout"
          onPress={() => {
            logout().catch(() => {});
          }}
        />
        <AuthProbe />
      </>
    );
  }

  await ReactTestRenderer.act(() => {
    tree = ReactTestRenderer.create(wrap(<LoginBtn />));
  });
  await flush();
  await ReactTestRenderer.act(async () => {
    await tree!.root.findByProps({testID: 'do-login'}).props.onPress();
  });
  await flush();
  payload = JSON.parse(
    String(tree!.root.findByProps({testID: 'auth-probe'}).props.children),
  );
  expect(payload.isAuthenticated).toBe(true);
  expect(payload.userId).toBe(7);

  await ReactTestRenderer.act(async () => {
    await tree!.root.findByProps({testID: 'do-logout'}).props.onPress();
  });
  await flush();
  payload = JSON.parse(
    String(tree!.root.findByProps({testID: 'auth-probe'}).props.children),
  );
  expect(payload.isAuthenticated).toBe(false);
});

test('ProviderDetail not authenticated navigates to auth stack', async () => {
  const rootNavigate = jest.fn();
  const localNav = {
    ...nav,
    navigate: jest.fn(),
    getParent: jest.fn(() => ({
      getParent: jest.fn(() => ({
        navigate: rootNavigate,
      })),
    })),
  };

  let tree: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(() => {
    tree = ReactTestRenderer.create(
      wrap(
        <ProviderDetailScreen
          navigation={localNav as never}
          route={
            {
              key: 'pd',
              name: 'ProviderDetail',
              params: {
                provider: {
                  provider_id: 1,
                  display_name: 'Ada Fixes',
                  approximate_distance_km: 1.2,
                  is_live_nearby: false,
                  availability_label: 'Available',
                },
              },
            } as never
          }
        />,
      ),
    );
  });
  await flush();

  await ReactTestRenderer.act(() => {
    tree!.root.findByProps({accessibilityLabel: 'Login to call'}).props.onPress();
  });
  expect(rootNavigate).toHaveBeenCalledWith(
    'Auth',
    expect.objectContaining({
      screen: 'LoginPhone',
      params: expect.objectContaining({
        returnTo: expect.objectContaining({type: 'provider'}),
      }),
    }),
  );
});

test('ProviderDetail authenticated opens call confirmation sheet', async () => {
  function SeededDetail() {
    const {login} = useAuth();
    React.useEffect(() => {
      login('+2348012345678', 1, 'tok').catch(() => {});
    }, [login]);
    return (
      <ProviderDetailScreen
        navigation={nav as never}
        route={
          {
            key: 'pd',
            name: 'ProviderDetail',
            params: {
              provider: {
                provider_id: 1,
                display_name: 'Ada Fixes',
                approximate_distance_km: 1.2,
                is_live_nearby: false,
                availability_label: 'Available',
              },
            },
          } as never
        }
      />
    );
  }

  let tree: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(() => {
    tree = ReactTestRenderer.create(wrap(<SeededDetail />));
  });
  await flush();
  await flush();

  await ReactTestRenderer.act(() => {
    tree!.root.findByProps({accessibilityLabel: 'Call provider.'}).props.onPress();
  });
  expect(nav.navigate).not.toHaveBeenCalledWith(
    'CallGate',
    expect.anything(),
  );
  expect(
    tree!.root.findByProps({testID: 'call-confirmation-sheet'}).props.visible,
  ).toBe(true);
});

test('Account tab conditional rendering', async () => {
  let tree: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(() => {
    tree = ReactTestRenderer.create(wrap(<AccountScreen />));
  });
  await flush();
  expect(tree!.root.findByProps({testID: 'account-logged-out'})).toBeTruthy();

  function SeededAccount() {
    const {login} = useAuth();
    React.useEffect(() => {
      login('+2348012345678', 3, 'tok').catch(() => {});
    }, [login]);
    return <AccountScreen />;
  }

  await ReactTestRenderer.act(() => {
    tree = ReactTestRenderer.create(wrap(<SeededAccount />));
  });
  await flush();
  await flush();
  expect(tree!.root.findByProps({testID: 'account-logged-in'})).toBeTruthy();
});

test('useTaxonomy does not use AsyncStorage', async () => {
  const AsyncStorage = require('@react-native-async-storage/async-storage')
    .default;
  const src = require('fs').readFileSync(
    require('path').join(__dirname, '../src/hooks/useTaxonomy.ts'),
    'utf8',
  );
  expect(src).not.toMatch(/AsyncStorage/);
  expect(AsyncStorage.setItem).not.toHaveBeenCalled();
});
