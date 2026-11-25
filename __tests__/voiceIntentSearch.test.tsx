/**
 * @format
 */

import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import {NavigationContainer} from '@react-navigation/native';
import {ThemeProvider} from '../src/theme/ThemeProvider';
import {AuthProvider} from '../src/contexts/AuthContext';
import {DiscoverHomeScreen} from '../src/screens/DiscoverHomeScreen';
import {clearToken} from '../src/lib/secureToken';
import * as api from '../src/lib/api';
import * as location from '../src/lib/location';

const mockVoiceState = {
  isListening: false,
  transcript: 'electrician in yaba',
  error: null as string | null,
  errorMessage: null as string | null,
  isAvailable: true,
  startListening: jest.fn(async () => {}),
  stopListening: jest.fn(async () => {}),
  resetTranscript: jest.fn(),
  clearError: jest.fn(),
};

jest.mock('../src/hooks/useVoiceSearch', () => ({
  useVoiceSearch: () => mockVoiceState,
}));

jest.mock('../src/lib/api', () => {
  const actual = jest.requireActual('../src/lib/api');
  return {
    ...actual,
    searchByVoice: jest.fn(),
  };
});

jest.mock('../src/lib/location', () => {
  const actual = jest.requireActual('../src/lib/location');
  return {
    ...actual,
    loadCachedSearchLocation: jest.fn(async () => ({
      lat: 6.524,
      lng: 3.379,
      source: 'cached',
      areaLabel: 'Lagos',
    })),
  };
});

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
        <AuthProvider>{node}</AuthProvider>
      </ThemeProvider>
    </NavigationContainer>
  );
}

beforeEach(async () => {
  await clearToken();
  nav.navigate.mockClear();
  mockVoiceState.transcript = 'electrician in yaba';
  mockVoiceState.isListening = false;
  mockVoiceState.error = null;
  (api.searchByVoice as jest.Mock).mockResolvedValue({
    ok: true,
    status: 200,
    data: {
      parsed_query: 'Electrician',
      parsed_lat: 6.5095,
      parsed_lng: 3.3711,
      parsed_area_label: 'Yaba',
      service_category_id: 1,
      providers: [],
    },
  });
  global.fetch = jest.fn().mockResolvedValue({
    ok: false,
    status: 500,
    json: async () => ({status: 'error'}),
  }) as unknown as typeof fetch;
});

test('voice Search navigates to Results with parsed Electrician / Yaba params', async () => {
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
  });

  expect(
    tree!.root.findByProps({testID: 'voice-transcript-modal'}).props.visible,
  ).toBe(true);

  await ReactTestRenderer.act(async () => {
    await tree!.root
      .findByProps({accessibilityLabel: 'Search with voice result'})
      .props.onPress();
  });
  await ReactTestRenderer.act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });

  expect(api.searchByVoice).toHaveBeenCalledWith(
    'electrician in yaba',
    6.524,
    3.379,
    expect.any(Object),
    'Lagos',
  );
  expect(nav.navigate).toHaveBeenCalledWith(
    'Results',
    expect.objectContaining({
      q: 'Electrician',
      categoryLabel: 'Electrician',
      service_category_id: 1,
      lat: 6.5095,
      lng: 3.3711,
      areaLabel: 'Yaba',
    }),
  );
  expect(location.loadCachedSearchLocation).toHaveBeenCalled();
});

test('voice Search falls back to raw transcript when API fails', async () => {
  (api.searchByVoice as jest.Mock).mockResolvedValue({
    ok: false,
    status: 500,
    error: {status: 'error', code: 'server_error', message: 'down'},
  });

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
  });

  await ReactTestRenderer.act(async () => {
    await tree!.root
      .findByProps({accessibilityLabel: 'Search with voice result'})
      .props.onPress();
  });
  await ReactTestRenderer.act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });

  expect(nav.navigate).toHaveBeenCalledWith(
    'Results',
    expect.objectContaining({
      q: 'electrician in yaba',
      lat: 6.524,
      lng: 3.379,
    }),
  );
});
