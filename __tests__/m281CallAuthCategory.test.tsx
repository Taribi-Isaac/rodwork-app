/**
 * @format
 */

import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import {NavigationContainer} from '@react-navigation/native';
import {ThemeProvider} from '../src/theme/ThemeProvider';
import {AuthProvider, useAuth} from '../src/contexts/AuthContext';
import {LocationProvider} from '../src/contexts/LocationContext';
import {ResultsScreen} from '../src/screens/ResultsScreen';
import {ProviderDetailScreen} from '../src/screens/ProviderDetailScreen';
import {CallGateScreen} from '../src/screens/CallGateScreen';
import {clearToken} from '../src/lib/secureToken';
import * as api from '../src/lib/api';
import * as location from '../src/lib/location';

jest.mock('../src/lib/api', () => {
  const actual = jest.requireActual('../src/lib/api');
  return {
    ...actual,
    discoverProviders: jest.fn(),
    fetchPublicProvider: jest.fn(),
    authorizeCall: jest.fn(),
    handoffCall: jest.fn(),
    initiateContact: jest.fn(),
    reportHandoffOutcome: jest.fn(),
    createLocationShare: jest.fn(),
    makeIdempotencyKey: jest.fn(() => 'idem_m281'),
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
    getSearchLocation: jest.fn(async () => ({
      lat: 6.52,
      lng: 3.37,
      source: 'cached',
      areaLabel: 'Yaba',
    })),
    loadCachedSearchLocation: jest.fn(async () => ({
      lat: 6.52,
      lng: 3.37,
      source: 'manual',
      areaLabel: 'Yaba',
      cachedAt: new Date().toISOString(),
    })),
    requestLocationPermission: jest.fn(async () => 'granted'),
    getCurrentLocation: jest.fn(async () => ({lat: 6.52, lng: 3.37})),
  };
});

