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
import {clearToken} from '../src/lib/secureToken';

const nav = {
  navigate: jest.fn(),
  goBack: jest.fn(),
  setOptions: jest.fn(),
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
  jest.useRealTimers();
  await clearToken();
});

async function flush() {
  await ReactTestRenderer.act(async () => {
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
  });
}

function mockTaxonomyOk() {
  global.fetch = jest.fn().mockImplementation(async (url: string) => {
    if (String(url).includes('/api/taxonomy/categories')) {
      return {
        ok: true,
        status: 200,
        json: async () => ({
          data: [
            {
              id: 11,
              parent_id: null,
              slug: 'electrician',
              name: 'Electrician',
            },
            {
              id: 22,
              parent_id: null,
              slug: 'plumber',
              name: 'Plumber',
            },
          ],
        }),
      };
    }
    return {
      ok: true,
      status: 200,
      json: async () => ({data: [], next_cursor: null}),
    };
  }) as unknown as typeof fetch;
}

test(
  'DiscoverHome renders categories from taxonomy hook',
  async () => {
    mockTaxonomyOk();
    const AsyncStorage = require('@react-native-async-storage/async-storage')
      .default;
    await AsyncStorage.clear();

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
    await flush();
    await flush();

    expect(tree!.root.findByProps({testID: 'category-11'})).toBeTruthy();
    expect(tree!.root.findByProps({testID: 'category-22'})).toBeTruthy();
    expect(() =>
      tree!.root.findByProps({testID: 'category-fallback-electrician'}),
    ).toThrow();
  },
  15000,
);

test('category tap navigates with numeric service_category_id', async () => {
  mockTaxonomyOk();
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

  const navigate = jest.fn();
  const localNav = {...nav, navigate} as never;

  let tree: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(() => {
    tree = ReactTestRenderer.create(
      wrap(
        <DiscoverHomeScreen
          navigation={localNav}
          route={{key: 'd', name: 'DiscoverHome', params: undefined} as never}
        />,
      ),
    );
  });
  await flush();

  const cell = tree!.root.findByProps({testID: 'category-11'});
  await ReactTestRenderer.act(() => {
    cell.props.onPress();
  });

  expect(navigate).toHaveBeenCalledWith(
    'Results',
    expect.objectContaining({
      service_category_id: 11,
      categoryLabel: 'Electrician',
      lat: 6.524,
      lng: 3.379,
    }),
  );
  const args = navigate.mock.calls[0][1] as {q?: string};
  expect(args.q).toBeUndefined();
});

test('fallback category list renders on taxonomy API failure', async () => {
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
  await flush();

  expect(
    tree!.root.findByProps({testID: 'category-fallback-electrician'}),
  ).toBeTruthy();
  expect(
    tree!.root.findByProps({
      accessibilityLabel: 'Browse Electrician providers',
    }),
  ).toBeTruthy();
});

test('ResultsScreen passes service_category_id when provided', async () => {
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

  const fetchMock = jest.fn().mockResolvedValue({
    ok: true,
    status: 200,
    json: async () => ({data: [], next_cursor: null}),
  });
  global.fetch = fetchMock as unknown as typeof fetch;

  await ReactTestRenderer.act(() => {
    ReactTestRenderer.create(
      wrap(
        <ResultsScreen
          navigation={nav}
          route={
            {
              key: 'r',
              name: 'Results',
              params: {
                service_category_id: 11,
                categoryLabel: 'Electrician',
                lat: 6.524,
                lng: 3.379,
                areaLabel: 'Lagos',
              },
            } as never
          }
        />,
      ),
    );
  });
  await flush();

  expect(fetchMock).toHaveBeenCalled();
  const calledUrl = String(fetchMock.mock.calls[0][0]);
  expect(calledUrl).toContain('service_category_id=11');
});
