/**
 * @format
 */

import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import {NavigationContainer} from '@react-navigation/native';
import {ThemeProvider} from '../src/theme/ThemeProvider';
import {AuthProvider} from '../src/contexts/AuthContext';
import {LocationProvider} from '../src/contexts/LocationContext';
import {DiscoverHomeScreen} from '../src/screens/DiscoverHomeScreen';
import {ResultsScreen} from '../src/screens/ResultsScreen';
import {ProviderDetailScreen} from '../src/screens/ProviderDetailScreen';
import {CallGateScreen} from '../src/screens/CallGateScreen';
import {RecentContactsScreen} from '../src/screens/RecentContactsScreen';
import {AccountScreen} from '../src/screens/AccountScreen';
import {clearToken} from '../src/lib/secureToken';
import {clearRecentContacts} from '../src/lib/recentContacts';

const nav = {
  navigate: jest.fn(),
  goBack: jest.fn(),
  setOptions: jest.fn(),
  getParent: jest.fn(() => ({
    navigate: jest.fn(),
    getParent: jest.fn(() => ({navigate: jest.fn()})),
  })),
} as never;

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

beforeEach(async () => {
  await clearToken();
  await clearRecentContacts();
});

test('DiscoverHomeScreen renders with voice accessibility label', async () => {
  global.fetch = jest.fn().mockResolvedValue({
    ok: false,
    status: 500,
    json: async () => ({
      status: 'error',
      code: 'server_error',
      message: 'down',
    }),
  }) as unknown as typeof fetch;

  let tree: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(() => {
    tree = ReactTestRenderer.create(
      wrap(
        <DiscoverHomeScreen
          navigation={nav}
          route={{key: 'd', name: 'DiscoverHome', params: undefined} as never}
        />,
      ),
    );
  });
  await ReactTestRenderer.act(async () => {
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
  });
  const voice = tree!.root.findByProps({
    accessibilityLabel: 'Voice search. Tap to speak.',
  });
  expect(voice).toBeTruthy();
  expect(
    tree!.root.findByProps({accessibilityLabel: 'Search for a service'}),
  ).toBeTruthy();
  expect(
    tree!.root.findByProps({
      accessibilityLabel: 'Browse Electrician providers',
    }),
  ).toBeTruthy();
});

test('ResultsScreen need-area empty state asks to choose area', async () => {
  let tree: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(() => {
    tree = ReactTestRenderer.create(
      wrap(
        <ResultsScreen
          navigation={nav}
          route={
            {key: 'r', name: 'Results', params: {q: 'Electrician'}} as never
          }
        />,
      ),
    );
  });
  await ReactTestRenderer.act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
  expect(tree!.root.findByProps({testID: 'results-need-area'})).toBeTruthy();
  expect(
    tree!.root.findByProps({accessibilityLabel: 'Choose area'}),
  ).toBeTruthy();
  expect(
    tree!.root.findAllByType(require('react-native').Text).some(
      node =>
        String(node.props.children) ===
        'Please choose an area to see nearby providers',
    ),
  ).toBe(true);
});

test('ResultsScreen empty copy uses q variant when location set', async () => {
  const AsyncStorage = require('@react-native-async-storage/async-storage')
    .default;
  await AsyncStorage.setItem(
    'rodwork.lastSearchLocation',
    JSON.stringify({
      lat: 6.524,
      lng: 3.379,
      source: 'manual',
      areaLabel: 'Lagos',
      cachedAt: new Date().toISOString(),
    }),
  );
  global.fetch = jest.fn().mockResolvedValue({
    ok: true,
    status: 200,
    json: async () => ({data: [], next_cursor: null}),
  }) as unknown as typeof fetch;

  let tree: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(() => {
    tree = ReactTestRenderer.create(
      wrap(
        <ResultsScreen
          navigation={nav}
          route={
            {key: 'r2', name: 'Results', params: {q: 'Electrician'}} as never
          }
        />,
      ),
    );
  });
  await ReactTestRenderer.act(async () => {
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
  });

  const copy = tree!.root.findByProps({testID: 'results-empty-copy'});
  expect(String(copy.props.children)).toContain(
    "No providers found for 'Electrician'",
  );
  expect(String(copy.props.children)).toContain('Lagos');
});

