/**
 * @format
 */

import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import {ActivityIndicator, Text} from 'react-native';
import {NavigationContainer} from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {ThemeProvider} from '../src/theme/ThemeProvider';
import {AuthProvider} from '../src/contexts/AuthContext';
import {
  LocationProvider,
  useLocationContext,
} from '../src/contexts/LocationContext';
import {DiscoverHomeScreen} from '../src/screens/DiscoverHomeScreen';
import * as locationLib from '../src/lib/location';
import {
  SEARCH_LOCATION_KEY,
  type SearchLocation,
} from '../src/lib/location';

jest.mock('../src/hooks/useTaxonomy', () => ({
  useTaxonomy: () => ({
    categories: [{id: 1, name: 'Electrician', slug: 'electrician'}],
    loading: false,
    isLoading: false,
  }),
}));

jest.mock('../src/hooks/useVoiceSearch', () => ({
  useVoiceSearch: () => ({
    isListening: false,
    transcript: '',
    error: null,
    startListening: jest.fn(),
    stopListening: jest.fn(),
    resetTranscript: jest.fn(),
  }),
}));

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

async function flush() {
  await ReactTestRenderer.act(async () => {
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
  });
}

beforeEach(async () => {
  await AsyncStorage.clear();
  jest.clearAllMocks();
  jest.restoreAllMocks();
});

test('hydration pending shows Search loading state', async () => {
  let resolveCache: (v: SearchLocation | null) => void = () => {};
  const pending = new Promise<SearchLocation | null>(resolve => {
    resolveCache = resolve;
  });
  const spy = jest
    .spyOn(locationLib, 'loadCachedSearchLocation')
    .mockImplementation(() => pending);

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

  const searchBtn = tree!.root.findByProps({testID: 'discover-search-button'});
  expect(searchBtn.props.disabled).toBe(true);
  expect(tree!.root.findAllByType(ActivityIndicator).length).toBeGreaterThan(0);
  expect(tree!.root.findByProps({testID: 'location-hydrating'})).toBeTruthy();

  await ReactTestRenderer.act(async () => {
    resolveCache(null);
    await pending;
  });
  await flush();
  spy.mockRestore();
});

test('hydration complete with cache → Search navigates silently', async () => {
  const cached: SearchLocation = {
    lat: 6.52,
    lng: 3.37,
    source: 'manual',
    areaLabel: 'Yaba',
    cachedAt: new Date().toISOString(),
  };
  await AsyncStorage.setItem(SEARCH_LOCATION_KEY, JSON.stringify(cached));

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
    tree!.root.findByProps({testID: 'location-searching-near'}).props.children,
  ).toEqual(expect.arrayContaining(['Searching near: ', 'Yaba']));

  const input = tree!.root.findByProps({
    accessibilityLabel: 'Search for a service',
  });
  await ReactTestRenderer.act(() => {
    input.props.onChangeText('Electrician');
  });
  const search = tree!.root.findByProps({testID: 'discover-search-button'});
  await ReactTestRenderer.act(() => {
    search.props.onPress();
  });

  expect(nav.navigate).toHaveBeenCalledWith(
    'Results',
    expect.objectContaining({
      lat: 6.52,
      lng: 3.37,
      areaLabel: 'Yaba',
    }),
  );
  expect(
    tree!.root.findByProps({testID: 'location-permission-prompt'}).props
      .visible,
  ).toBe(false);
});

test('no cache → Search triggers GPS/permission flow', async () => {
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

  const input = tree!.root.findByProps({
    accessibilityLabel: 'Search for a service',
  });
  await ReactTestRenderer.act(() => {
    input.props.onChangeText('Electrician');
  });
  await ReactTestRenderer.act(() => {
    tree!.root.findByProps({testID: 'discover-search-button'}).props.onPress();
  });

  expect(
    tree!.root.findByProps({testID: 'location-permission-prompt'}).props
      .visible,
  ).toBe(true);
});

function LocationProbe() {
  const api = useLocationContext();
  return (
    <Text testID="probe-label">
      {api.isHydrating
        ? 'hydrating'
        : api.location?.areaLabel ?? 'none'}
    </Text>
  );
}

test('manual area set updates LocationContext and persists', async () => {
  let ctx: ReturnType<typeof useLocationContext> | null = null;
  function Capture() {
    ctx = useLocationContext();
    return <LocationProbe />;
  }

  await ReactTestRenderer.act(() => {
    ReactTestRenderer.create(wrap(<Capture />));
  });
  await flush();

  await ReactTestRenderer.act(async () => {
    await ctx!.setLocation({
      lat: 6.45,
      lng: 3.39,
      source: 'manual',
      areaLabel: 'Lagos Island',
    });
  });
  await flush();

  expect(ctx!.location?.areaLabel).toBe('Lagos Island');
  const stored = await AsyncStorage.getItem(SEARCH_LOCATION_KEY);
  expect(stored).toBeTruthy();
  expect(JSON.parse(stored!).areaLabel).toBe('Lagos Island');
});

test('app restart restores cache silently via LocationProvider', async () => {
  const cached: SearchLocation = {
    lat: 6.6,
    lng: 3.35,
    source: 'gps',
    areaLabel: 'your current location',
    cachedAt: new Date().toISOString(),
  };
  await AsyncStorage.setItem(SEARCH_LOCATION_KEY, JSON.stringify(cached));

  let ctx: ReturnType<typeof useLocationContext> | null = null;
  function Capture() {
    ctx = useLocationContext();
    return <LocationProbe />;
  }

  let tree: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(() => {
    tree = ReactTestRenderer.create(wrap(<Capture />));
  });
  await flush();

  expect(ctx!.isHydrating).toBe(false);
  expect(ctx!.location?.lat).toBe(6.6);
  expect(ctx!.location?.areaLabel).toBe('your current location');
  expect(tree!.root.findByProps({testID: 'probe-label'}).props.children).toBe(
    'your current location',
  );
});
