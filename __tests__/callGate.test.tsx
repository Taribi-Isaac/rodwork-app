/**
 * @format
 */

import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import {Linking, Text} from 'react-native';
import {NavigationContainer} from '@react-navigation/native';
import {ThemeProvider} from '../src/theme/ThemeProvider';
import {AuthProvider, useAuth} from '../src/contexts/AuthContext';
import {LocationProvider} from '../src/contexts/LocationContext';
import {CallGateScreen} from '../src/screens/CallGateScreen';
import {clearToken} from '../src/lib/secureToken';
import * as api from '../src/lib/api';

jest.mock('../src/lib/api', () => {
  const actual = jest.requireActual('../src/lib/api');
  return {
    ...actual,
    authorizeCall: jest.fn(),
    handoffCall: jest.fn(),
    initiateContact: jest.fn(),
    reportHandoffOutcome: jest.fn(),
    createLocationShare: jest.fn(),
    makeIdempotencyKey: jest.fn(() => 'idem_test_key'),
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
      areaLabel: 'Lagos',
    })),
    loadCachedSearchLocation: jest.fn(async () => null),
    requestLocationPermission: jest.fn(async () => 'granted'),
    getCurrentLocation: jest.fn(async () => ({lat: 6.52, lng: 3.37})),
    cacheGpsLocation: jest.fn(async (c: {lat: number; lng: number}) => ({
      ...c,
      source: 'gps',
      areaLabel: 'your current location',
      cachedAt: new Date().toISOString(),
    })),
    setManualLocation: jest.fn(async () => {}),
  };
});

const location = require('../src/lib/location');