test('DiscoverHome Search with no location opens permission prompt', async () => {
  const AsyncStorage = require('@react-native-async-storage/async-storage')
    .default;
  await AsyncStorage.clear();

  let tree: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(() => {
    tree = ReactTestRenderer.create(
      wrap(
        <DiscoverHomeScreen
          navigation={nav}
          route={{key: 'd2', name: 'DiscoverHome', params: undefined} as never}
        />,
      ),
    );
  });
  await ReactTestRenderer.act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });

  const input = tree!.root.findByProps({
    accessibilityLabel: 'Search for a service',
  });
  await ReactTestRenderer.act(() => {
    input.props.onChangeText('Electrician');
  });
  const search = tree!.root.findByProps({
    accessibilityLabel: 'Search for providers.',
  });
  await ReactTestRenderer.act(() => {
    search.props.onPress();
  });
  expect(
    tree!.root.findByProps({testID: 'location-permission-prompt'}).props
      .visible,
  ).toBe(true);
});

test('ProviderDetailScreen renders Login to call without preview gate', async () => {
  global.fetch = jest.fn().mockResolvedValue({
    ok: true,
    status: 200,
    json: async () => ({
      provider: {
        id: 1,
        display_name: 'Ada Fixes',
        profile_type: 'individual',
        is_mobile: true,
        is_discoverable: true,
        availability_label: 'Available',
        coverage_summary: {
          label: 'Covers Yaba',
          named_areas: ['Yaba'],
          is_mobile: true,
          covers_all_services: false,
        },
        services: [{id: 1, name: 'Plumbing', slug: 'plumbing'}],
        average_rating: 4.5,
        total_reviews: 2,
        recent_reviews: [
          {
            id: 10,
            rating: 5,
            text: 'Great work',
            provider_response: null,
            created_at: null,
            customer_name_masked: 'Customer •••1234',
          },
        ],
      },
    }),
  });

  let tree: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(async () => {
    tree = ReactTestRenderer.create(
      wrap(
        <ProviderDetailScreen
          navigation={nav}
          route={
            {
              key: 'p',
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
    await Promise.resolve();
  });
  expect(tree!.root.findByProps({testID: 'screen-ProviderDetail'})).toBeTruthy();
  expect(tree!.root.findByProps({testID: 'login-to-call'})).toBeTruthy();
  expect(() =>
    tree!.root.findByProps({accessibilityLabel: 'Preview call gate'}),
  ).toThrow();
});

test('CallGateScreen renders Call Now control', async () => {
  let tree: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(() => {
    tree = ReactTestRenderer.create(
      wrap(
        <CallGateScreen
          navigation={nav}
          route={
            {
              key: 'c',
              name: 'CallGate',
              params: {providerName: 'Ada Fixes', providerId: 1},
            } as never
          }
        />,
      ),
    );
  });
  await ReactTestRenderer.act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
  expect(tree!.root.findByProps({testID: 'screen-CallGate'})).toBeTruthy();
  expect(tree!.root.findByProps({testID: 'callgate-call-now'})).toBeTruthy();
});

test('RecentContactsScreen renders empty state', async () => {
  let tree: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(() => {
    tree = ReactTestRenderer.create(wrap(<RecentContactsScreen />));
  });
  await ReactTestRenderer.act(async () => {
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
  });
  expect(
    tree!.root.findByProps({testID: 'screen-Recent Contacts'}),
  ).toBeTruthy();
  expect(tree!.root.findByProps({testID: 'recent-empty'})).toBeTruthy();
});

test('AccountScreen renders theme toggle', async () => {
  let tree: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(() => {
    tree = ReactTestRenderer.create(wrap(<AccountScreen />));
  });
  expect(tree!.root.findByProps({testID: 'screen-Account'})).toBeTruthy();
  expect(
    tree!.root.findByProps({
      accessibilityLabel: 'Switch to dark theme',
    }),
  ).toBeTruthy();
});
