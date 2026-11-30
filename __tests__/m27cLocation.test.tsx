/**
 * @format
 */

import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import {NavigationContainer} from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {ThemeProvider} from '../src/theme/ThemeProvider';
import {AuthProvider, useAuth} from '../src/contexts/AuthContext';
import {ProviderProfileScreen} from '../src/screens/provider/ProviderProfileScreen';
import {RecentContactsScreen} from '../src/screens/RecentContactsScreen';
import {clearToken} from '../src/lib/secureToken';
import {
  clearRecentContacts,
  recordRecentContact,
} from '../src/lib/recentContacts';
import {LocationError} from '../src/lib/location';
import * as api from '../src/lib/api';
import * as location from '../src/lib/location';

jest.mock('../src/lib/api', () => {
  const actual = jest.requireActual('../src/lib/api');
  return {
    ...actual,
    getProviderOnboardingState: jest.fn(),
    startProviderOnboarding: jest.fn(),
    listProviderCoverage: jest.fn(),
    setCoverage: jest.fn(),
    uploadProviderPhoto: jest.fn(),
    createLocationShare: jest.fn(),
    revokeLocationShare: jest.fn(),
    fetchRecentContacts: jest.fn(async () => ({
      ok: false,
      error: {message: 'offline'},
    })),
  };
});

jest.mock('../src/lib/toast', () => ({
  showError: jest.fn(),
  showSuccess: jest.fn(),
}));

jest.mock('../src/hooks/useTaxonomy', () => ({
  useTaxonomy: () => ({categories: [], loading: false}),
}));

jest.mock('react-native-image-picker', () => ({
  launchImageLibrary: jest.fn(async () => ({didCancel: true})),
}));

jest.mock('../src/lib/location', () => {
  const actual = jest.requireActual('../src/lib/location');
  return {
    ...actual,
    getCurrentLocation: jest.fn(),
    requestLocationPermission: jest.fn(async () => 'granted'),
    loadCachedSearchLocation: jest.fn(async () => null),
  };
});

jest.mock('@react-navigation/native', () => {
  const actual = jest.requireActual('@react-navigation/native');
  return {
    ...actual,
    useNavigation: () => ({
      navigate: jest.fn(),
      goBack: jest.fn(),
      getParent: jest.fn(() => ({navigate: jest.fn()})),
    }),
  };
});

function wrap(node: React.ReactElement) {
  return (
    <NavigationContainer>
      <ThemeProvider>
        <AuthProvider>{node}</AuthProvider>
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
  await clearRecentContacts();
  await AsyncStorage.clear();
  jest.clearAllMocks();
  (location.requestLocationPermission as jest.Mock).mockResolvedValue(
    'granted',
  );
  (location.loadCachedSearchLocation as jest.Mock).mockResolvedValue(null);
  (api.getProviderOnboardingState as jest.Mock).mockResolvedValue({
    ok: true,
    data: {
      state: 'discoverable',
      next: [],
      profile: {
        id: 1,
        display_name: 'Coverage Pro',
        profile_type: 'individual',
        is_mobile: true,
        is_discoverable: true,
      },
    },
  });
  (api.listProviderCoverage as jest.Mock).mockResolvedValue({
    ok: true,
    data: {coverage: []},
  });
  (api.setCoverage as jest.Mock).mockResolvedValue({
    ok: true,
    data: {coverage: []},
  });
});

async function renderProfileReady() {
  let tree: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(() => {
    tree = ReactTestRenderer.create(wrap(<ProviderProfileScreen />));
  });
  for (let i = 0; i < 10; i++) {
    await flush();
    try {
      tree!.root.findByProps({testID: 'coverage-radius-5000'});
      return tree!;
    } catch {
      // still loading
    }
  }
  return tree!;
}

