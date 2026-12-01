/**
 * @format
 */

import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import {NavigationContainer} from '@react-navigation/native';
import {ThemeProvider} from '../src/theme/ThemeProvider';
import {AuthProvider, useAuth} from '../src/contexts/AuthContext';
import {LocationProvider} from '../src/contexts/LocationContext';
import {CallConfirmationSheet} from '../src/components/CallConfirmationSheet';
import {
  useCallAuthorisation,
  type CallAuthorisationResult,
} from '../src/hooks/useCallAuthorisation';
import {ProviderDetailScreen} from '../src/screens/ProviderDetailScreen';
import {CallGateScreen} from '../src/screens/CallGateScreen';
import {clearToken} from '../src/lib/secureToken';
import * as api from '../src/lib/api';
import * as location from '../src/lib/location';

jest.mock('../src/lib/api', () => {
  const actual = jest.requireActual('../src/lib/api');
  return {
    ...actual,
    authorizeCall: jest.fn(),
    handoffCall: jest.fn(),
    initiateContact: jest.fn(),
    reportHandoffOutcome: jest.fn(),
    createLocationShare: jest.fn(),
    makeIdempotencyKey: jest.fn(() => 'idem_m282'),
    fetchPublicProvider: jest.fn(async () => ({
      ok: true,
      data: {
        provider: {
          provider_id: 7,
          display_name: 'Chi Plumbing',
          approximate_distance_km: 2.5,
          is_live_nearby: false,
          availability_label: 'Available now',
          services: [],
          recent_reviews: [],
          average_rating: null,
          total_reviews: 0,
        },
      },
    })),
  };
});

jest.mock('../src/lib/toast', () => ({
  showError: jest.fn(),
  showSuccess: jest.fn(),
}));

jest.mock('../src/lib/handoffOutcome', () => ({
  detectOutcome: jest.fn(async () => {}),
}));

jest.mock('../src/lib/location', () => {
  const actual = jest.requireActual('../src/lib/location');
  return {
    ...actual,
    getSearchLocation: jest.fn(),
    loadCachedSearchLocation: jest.fn(async () => ({
      lat: 6.5,
      lng: 3.3,
      source: 'manual',
      areaLabel: 'Yaba',
      cachedAt: new Date().toISOString(),
    })),
    requestLocationPermission: jest.fn(async () => 'granted'),
    getCurrentLocation: jest.fn(async () => ({lat: 6.5, lng: 3.3})),
  };
});

function HookProbe({
  onReady,
}: {
  onReady: (api: ReturnType<typeof useCallAuthorisation>) => void;
}) {
  const hook = useCallAuthorisation();
  React.useEffect(() => {
    onReady(hook);
  }, [hook, onReady]);
  return null;
}

const nav = {
  navigate: jest.fn(),
  goBack: jest.fn(),
  setOptions: jest.fn(),
  popToTop: jest.fn(),
  getParent: jest.fn(() => ({
    getParent: jest.fn(() => ({navigate: jest.fn()})),
  })),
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

function SeededAuth({children}: {children: React.ReactNode}) {
  const {login} = useAuth();
  React.useEffect(() => {
    login('+2348012345678', 1, 'tok').catch(() => {});
  }, [login]);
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
  (location.getSearchLocation as jest.Mock).mockResolvedValue({
    lat: 6.5,
    lng: 3.3,
    source: 'cached',
    areaLabel: 'Yaba',
  });
  (api.initiateContact as jest.Mock).mockResolvedValue({
    contact_reference_id: 44,
  });
});

test('useCallAuthorisation allow returns tel_uri', async () => {
  (api.authorizeCall as jest.Mock).mockResolvedValue({
    decision: 'allow',
    authorisation_token: 'auth_a',
    expires_at: 'soon',
    provider: {id: 1, display_name: 'A', phone_masked: '***'},
  });
  (api.handoffCall as jest.Mock).mockResolvedValue({
    tel_uri: 'tel:+2348011111111',
    dialler_handoff_state: 'attempted',
    handoff_token: 'ho_a',
  });

  let apiRef: ReturnType<typeof useCallAuthorisation> | null = null;
  await ReactTestRenderer.act(() => {
    ReactTestRenderer.create(
      wrap(<HookProbe onReady={h => { apiRef = h; }} />),
    );
  });
  await flush();

  let result: CallAuthorisationResult | null = null;
  await ReactTestRenderer.act(async () => {
    result = await apiRef!.confirmCall(1, 'Ada', 1.2, 'Available', 5, null);
  });

  expect(result).toEqual(
    expect.objectContaining({
      ok: true,
      tel_uri: 'tel:+2348011111111',
      handoff_token: 'ho_a',
      contact_reference_id: 44,
    }),
  );
});

test('useCallAuthorisation deny returns reason', async () => {
  (api.authorizeCall as jest.Mock).mockResolvedValue({
    decision: 'deny',
    reason_code: 'provider_unavailable',
    provider_unavailable_label: 'Busy now',
  });

  let apiRef: ReturnType<typeof useCallAuthorisation> | null = null;
  await ReactTestRenderer.act(() => {
    ReactTestRenderer.create(
      wrap(<HookProbe onReady={h => { apiRef = h; }} />),
    );
  });
  await flush();

  let result: CallAuthorisationResult | null = null;
  await ReactTestRenderer.act(async () => {
    result = await apiRef!.confirmCall(1, 'Ada', null, null, null, null);
  });

  expect(result).toEqual(
    expect.objectContaining({
      ok: false,
      deny: true,
      reason: 'provider_unavailable',
      label: 'Busy now',
    }),
  );
});

