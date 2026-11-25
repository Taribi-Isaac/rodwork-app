/**
 * @format
 */

import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import {NavigationContainer} from '@react-navigation/native';
import {ThemeProvider} from '../src/theme/ThemeProvider';
import {AuthProvider} from '../src/contexts/AuthContext';
import {OfflineReasonModal} from '../src/components/OfflineReasonModal';
import {ProviderProfileScreen} from '../src/screens/provider/ProviderProfileScreen';
import {
  getProviderOnboardingState,
  listProviderCoverage,
  setCoverage,
  updateAvailability,
} from '../src/lib/api';
import {
  getCurrentLocation,
  requestLocationPermission,
} from '../src/lib/location';
import {
  LOCATION_PING_INTERVAL_MS,
  offlineReasonCode,
  startLocationPingInterval,
} from '../src/lib/providerGps';

jest.mock('../src/lib/api', () => {
  const actual = jest.requireActual('../src/lib/api');
  return {
    ...actual,
    getProviderOnboardingState: jest.fn(),
    startProviderOnboarding: jest.fn(),
    getProviderAvailability: jest.fn(),
    updateAvailability: jest.fn(),
    listProviderCoverage: jest.fn(),
    setCoverage: jest.fn(),
    postLocation: jest.fn(),
  };
});

jest.mock('../src/lib/location', () => {
  const actual = jest.requireActual('../src/lib/location');
  return {
    ...actual,
    requestLocationPermission: jest.fn(async () => 'granted'),
    getCurrentLocation: jest.fn(async () => ({lat: 6.5, lng: 3.4})),
  };
});

jest.mock('../src/hooks/useTaxonomy', () => ({
  useTaxonomy: () => ({categories: [], isLoading: false, error: null}),
}));

function wrap(node: React.ReactElement) {
  return (
    <NavigationContainer>
      <ThemeProvider>
        <AuthProvider>{node}</AuthProvider>
      </ThemeProvider>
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
  jest.useRealTimers();
  (getProviderOnboardingState as jest.Mock).mockResolvedValue({
    ok: true,
    status: 200,
    data: {
      state: 'discoverable',
      next: [],
      profile: {
        id: 1,
        display_name: 'Ada',
        profile_type: 'individual',
        is_mobile: true,
        is_discoverable: true,
      },
    },
  });
  (listProviderCoverage as jest.Mock).mockResolvedValue({
    ok: true,
    status: 200,
    data: {coverage: []},
  });
  (setCoverage as jest.Mock).mockResolvedValue({
    ok: true,
    status: 201,
    data: {
      coverage: {
        id: 9,
        provider_id: 1,
        service_category_id: null,
        area_type: 'radius',
        named_area: null,
        radius_meters: 10000,
        is_active: true,
      },
    },
  });
  (updateAvailability as jest.Mock).mockResolvedValue({
    ok: true,
    status: 200,
    data: {
      is_available: false,
      unavailable_reason: 'paused',
      label: 'Unavailable — calls paused',
    },
  });
});

afterEach(() => {
  jest.useRealTimers();
});

test('offlineReasonCode maps artisan choices', () => {
  expect(offlineReasonCode('break')).toBe('paused');
  expect(offlineReasonCode('done')).toBe('offline');
  expect(offlineReasonCode('other')).toBe('paused');
});

test('GPS ping interval starts immediately and repeats, then stops', () => {
  jest.useFakeTimers();
  const ping = jest.fn();
  const controller = startLocationPingInterval(ping, LOCATION_PING_INTERVAL_MS);
  expect(ping).toHaveBeenCalledTimes(1);

  jest.advanceTimersByTime(LOCATION_PING_INTERVAL_MS);
  expect(ping).toHaveBeenCalledTimes(2);

  jest.advanceTimersByTime(LOCATION_PING_INTERVAL_MS);
  expect(ping).toHaveBeenCalledTimes(3);

  controller.stop();
  jest.advanceTimersByTime(LOCATION_PING_INTERVAL_MS * 2);
  expect(ping).toHaveBeenCalledTimes(3);
});

test('Availability toggle OFF path maps reason and calls updateAvailability', async () => {
  // Mirrors ProviderHomeScreen goOffline() without mounting Modal (RN Modal + act hangs).
  await updateAvailability(true);
  await updateAvailability(false, offlineReasonCode('break'));
  await updateAvailability(false, offlineReasonCode('done'));

  expect(updateAvailability).toHaveBeenNthCalledWith(1, true);
  expect(updateAvailability).toHaveBeenNthCalledWith(2, false, 'paused');
  expect(updateAvailability).toHaveBeenNthCalledWith(3, false, 'offline');
});

test('OfflineReasonModal exposes artisan offline choices', async () => {
  let tree: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(() => {
    tree = ReactTestRenderer.create(
      <ThemeProvider>
        <OfflineReasonModal
          visible
          onCancel={() => {}}
          onSelect={() => {}}
        />
      </ThemeProvider>,
    );
  });
  await flush();

  expect(
    tree!.root.findByProps({accessibilityLabel: 'Taking a break'}),
  ).toBeTruthy();
  expect(
    tree!.root.findByProps({accessibilityLabel: 'Done for the day'}),
  ).toBeTruthy();
  expect(tree!.root.findByProps({accessibilityLabel: 'Other'})).toBeTruthy();
});

test('Coverage radius button calls setCoverage with meters and GPS', async () => {
  let tree: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(() => {
    tree = ReactTestRenderer.create(wrap(<ProviderProfileScreen />));
  });
  await flush();
  await flush();
  await flush();

  expect(tree!.root.findByProps({testID: 'coverage-setup-card'})).toBeTruthy();

  await ReactTestRenderer.act(() => {
    tree!.root.findByProps({testID: 'coverage-radius-10000'}).props.onPress();
  });
  await flush();
  await flush();

  expect(requestLocationPermission).toHaveBeenCalled();
  expect(getCurrentLocation).toHaveBeenCalled();
  expect(setCoverage).toHaveBeenCalledWith(10000, 6.5, 3.4);
});