const nav = {
  navigate: jest.fn(),
  goBack: jest.fn(),
  setOptions: jest.fn(),
  popToTop: jest.fn(),
  getParent: jest.fn(() => ({
    navigate: jest.fn(),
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

const provider = {
  provider_id: 42,
  display_name: 'Lagos Sparks',
  approximate_distance_km: 3,
  availability_label: 'Available',
  is_live_nearby: false,
  is_premium: false,
  profile_photo_url: null,
  is_sponsored: false,
};

beforeEach(async () => {
  await clearToken();
  jest.clearAllMocks();
  (api.discoverProviders as jest.Mock).mockResolvedValue({
    ok: true,
    data: {data: [provider]},
  });
  (api.fetchPublicProvider as jest.Mock).mockResolvedValue({
    ok: true,
    data: {
      provider: {
        id: 42,
        display_name: 'Lagos Sparks',
        profile_type: 'individual',
        is_mobile: true,
        is_discoverable: true,
        availability_label: 'Available',
        coverage_summary: {
          label: 'Mobile',
          named_areas: [],
          is_mobile: true,
          covers_all_services: false,
        },
        services: [{id: 1, name: 'Electrician', slug: 'electrician'}],
        average_rating: null,
        total_reviews: 0,
        recent_reviews: [],
        portfolio_image_urls: [],
      },
    },
  });
  (location.loadCachedSearchLocation as jest.Mock).mockResolvedValue({
    lat: 6.52,
    lng: 3.37,
    source: 'manual',
    areaLabel: 'Yaba',
    cachedAt: new Date().toISOString(),
  });
});

test('Results → ProviderDetail passes service_category_id', async () => {
  let tree: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(() => {
    tree = ReactTestRenderer.create(
      wrap(
        <ResultsScreen
          navigation={nav as never}
          route={
            {
              key: 'r',
              name: 'Results',
              params: {
                service_category_id: 11,
                categoryLabel: 'Electrician',
                lat: 6.52,
                lng: 3.37,
              },
            } as never
          }
        />,
      ),
    );
  });
  await flush();

  const row = tree!.root.findByProps({
    accessibilityLabel: 'Lagos Sparks, 3.0 km away',
  });
  await ReactTestRenderer.act(() => {
    row.props.onPress();
  });

  expect(nav.navigate).toHaveBeenCalledWith(
    'ProviderDetail',
    expect.objectContaining({
      provider: expect.objectContaining({provider_id: 42}),
      service_category_id: 11,
    }),
  );
});

test('ProviderDetail sheet confirmCall threads service_category_id', async () => {
  (api.initiateContact as jest.Mock).mockResolvedValue({
    contact_reference_id: 99,
  });
  (api.authorizeCall as jest.Mock).mockResolvedValue({
    decision: 'allow',
    authorisation_token: 'auth_tok',
    expires_at: 'soon',
    provider: {id: 42, display_name: 'Lagos Sparks', phone_masked: '***'},
  });
  (api.handoffCall as jest.Mock).mockResolvedValue({
    tel_uri: 'tel:+2348000000000',
    dialler_handoff_state: 'attempted',
    handoff_token: 'ho_1',
  });
  jest.spyOn(require('react-native').Linking, 'canOpenURL').mockResolvedValue(true);
  jest.spyOn(require('react-native').Linking, 'openURL').mockResolvedValue(true as never);

  let tree: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(() => {
    tree = ReactTestRenderer.create(
      wrap(
        <SeededAuth>
          <ProviderDetailScreen
            navigation={nav as never}
            route={
              {
                key: 'pd',
                name: 'ProviderDetail',
                params: {provider, service_category_id: 11},
              } as never
            }
          />
        </SeededAuth>,
      ),
    );
  });
  await flush();

  const callBtn = tree!.root.findByProps({testID: 'provider-call-now'});
  await ReactTestRenderer.act(() => {
    callBtn.props.onPress();
  });
  expect(
    tree!.root.findByProps({testID: 'call-confirmation-sheet'}).props.visible,
  ).toBe(true);

  await ReactTestRenderer.act(async () => {
    await tree!.root
      .findByProps({testID: 'call-confirmation-call-now'})
      .props.onPress();
  });
  await flush();

  expect(api.authorizeCall).toHaveBeenCalledWith(
    42,
    expect.any(Number),
    expect.any(Number),
    99,
    expect.any(String),
    11,
  );
});

test('CallGate authorizeCall sends service_category_id from route', async () => {
  (api.initiateContact as jest.Mock).mockResolvedValue({
    contact_reference_id: 99,
  });
  (api.authorizeCall as jest.Mock).mockResolvedValue({
    decision: 'deny',
    reason_code: 'service_category_mismatch',
    provider_unavailable_label: "This provider doesn't offer that service.",
  });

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
                  providerId: 42,
                  providerName: 'Lagos Sparks',
                  service_category_id: 11,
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
    tree!.root.findByProps({testID: 'callgate-call-now'}).props.onPress();
  });
  await flush();

  expect(api.authorizeCall).toHaveBeenCalledWith(
    42,
    6.52,
    3.37,
    99,
    'idem_m281',
    11,
  );
  expect(
    tree!.root.findByProps({testID: 'callgate-service-mismatch-modal'}),
  ).toBeTruthy();
  expect(
    String(tree!.root.findByProps({testID: 'callgate-deny-copy'}).props.children),
  ).toContain("doesn't offer this service");
});

test('CallGate without category sends null (Recent Contacts path)', async () => {
  (api.initiateContact as jest.Mock).mockResolvedValue({
    contact_reference_id: 88,
  });
  (api.authorizeCall as jest.Mock).mockResolvedValue({
    decision: 'allow',
    authorisation_token: 'tok',
    expires_at: new Date().toISOString(),
    provider: {id: 42, display_name: 'Lagos Sparks', phone_masked: '***'},
  });
  (api.handoffCall as jest.Mock).mockResolvedValue({
    tel_uri: 'tel:+2348011111001',
    dialler_handoff_state: 'opened',
    handoff_token: 'h1',
  });

  let tree: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(() => {
    tree = ReactTestRenderer.create(
      wrap(
        <SeededAuth>
          <CallGateScreen
            navigation={nav as never}
            route={
              {
                key: 'cg2',
                name: 'CallGate',
                params: {
                  providerId: 42,
                  providerName: 'Lagos Sparks',
                  // no service_category_id — Recent / any-service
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
    tree!.root.findByProps({testID: 'callgate-call-now'}).props.onPress();
  });
  await flush();

  expect(api.authorizeCall).toHaveBeenCalledWith(
    42,
    6.52,
    3.37,
    88,
    'idem_m281',
    null,
  );
});
