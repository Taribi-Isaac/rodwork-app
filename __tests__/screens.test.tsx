/**
 * @format
 */

import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import {ThemeProvider} from '../src/theme/ThemeProvider';
import {DiscoverHomeScreen} from '../src/screens/DiscoverHomeScreen';
import {ResultsScreen} from '../src/screens/ResultsScreen';
import {ProviderDetailScreen} from '../src/screens/ProviderDetailScreen';
import {CallGateScreen} from '../src/screens/CallGateScreen';
import {RecentContactsScreen} from '../src/screens/RecentContactsScreen';
import {AccountScreen} from '../src/screens/AccountScreen';

const nav = {
  navigate: jest.fn(),
  goBack: jest.fn(),
  setOptions: jest.fn(),
} as never;

function wrap(node: React.ReactElement) {
  return <ThemeProvider>{node}</ThemeProvider>;
}

test('DiscoverHomeScreen renders with voice accessibility label', async () => {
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
  const voice = tree!.root.findByProps({
    accessibilityLabel: 'Voice search. Tap to use voice.',
  });
  expect(voice).toBeTruthy();
  expect(
    tree!.root.findByProps({accessibilityLabel: 'Search for a service'}),
  ).toBeTruthy();
  expect(
    tree!.root.findByProps({accessibilityLabel: 'Electrician category'}),
  ).toBeTruthy();
});

test('ResultsScreen renders need-area state', async () => {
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
  });
  expect(
    tree!.root.findByProps({accessibilityLabel: 'Set area'}),
  ).toBeTruthy();
});

test('ProviderDetailScreen renders Login to call when unauthenticated', async () => {
  let tree: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(() => {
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
  });
  expect(tree!.root.findByProps({testID: 'screen-ProviderDetail'})).toBeTruthy();
  expect(
    tree!.root.findByProps({accessibilityLabel: 'Preview call gate'}),
  ).toBeTruthy();
});

test('CallGateScreen renders disabled Start Call', async () => {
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
  expect(tree!.root.findByProps({testID: 'screen-CallGate'})).toBeTruthy();
  expect(
    tree!.root.findByProps({
      accessibilityLabel: 'Start call. Available after phone verification',
    }),
  ).toBeTruthy();
});

test('RecentContactsScreen renders', async () => {
  let tree: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(() => {
    tree = ReactTestRenderer.create(wrap(<RecentContactsScreen />));
  });
  expect(
    tree!.root.findByProps({testID: 'screen-Recent Contacts'}),
  ).toBeTruthy();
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
