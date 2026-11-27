/**
 * @format
 */

import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import {NavigationContainer} from '@react-navigation/native';
import {ThemeProvider} from '../src/theme/ThemeProvider';
import {ProviderAvatar} from '../src/components/ProviderAvatar';
import {ProviderProfileScreen} from '../src/screens/provider/ProviderProfileScreen';
import {
  getProviderOnboardingState,
  listProviderCoverage,
  uploadProviderPhoto,
} from '../src/lib/api';

jest.mock('react-native-image-picker', () => ({
  launchImageLibrary: jest.fn(),
}));

jest.mock('../src/lib/api', () => {
  const actual = jest.requireActual('../src/lib/api');
  return {
    ...actual,
    getProviderOnboardingState: jest.fn(),
    startProviderOnboarding: jest.fn(),
    listProviderCoverage: jest.fn(),
    setCoverage: jest.fn(),
    uploadProviderPhoto: jest.fn(),
    deleteProviderPhoto: jest.fn(),
  };
});

jest.mock('../src/hooks/useTaxonomy', () => ({
  useTaxonomy: () => ({categories: [], loading: false, error: null}),
}));

const {launchImageLibrary} = require('react-native-image-picker');

function wrap(node: React.ReactElement) {
  return (
    <NavigationContainer>
      <ThemeProvider>{node}</ThemeProvider>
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

beforeEach(() => {
  jest.clearAllMocks();
  (getProviderOnboardingState as jest.Mock).mockResolvedValue({
    ok: true,
    status: 200,
    data: {
      state: 'discoverable',
      next: [],
      profile: {
        id: 1,
        display_name: 'Ada Provider',
        profile_type: 'individual',
        is_mobile: true,
        is_discoverable: true,
        profile_photo_url: null,
      },
    },
  });
  (listProviderCoverage as jest.Mock).mockResolvedValue({
    ok: true,
    status: 200,
    data: {coverage: []},
  });
  (launchImageLibrary as jest.Mock).mockResolvedValue({
    didCancel: false,
    assets: [
      {
        uri: 'file:///tmp/avatar.jpg',
        fileName: 'avatar.jpg',
        type: 'image/jpeg',
      },
    ],
  });
  (uploadProviderPhoto as jest.Mock).mockResolvedValue({
    ok: true,
    status: 200,
    data: {
      photo_url: 'http://localhost:8000/storage/providers/1/a.jpg',
      type: 'profile',
    },
  });
});

test('ProviderAvatar falls back to initial placeholder', async () => {
  let tree: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(async () => {
    tree = ReactTestRenderer.create(
      <ProviderAvatar name="Kwame" photoUrl={null} />,
    );
  });
  const texts = tree!.root.findAllByType(require('react-native').Text);
  expect(texts.some(n => String(n.props.children).includes('K'))).toBe(true);
});

test('ProviderProfileScreen opens picker and uploads', async () => {
  let tree: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(async () => {
    tree = ReactTestRenderer.create(wrap(<ProviderProfileScreen />));
  });
  await flush();

  expect(tree!.root.findByProps({testID: 'upload-photo-button'})).toBeTruthy();

  await ReactTestRenderer.act(async () => {
    tree!.root.findByProps({testID: 'upload-photo-button'}).props.onPress();
    await Promise.resolve();
    await Promise.resolve();
  });
  await flush();

  expect(launchImageLibrary).toHaveBeenCalled();
  expect(uploadProviderPhoto).toHaveBeenCalledWith(
    expect.objectContaining({
      type: 'profile',
      uri: 'file:///tmp/avatar.jpg',
    }),
  );
});