test('useCallAuthorisation need_location when no location', async () => {
  (location.getSearchLocation as jest.Mock).mockResolvedValue(null);

  let apiRef: ReturnType<typeof useCallAuthorisation> | null = null;
  await ReactTestRenderer.act(() => {
    ReactTestRenderer.create(
      wrap(<HookProbe onReady={h => { apiRef = h; }} />),
    );
  });
  await flush();

  let result: CallAuthorisationResult | null = null;
  await ReactTestRenderer.act(async () => {
    result = await apiRef!.confirmCall(1, 'Ada');
  });

  expect(result).toEqual({ok: false, need_location: true});
  expect(api.authorizeCall).not.toHaveBeenCalled();
});

test('useCallAuthorisation error on network failure', async () => {
  (api.initiateContact as jest.Mock).mockRejectedValue(
    new api.ApiNetworkError('offline'),
  );

  let apiRef: ReturnType<typeof useCallAuthorisation> | null = null;
  await ReactTestRenderer.act(() => {
    ReactTestRenderer.create(
      wrap(<HookProbe onReady={h => { apiRef = h; }} />),
    );
  });
  await flush();

  let result: CallAuthorisationResult | null = null;
  await ReactTestRenderer.act(async () => {
    result = await apiRef!.confirmCall(1, 'Ada');
  });

  expect(result).toEqual(
    expect.objectContaining({ok: false, error: true, message: 'offline'}),
  );
});

test('CallConfirmationSheet Call Now triggers onConfirm', async () => {
  const onConfirm = jest.fn();
  const onCancel = jest.fn();
  let tree: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(() => {
    tree = ReactTestRenderer.create(
      wrap(
        <CallConfirmationSheet
          visible
          provider={{name: 'Ada', distance: 2, availability: 'Available'}}
          onConfirm={onConfirm}
          onCancel={onCancel}
        />,
      ),
    );
  });

  expect(tree!.root.findByProps({testID: 'call-confirmation-name'}).props.children).toBe(
    'Ada',
  );
  await ReactTestRenderer.act(() => {
    tree!.root.findByProps({testID: 'call-confirmation-call-now'}).props.onPress();
  });
  expect(onConfirm).toHaveBeenCalled();
});

test('ProviderDetail guest navigates to auth; authenticated opens sheet', async () => {
  const rootNavigate = jest.fn();
  const localNav = {
    ...nav,
    getParent: jest.fn(() => ({
      getParent: jest.fn(() => ({navigate: rootNavigate})),
    })),
  };

  let guestTree: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(() => {
    guestTree = ReactTestRenderer.create(
      wrap(
        <ProviderDetailScreen
          navigation={localNav as never}
          route={
            {
              key: 'pd',
              name: 'ProviderDetail',
              params: {
                provider: {
                  provider_id: 7,
                  display_name: 'Chi Plumbing',
                  approximate_distance_km: 2.5,
                  is_live_nearby: false,
                  availability_label: 'Available now',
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
    guestTree!.root.findByProps({testID: 'provider-call-now'}).props.onPress();
  });
  expect(rootNavigate).toHaveBeenCalledWith(
    'Auth',
    expect.objectContaining({screen: 'LoginPhone'}),
  );

  let authedTree: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(() => {
    authedTree = ReactTestRenderer.create(
      wrap(
        <SeededAuth>
          <ProviderDetailScreen
            navigation={nav as never}
            route={
              {
                key: 'pd2',
                name: 'ProviderDetail',
                params: {
                  provider: {
                    provider_id: 7,
                    display_name: 'Chi Plumbing',
                    approximate_distance_km: 2.5,
                    is_live_nearby: false,
                    availability_label: 'Available now',
                  },
                },
              } as never
            }
          />
        </SeededAuth>,
      ),
    );
  });
  await flush();
  await ReactTestRenderer.act(() => {
    authedTree!.root.findByProps({testID: 'provider-call-now'}).props.onPress();
  });
  expect(
    authedTree!.root.findByProps({testID: 'call-confirmation-sheet'}).props
      .visible,
  ).toBe(true);
});

test('CallGate deep link still authorises via hook', async () => {
  (api.authorizeCall as jest.Mock).mockResolvedValue({
    decision: 'allow',
    authorisation_token: 'auth_gate',
    expires_at: 'soon',
    provider: {id: 7, display_name: 'Chi', phone_masked: '***'},
  });
  (api.handoffCall as jest.Mock).mockResolvedValue({
    tel_uri: 'tel:+2348099999999',
    dialler_handoff_state: 'attempted',
    handoff_token: 'ho_gate',
  });
  jest.spyOn(require('react-native').Linking, 'canOpenURL').mockResolvedValue(true);
  const openURL = jest
    .spyOn(require('react-native').Linking, 'openURL')
    .mockResolvedValue(true as never);

  let tree: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(() => {
    tree = ReactTestRenderer.create(
      wrap(
        <SeededAuth>
          <CallGateScreen
            navigation={nav as never}
            route={
              {
                key: 'cg',
                name: 'CallGate',
                params: {
                  providerId: 7,
                  providerName: 'Chi Plumbing',
                  approximate_distance_km: 2.5,
                  availability_label: 'Available',
                  service_category_id: 3,
                },
              } as never
            }
          />
        </SeededAuth>,
      ),
    );
  });
  await flush();
  await flush();

  await ReactTestRenderer.act(async () => {
    await tree!.root.findByProps({testID: 'callgate-call-now'}).props.onPress();
  });
  await flush();

  expect(api.authorizeCall).toHaveBeenCalled();
  expect(api.handoffCall).toHaveBeenCalledWith('auth_gate');
  expect(openURL).toHaveBeenCalledWith('tel:+2348099999999');
});