test('ProviderProfileScreen shows recovery modal on GPS failure', async () => {
  (location.getCurrentLocation as jest.Mock).mockRejectedValue(
    new LocationError('timeout', 'timed out', []),
  );
  (location.loadCachedSearchLocation as jest.Mock).mockResolvedValue({
    lat: 6.5,
    lng: 3.4,
    source: 'manual',
    areaLabel: 'Lagos',
    cachedAt: new Date().toISOString(),
  });

  const tree = await renderProfileReady();

  await ReactTestRenderer.act(async () => {
    await tree.root.findByProps({testID: 'coverage-radius-5000'}).props.onPress();
  });
  for (let i = 0; i < 8; i++) {
    await flush();
  }

  expect(
    tree.root.findByProps({testID: 'coverage-location-recovery'}),
  ).toBeTruthy();
  const body = tree.root.findByProps({
    testID: 'coverage-location-recovery-body',
  }).props.children;
  expect(String(body)).toMatch(/taking longer than usual/i);
});

test('ProviderProfileScreen Use Saved Area saves coverage from cache', async () => {
  (location.getCurrentLocation as jest.Mock).mockRejectedValue(
    new LocationError('timeout', 'timed out', []),
  );
  (location.loadCachedSearchLocation as jest.Mock).mockResolvedValue({
    lat: 6.52,
    lng: 3.37,
    source: 'manual',
    areaLabel: 'Yaba',
    cachedAt: new Date().toISOString(),
  });

  const tree = await renderProfileReady();

  await ReactTestRenderer.act(async () => {
    await tree.root.findByProps({testID: 'coverage-radius-10000'}).props.onPress();
  });
  for (let i = 0; i < 8; i++) {
    await flush();
  }

  await ReactTestRenderer.act(async () => {
    await tree.root
      .findByProps({testID: 'coverage-location-recovery-use-saved'})
      .props.onPress();
  });
  for (let i = 0; i < 8; i++) {
    await flush();
  }

  expect(api.setCoverage).toHaveBeenCalledWith(10000, 6.52, 3.37);
});

test('ProviderProfileScreen Try Again re-invokes location', async () => {
  (location.getCurrentLocation as jest.Mock)
    .mockRejectedValueOnce(new LocationError('unavailable', 'off', []))
    .mockResolvedValueOnce({lat: 6.1, lng: 3.1, accuracy: 'high'});
  (location.loadCachedSearchLocation as jest.Mock).mockResolvedValue(null);

  const tree = await renderProfileReady();

  await ReactTestRenderer.act(async () => {
    await tree.root.findByProps({testID: 'coverage-radius-15000'}).props.onPress();
  });
  for (let i = 0; i < 8; i++) {
    await flush();
  }

  expect(
    tree.root.findByProps({testID: 'coverage-location-recovery'}),
  ).toBeTruthy();

  await ReactTestRenderer.act(async () => {
    await tree.root
      .findByProps({testID: 'coverage-location-recovery-try-again'})
      .props.onPress();
  });
  for (let i = 0; i < 10; i++) {
    await flush();
  }

  expect(location.getCurrentLocation).toHaveBeenCalledTimes(2);
  expect(api.setCoverage).toHaveBeenCalledWith(15000, 6.1, 3.1);
});

test('RecentContactsScreen shows recovery modal on GPS failure', async () => {
  await recordRecentContact({providerId: 55, name: 'Share Fail Pro'});
  (location.getCurrentLocation as jest.Mock).mockRejectedValue(
    new LocationError('permission_denied', 'denied', []),
  );
  (location.loadCachedSearchLocation as jest.Mock).mockResolvedValue({
    lat: 6.4,
    lng: 3.3,
    source: 'cached',
    cachedAt: new Date().toISOString(),
  });

  let tree: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(() => {
    tree = ReactTestRenderer.create(
      wrap(
        <SeededAuth>
          <RecentContactsScreen />
        </SeededAuth>,
      ),
    );
  });
  for (let i = 0; i < 10; i++) {
    await flush();
  }

  await ReactTestRenderer.act(async () => {
    tree!.root.findByProps({testID: 'share-location-55'}).props.onPress();
  });
  await ReactTestRenderer.act(async () => {
    await tree!.root.findByProps({testID: 'recent-confirm-share'}).props.onPress();
  });
  for (let i = 0; i < 8; i++) {
    await flush();
  }

  expect(
    tree!.root.findByProps({testID: 'recent-location-recovery'}),
  ).toBeTruthy();
  const body = tree!.root.findByProps({
    testID: 'recent-location-recovery-body',
  }).props.children;
  expect(String(body)).toMatch(/permission is off/i);
});
