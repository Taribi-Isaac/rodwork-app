/**
 * @format
 */

import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import {NavigationContainer} from '@react-navigation/native';
import {ThemeProvider} from '../src/theme/ThemeProvider';
import {AuthProvider, useAuth} from '../src/contexts/AuthContext';
import {LocationProvider} from '../src/contexts/LocationContext';
import {EditProviderProfileScreen} from '../src/screens/provider/EditProviderProfileScreen';
import {ProviderDetailScreen} from '../src/screens/ProviderDetailScreen';
import {RecentContactsScreen} from '../src/screens/RecentContactsScreen';
import {clearToken} from '../src/lib/secureToken';
import {
  clearRecentContacts,
  recordRecentContact,
} from '../src/lib/recentContacts';
import * as api from '../src/lib/api';

jest.mock('../src/lib/api', () => {
  const actual = jest.requireActual('../src/lib/api');
  return {
    ...actual,
    getEditableProviderProfile: jest.fn(),
    updateProviderProfile: jest.fn(),
    uploadPortfolioImage: jest.fn(),
    deletePortfolioImage: jest.fn(),
    fetchPublicProvider: jest.fn(),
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
  useTaxonomy: () => ({
    categories: [
      {id: 1, name: 'Electrician', slug: 'electrician'},
      {id: 2, name: 'Plumber', slug: 'plumber'},
      {id: 3, name: 'Mechanic', slug: 'mechanic'},
    ],
    loading: false,
  }),
}));

jest.mock('react-native-image-picker', () => ({
  launchImageLibrary: jest.fn(async () => ({didCancel: true})),
}));

jest.mock('../src/lib/location', () => {
  const actual = jest.requireActual('../src/lib/location');
  return {
    ...actual,
    requestLocationPermission: jest.fn(async () => 'granted'),
    getCurrentLocation: jest.fn(async () => ({lat: 6.52, lng: 3.37})),
  };
});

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

const editNav = {
  navigate: jest.fn(),
  goBack: jest.fn(),
  setOptions: jest.fn(),
  getParent: jest.fn(() => ({navigate: jest.fn()})),
};

beforeEach(async () => {
  await clearToken();
  await clearRecentContacts();
  jest.clearAllMocks();
});

test('EditProviderProfileScreen loads editable fields and readonly phone', async () => {
  (api.getEditableProviderProfile as jest.Mock).mockResolvedValue({
    ok: true,
    data: {
      profile: {
        id: 9,
        display_name: 'Solo Tech',
        business_name: null,
        bio: 'I fix fans',
        profile_type: 'individual',
        is_mobile: true,
        phone: '+2348011111111',
        recovery_email: 'solo@example.com',
        recovery_email_verified_at: null,
        profile_photo_url: null,
        business_photo_url: null,
        portfolio_images: [],
        portfolio_image_urls: [],
        service_category_ids: [1],
      },
    },
  });

  let tree: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(() => {
    tree = ReactTestRenderer.create(
      wrap(
        <EditProviderProfileScreen
          navigation={editNav as never}
          route={{key: 'e', name: 'EditProviderProfile', params: undefined} as never}
        />,
      ),
    );
  });
  await flush();

  expect(
    tree!.root.findByProps({testID: 'screen-EditProviderProfile'}),
  ).toBeTruthy();
  expect(tree!.root.findByProps({testID: 'edit-services'})).toBeTruthy();
  expect(tree!.root.findByProps({testID: 'edit-display-name'}).props.value).toBe(
    'Solo Tech',
  );
  expect(tree!.root.findByProps({testID: 'edit-phone-readonly'}).props.editable).toBe(
    false,
  );
  expect(tree!.root.findByProps({testID: 'edit-bio'}).props.value).toBe(
    'I fix fans',
  );
  expect(() =>
    tree!.root.findByProps({testID: 'edit-business-name'}),
  ).toThrow();
  expect(tree!.root.findByProps({testID: 'edit-portfolio-slots'})).toBeTruthy();
});

test('EditProviderProfileScreen shows business name for business profiles', async () => {
  (api.getEditableProviderProfile as jest.Mock).mockResolvedValue({
    ok: true,
    data: {
      profile: {
        id: 10,
        display_name: 'Shop Front',
        business_name: 'Acme Ltd',
        bio: null,
        profile_type: 'business',
        is_mobile: false,
        phone: '+2348022222222',
        recovery_email: 'biz@example.com',
        recovery_email_verified_at: null,
        profile_photo_url: null,
        business_photo_url: null,
        portfolio_images: [],
        portfolio_image_urls: [],
        service_category_ids: [2],
      },
    },
  });

  let tree: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(() => {
    tree = ReactTestRenderer.create(
      wrap(
        <EditProviderProfileScreen
          navigation={editNav as never}
          route={{key: 'e', name: 'EditProviderProfile', params: undefined} as never}
        />,
      ),
    );
  });
  await flush();

  expect(tree!.root.findByProps({testID: 'edit-business-name'}).props.value).toBe(
    'Acme Ltd',
  );
});