const nav = {
  navigate: jest.fn(),
  goBack: jest.fn(),
  setOptions: jest.fn(),
  popToTop: jest.fn(),
  getParent: jest.fn(() => ({
    getParent: jest.fn(() => ({
      navigate: jest.fn(),
    })),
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

async function flush() {
  await ReactTestRenderer.act(async () => {
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
  });
}

const route = {
  key: 'cg',
  name: 'CallGate' as const,
  params: {
    providerId: 1,
    providerName: 'Lagos Sparks Electric',
    approximate_distance_km: 8,
    availability_label: 'Available',
  },
};

beforeEach(async () => {
  await clearToken();
  jest.clearAllMocks();
  location.loadCachedSearchLocation.mockResolvedValue(null);
  (api.initiateContact as jest.Mock).mockResolvedValue({
    contact_reference_id: 55,
  });
});

test('CallGate renders with provider info', async () => {
  let tree: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(() => {
    tree = ReactTestRenderer.create(
      wrap(
        <CallGateScreen navigation={nav as never} route={route as never} />,
      ),
    );
  });
  await flush();
  expect(tree!.root.findByProps({testID: 'screen-CallGate'})).toBeTruthy();
  expect(
    tree!.root.findByProps({testID: 'callgate-provider-card'}),
  ).toBeTruthy();
  const texts = tree!.root
    .findAllByType(Text)
    .map(n => String(n.props.children));
  expect(texts.some(t => t.includes('Lagos Sparks Electric'))).toBe(true);
});

test('Call Now disabled when location missing', async () => {
  let tree: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(() => {
    tree = ReactTestRenderer.create(
      wrap(
        <CallGateScreen navigation={nav as never} route={route as never} />,
      ),
    );
  });
  await flush();
  const btn = tree!.root.findByProps({testID: 'callgate-call-now'});
  expect(btn.props.accessibilityState.disabled).toBe(true);
  expect(tree!.root.findByProps({testID: 'callgate-need-location'})).toBeTruthy();
});

function SeededAuth({children}: {children: React.ReactNode}) {
  const {login} = useAuth();
  React.useEffect(() => {
    login('+2348012345678', 1, 'tok').catch(() => {});
  }, [login]);
  return <>{children}</>;
}

async function renderAuthedWithLocation() {
  location.loadCachedSearchLocation.mockResolvedValue({
    lat: 6.52,
    lng: 3.37,
    source: 'manual',
    areaLabel: 'Lagos',
    cachedAt: new Date().toISOString(),
  });
  location.getSearchLocation.mockResolvedValue({
    lat: 6.52,
    lng: 3.37,
    source: 'cached',
    areaLabel: 'Lagos',
  });
  let tree: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(() => {
    tree = ReactTestRenderer.create(
      wrap(
        <SeededAuth>
          <CallGateScreen navigation={nav as never} route={route as never} />
        </SeededAuth>,
      ),
    );
  });
  await flush();
  await flush();
  return tree!;
}

test('authorizeCall allow → handoff → Linking.openURL', async () => {
  const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(true as never);
  jest.spyOn(Linking, 'canOpenURL').mockResolvedValue(true);
  (api.authorizeCall as jest.Mock).mockResolvedValue({
    decision: 'allow',
    authorisation_token: 'auth_tok',
    expires_at: 'soon',
    provider: {id: 1, display_name: 'Ada', phone_masked: '***'},
  });
  (api.handoffCall as jest.Mock).mockResolvedValue({
    tel_uri: 'tel:+2348000000000',
    dialler_handoff_state: 'attempted',
    handoff_token: 'ho_1',
  });

  const tree = await renderAuthedWithLocation();
  await ReactTestRenderer.act(async () => {
    await tree.root.findByProps({testID: 'callgate-call-now'}).props.onPress();
  });
  await flush();

  expect(api.authorizeCall).toHaveBeenCalled();
  expect(api.handoffCall).toHaveBeenCalledWith('auth_tok');
  expect(openURL).toHaveBeenCalledWith('tel:+2348000000000');
  expect(api.reportHandoffOutcome).toHaveBeenCalledWith('ho_1', 'unknown');
  const {detectOutcome} = require('../src/lib/handoffOutcome');
  expect(detectOutcome).toHaveBeenCalledWith('ho_1');
  expect(nav.popToTop).not.toHaveBeenCalled();
  expect(
    tree.root.findByProps({testID: 'callgate-share-offer'}),
  ).toBeTruthy();
  expect(
    tree.root.findByProps({testID: 'callgate-share-location'}),
  ).toBeTruthy();
  openURL.mockRestore();
});

test('Linking.openURL failure reports os_unavailable and shows manual fallback', async () => {
  jest.spyOn(Linking, 'canOpenURL').mockResolvedValue(true);
  jest
    .spyOn(Linking, 'openURL')
    .mockRejectedValue(new Error('no dialler'));
  (api.authorizeCall as jest.Mock).mockResolvedValue({
    decision: 'allow',
    authorisation_token: 'auth_tok',
    expires_at: 'soon',
    provider: {id: 1, display_name: 'Ada', phone_masked: '***'},
  });
  (api.handoffCall as jest.Mock).mockResolvedValue({
    tel_uri: 'tel:+2348000000000',
    dialler_handoff_state: 'attempted',
    handoff_token: 'ho_fail',
  });

  const tree = await renderAuthedWithLocation();
  await ReactTestRenderer.act(async () => {
    await tree.root.findByProps({testID: 'callgate-call-now'}).props.onPress();
  });
  await flush();

  expect(api.reportHandoffOutcome).toHaveBeenCalledWith(
    'ho_fail',
    'os_unavailable',
  );
  expect(nav.popToTop).not.toHaveBeenCalled();
  expect(
    tree.root.findByProps({testID: 'callgate-dialer-fallback'}),
  ).toBeTruthy();
  expect(
    tree.root.findByProps({testID: 'callgate-fallback-number'}).props.children,
  ).toBe('+234 800 000 0000');
  expect(
    tree.root.findByProps({accessibilityLabel: 'Copy Number'}),
  ).toBeTruthy();
});

test('canOpenURL false shows dialer fallback with Copy Number', async () => {
  jest.spyOn(Linking, 'canOpenURL').mockResolvedValue(false);
  const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(true as never);
  (api.authorizeCall as jest.Mock).mockResolvedValue({
    decision: 'allow',
    authorisation_token: 'auth_tok',
    expires_at: 'soon',
    provider: {id: 1, display_name: 'Ada', phone_masked: '***'},
  });
  (api.handoffCall as jest.Mock).mockResolvedValue({
    tel_uri: 'tel:+2348012345678',
    dialler_handoff_state: 'attempted',
    handoff_token: 'ho_unsupported',
  });

  const tree = await renderAuthedWithLocation();
  await ReactTestRenderer.act(async () => {
    await tree.root.findByProps({testID: 'callgate-call-now'}).props.onPress();
  });
  await flush();

  expect(openURL).not.toHaveBeenCalled();
  expect(api.reportHandoffOutcome).toHaveBeenCalledWith(
    'ho_unsupported',
    'os_unavailable',
  );
  expect(
    tree.root.findByProps({testID: 'callgate-fallback-number'}).props.children,
  ).toBe('+234 801 234 5678');
  openURL.mockRestore();
});

test('authorizeCall deny shows modal', async () => {
  (api.authorizeCall as jest.Mock).mockResolvedValue({
    decision: 'deny',
    provider_unavailable_label: 'This provider is not taking calls right now.',
    reason_code: 'provider_unavailable',
  });
  const tree = await renderAuthedWithLocation();
  await ReactTestRenderer.act(async () => {
    await tree.root.findByProps({testID: 'callgate-call-now'}).props.onPress();
  });
  await flush();
  expect(tree.root.findByProps({testID: 'callgate-deny-modal'})).toBeTruthy();
});

test('422 location_required shows set area', async () => {
  (api.authorizeCall as jest.Mock).mockRejectedValue(
    new api.ApiValidationError(
      'We need your location to check which providers serve your area.',
      'location_required',
    ),
  );
  const tree = await renderAuthedWithLocation();
  await ReactTestRenderer.act(async () => {
    await tree.root.findByProps({testID: 'callgate-call-now'}).props.onPress();
  });
  await flush();
  expect(tree.root.findByProps({testID: 'callgate-error'})).toBeTruthy();
  expect(
    tree.root.findByProps({accessibilityLabel: 'Set your area'}),
  ).toBeTruthy();
});

test('429 shows rate-limit copy', async () => {
  (api.authorizeCall as jest.Mock).mockRejectedValue(
    new api.ApiRateLimitError(15),
  );
  const tree = await renderAuthedWithLocation();
  await ReactTestRenderer.act(async () => {
    await tree.root.findByProps({testID: 'callgate-call-now'}).props.onPress();
  });
  await flush();
  const errTexts = tree.root
    .findByProps({testID: 'callgate-error'})
    .findAllByType(Text)
    .map(n => String(n.props.children));
  expect(errTexts.some(t => t.includes('15') && /quickly/i.test(t))).toBe(
    true,
  );
});

test('network error shows retry', async () => {
  (api.authorizeCall as jest.Mock).mockRejectedValue(
    new api.ApiNetworkError(
      "Couldn't connect. Check your internet and try again.",
    ),
  );
  const tree = await renderAuthedWithLocation();
  await ReactTestRenderer.act(async () => {
    await tree.root.findByProps({testID: 'callgate-call-now'}).props.onPress();
  });
  await flush();
  expect(tree.root.findByProps({accessibilityLabel: 'Retry'})).toBeTruthy();
});

test('handoff token_expired shows try again copy', async () => {
  (api.authorizeCall as jest.Mock).mockResolvedValue({
    decision: 'allow',
    authorisation_token: 'auth_tok',
    expires_at: 'soon',
    provider: {id: 1, display_name: 'Ada', phone_masked: '***'},
  });
  (api.handoffCall as jest.Mock).mockRejectedValue(
    new api.ApiAuthError(
      'Call session expired. Please try again.',
      undefined,
      'token_expired',
    ),
  );
  const tree = await renderAuthedWithLocation();
  await ReactTestRenderer.act(async () => {
    await tree.root.findByProps({testID: 'callgate-call-now'}).props.onPress();
  });
  await flush();
  const errTexts = tree.root
    .findByProps({testID: 'callgate-error'})
    .findAllByType(Text)
    .map(n => String(n.props.children));
  expect(errTexts.some(t => /try again/i.test(t))).toBe(true);
});

test('not authenticated navigates to auth stack', async () => {
  const rootNavigate = jest.fn();
  const localNav = {
    ...nav,
    getParent: jest.fn(() => ({
      getParent: jest.fn(() => ({navigate: rootNavigate})),
    })),
  };
  location.loadCachedSearchLocation.mockResolvedValue({
    lat: 6.52,
    lng: 3.37,
    source: 'manual',
    areaLabel: 'Lagos',
    cachedAt: new Date().toISOString(),
  });
  let tree: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(() => {
    tree = ReactTestRenderer.create(
      wrap(
        <CallGateScreen
          navigation={localNav as never}
          route={route as never}
        />,
      ),
    );
  });
  await flush();
  await ReactTestRenderer.act(async () => {
    await tree!.root.findByProps({testID: 'callgate-call-now'}).props.onPress();
  });
  expect(rootNavigate).toHaveBeenCalledWith(
    'Auth',
    expect.objectContaining({screen: 'LoginPhone'}),
  );
});

test('after share, link modal stays until Done (no auto popToTop)', async () => {
  const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(true as never);
  jest.spyOn(Linking, 'canOpenURL').mockResolvedValue(true);
  (api.authorizeCall as jest.Mock).mockResolvedValue({
    decision: 'allow',
    authorisation_token: 'auth_tok',
    expires_at: 'soon',
    provider: {id: 1, display_name: 'Ada', phone_masked: '***'},
  });
  (api.handoffCall as jest.Mock).mockResolvedValue({
    tel_uri: 'tel:+2348000000000',
    dialler_handoff_state: 'attempted',
    handoff_token: 'ho_share',
  });
  (api.createLocationShare as jest.Mock).mockResolvedValue({
    ok: true,
    data: {share_token: 'tok_abc', expires_at: new Date(Date.now() + 3600000).toISOString()},
  });

  const tree = await renderAuthedWithLocation();
  await ReactTestRenderer.act(async () => {
    await tree.root.findByProps({testID: 'callgate-call-now'}).props.onPress();
  });
  await flush();

  await ReactTestRenderer.act(async () => {
    tree.root.findByProps({testID: 'callgate-share-location'}).props.onPress();
  });
  expect(
    tree.root.findByProps({testID: 'callgate-share-modal'}),
  ).toBeTruthy();

  await ReactTestRenderer.act(async () => {
    await tree.root.findByProps({testID: 'callgate-confirm-share'}).props.onPress();
  });
  await flush();
  await flush();

  expect(api.createLocationShare).toHaveBeenCalled();
  expect(nav.popToTop).not.toHaveBeenCalled();
  expect(
    tree.root.findByProps({testID: 'callgate-share-link-modal'}),
  ).toBeTruthy();
  expect(
    tree.root.findByProps({testID: 'callgate-share-link-modal-link'}).props
      .value,
  ).toContain('tok_abc');

  await ReactTestRenderer.act(async () => {
    tree.root.findByProps({testID: 'callgate-share-link-modal-done'}).props.onPress();
  });
  expect(nav.popToTop).toHaveBeenCalledTimes(1);
  openURL.mockRestore();
});
