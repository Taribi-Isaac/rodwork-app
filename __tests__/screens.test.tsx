/**
 * @format
 */

import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import {DiscoverHomeScreen} from '../src/screens/DiscoverHomeScreen';
import {ProviderDetailScreen} from '../src/screens/ProviderDetailScreen';
import {CallGateScreen} from '../src/screens/CallGateScreen';
import {HandoffScreen} from '../src/screens/HandoffScreen';
import {RecentContactsScreen} from '../src/screens/RecentContactsScreen';
import {AccountScreen} from '../src/screens/AccountScreen';

const nav = {
  navigate: jest.fn(),
  goBack: jest.fn(),
  setOptions: jest.fn(),
} as never;

const route = {key: 'k', name: 'DiscoverHome', params: undefined} as never;

test('DiscoverHomeScreen renders', async () => {
  let tree: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(() => {
    tree = ReactTestRenderer.create(
      <DiscoverHomeScreen navigation={nav} route={route} />,
    );
  });
  expect(tree!.root.findByProps({testID: 'screen-DiscoverHome'})).toBeTruthy();
});

test('ProviderDetailScreen renders', async () => {
  let tree: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(() => {
    tree = ReactTestRenderer.create(
      <ProviderDetailScreen
        navigation={nav}
        route={{...route, name: 'ProviderDetail'} as never}
      />,
    );
  });
  expect(tree!.root.findByProps({testID: 'screen-ProviderDetail'})).toBeTruthy();
});

test('CallGateScreen renders', async () => {
  let tree: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(() => {
    tree = ReactTestRenderer.create(
      <CallGateScreen
        navigation={nav}
        route={{...route, name: 'CallGate'} as never}
      />,
    );
  });
  expect(tree!.root.findByProps({testID: 'screen-CallGate'})).toBeTruthy();
});

test('HandoffScreen renders', async () => {
  let tree: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(() => {
    tree = ReactTestRenderer.create(<HandoffScreen />);
  });
  expect(tree!.root.findByProps({testID: 'screen-Handoff'})).toBeTruthy();
});

test('RecentContactsScreen renders', async () => {
  let tree: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(() => {
    tree = ReactTestRenderer.create(<RecentContactsScreen />);
  });
  expect(
    tree!.root.findByProps({testID: 'screen-Recent Contacts'}),
  ).toBeTruthy();
});

test('AccountScreen renders', async () => {
  let tree: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(() => {
    tree = ReactTestRenderer.create(<AccountScreen />);
  });
  expect(tree!.root.findByProps({testID: 'screen-Account'})).toBeTruthy();
});