test('ProviderDetail shows portfolio gallery when urls present', async () => {
  (api.fetchPublicProvider as jest.Mock).mockResolvedValue({
    ok: true,
    data: {
      provider: {
        id: 1,
        display_name: 'Portfolio Pro',
        profile_type: 'individual',
        is_mobile: true,
        is_discoverable: true,
        profile_photo_url: null,
        business_photo_url: null,
        portfolio_image_urls: [
          'https://cdn.example/a.jpg',
          'https://cdn.example/b.jpg',
        ],
        availability_label: 'Available',
        coverage_summary: {
          label: 'Mobile',
          named_areas: [],
          is_mobile: true,
          covers_all_services: false,
        },
        services: [],
        average_rating: null,
        total_reviews: 0,
        recent_reviews: [],
      },
    },
  });

  const nav = {
    navigate: jest.fn(),
    goBack: jest.fn(),
    setOptions: jest.fn(),
    getParent: jest.fn(() => ({
      getParent: jest.fn(() => ({navigate: jest.fn()})),
    })),
  };

  let tree: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(() => {
    tree = ReactTestRenderer.create(
      wrap(
        <ProviderDetailScreen
          navigation={nav as never}
          route={
            {
              key: 'd',
              name: 'ProviderDetail',
              params: {
                provider: {
                  provider_id: 1,
                  display_name: 'Portfolio Pro',
                  approximate_distance_km: 2,
                  availability_label: 'Available',
                  is_premium: false,
                  is_live_nearby: false,
                  profile_photo_url: null,
                },
              },
            } as never
          }
        />,
      ),
    );
  });
  await flush();

  expect(
    tree!.root.findByProps({testID: 'provider-portfolio-section'}),
  ).toBeTruthy();
  expect(tree!.root.findByProps({testID: 'portfolio-thumb-0'})).toBeTruthy();

  await ReactTestRenderer.act(async () => {
    tree!.root.findByProps({testID: 'portfolio-thumb-0'}).props.onPress();
  });
  expect(tree!.root.findByProps({testID: 'portfolio-viewer-image'})).toBeTruthy();
});

test('Recent Contacts Share Location opens duration modal', async () => {
  await recordRecentContact({
    providerId: 42,
    name: 'Shareable Sparks',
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
  await flush();
  await flush();

  expect(tree!.root.findByProps({testID: 'recent-42'})).toBeTruthy();
  const shareBtn = tree!.root.findByProps({testID: 'share-location-42'});
  expect(shareBtn).toBeTruthy();

  await ReactTestRenderer.act(async () => {
    shareBtn.props.onPress();
  });
  expect(
    tree!.root.findByProps({testID: 'recent-share-duration-modal'}),
  ).toBeTruthy();
  expect(
    tree!.root.findByProps({testID: 'recent-share-duration-30'}),
  ).toBeTruthy();
});

test('Recent Contacts Leave Review opens for contact with reference', async () => {
  await clearRecentContacts();
  await recordRecentContact({
    providerId: 55,
    name: 'Reviewable Ada',
    contactReferenceId: 901,
    reviewed: false,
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
  await flush();
  await flush();

  const leaveBtn = tree!.root.findByProps({testID: 'leave-review-55'});
  expect(leaveBtn).toBeTruthy();
  await ReactTestRenderer.act(async () => {
    leaveBtn.props.onPress();
  });
  expect(tree!.root.findByProps({testID: 'review-modal'})).toBeTruthy();
});

test('Recent Contacts share success shows persistent link modal', async () => {
  await clearRecentContacts();
  await recordRecentContact({
    providerId: 77,
    name: 'Link Modal Pro',
  });
  (api.createLocationShare as jest.Mock).mockResolvedValue({
    ok: true,
    data: {
      share_token: 'recent_tok',
      expires_at: new Date(Date.now() + 3600000).toISOString(),
    },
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
  for (let i = 0; i < 8; i++) {
    await flush();
  }

  const shareBtn = tree!.root.findByProps({testID: 'share-location-77'});
  await ReactTestRenderer.act(async () => {
    shareBtn.props.onPress();
  });
  await ReactTestRenderer.act(async () => {
    await tree!.root.findByProps({testID: 'recent-confirm-share'}).props.onPress();
  });
  for (let i = 0; i < 6; i++) {
    await flush();
  }

  expect(
    tree!.root.findByProps({testID: 'recent-share-link-modal'}),
  ).toBeTruthy();
  expect(
    tree!.root.findByProps({testID: 'recent-share-link-modal-link'}).props.value,
  ).toContain('recent_tok');
});
