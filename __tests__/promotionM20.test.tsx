/**
 * @format
 */

import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import {NavigationContainer} from '@react-navigation/native';
import {ThemeProvider} from '../src/theme/ThemeProvider';
import {SponsoredBadge} from '../src/components/SponsoredBadge';
import {PromotionScreen} from '../src/screens/provider/PromotionScreen';
import {
  fetchPlans,
  fetchProviderPromotions,
  initializePremiumPayment,
  verifyPremiumPayment,
} from '../src/lib/api';

jest.mock('../src/lib/api', () => {
  const actual = jest.requireActual('../src/lib/api');
  return {
    ...actual,
    fetchPlans: jest.fn(),
    fetchProviderPromotions: jest.fn(),
    initializePremiumPayment: jest.fn(),
    verifyPremiumPayment: jest.fn(),
  };
});

jest.mock('react-native-webview', () => {
  const RN = require('react-native');
  const MockReact = require('react');
  return {
    WebView: (props: Record<string, unknown>) =>
      MockReact.createElement(RN.View, {
        ...props,
        testID: props.testID ?? 'paystack-webview',
      }),
  };
});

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
  (fetchPlans as jest.Mock).mockResolvedValue({
    ok: true,
    status: 200,
    data: {
      data: [
        {
          id: 2,
          name: '7-Day Boost',
          type: 'promotion',
          price: 100000,
          price_ngn: 1000,
          duration_days: 7,
          is_active: true,
        },
      ],
      by_type: {
        premium: [],
        promotion: [
          {
            id: 2,
            name: '7-Day Boost',
            type: 'promotion',
            price: 100000,
            price_ngn: 1000,
            duration_days: 7,
            is_active: true,
          },
        ],
      },
    },
  });
  (fetchProviderPromotions as jest.Mock).mockResolvedValue({
    ok: true,
    status: 200,
    data: {
      data: [],
      active: [
        {
          id: 9,
          status: 'active',
          starts_at: '2026-11-26T10:00:00+00:00',
          ends_at: '2026-12-03T10:00:00+00:00',
          is_active: true,
          service_category: null,
        },
      ],
    },
  });
  (initializePremiumPayment as jest.Mock).mockResolvedValue({
    ok: true,
    status: 200,
    data: {
      authorization_url: 'https://checkout.paystack.com/access_promo',
      access_code: 'access_promo',
      reference: 'RW_PROMO_MOBILE',
      public_key: 'pk_test_x',
      amount: 1000,
      currency: 'NGN',
      purpose: 'promotion',
      plan_id: 2,
    },
  });
  (verifyPremiumPayment as jest.Mock).mockResolvedValue({
    ok: true,
    status: 200,
    data: {
      success: true,
      status: 'success',
      reference: 'RW_PROMO_MOBILE',
      purpose: 'promotion',
      is_premium: false,
    },
  });
});

test('SponsoredBadge renders orange Sponsored label', async () => {
  let tree: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(async () => {
    tree = ReactTestRenderer.create(<SponsoredBadge />);
  });
  const badge = tree!.root.findByProps({testID: 'sponsored-badge'});
  expect(badge).toBeTruthy();
  const texts = badge.findAllByType(require('react-native').Text);
  expect(texts.some(node => String(node.props.children).includes('Sponsored'))).toBe(
    true,
  );
});

test('PromotionScreen shows boost CTA and initializes with plan_id', async () => {
  let tree: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(async () => {
    tree = ReactTestRenderer.create(wrap(<PromotionScreen />));
  });
  await flush();

  expect(tree!.root.findByProps({testID: 'screen-Promotion'})).toBeTruthy();
  expect(tree!.root.findByProps({testID: 'boost-pay-button'})).toBeTruthy();
  expect(tree!.root.findByProps({testID: 'promo-expires-9'})).toBeTruthy();

  await ReactTestRenderer.act(async () => {
    tree!.root.findByProps({testID: 'boost-pay-button'}).props.onPress();
    await Promise.resolve();
    await Promise.resolve();
  });
  await flush();

  expect(initializePremiumPayment).toHaveBeenCalledWith(2);
  expect(tree!.root.findByProps({testID: 'paystack-webview'})).toBeTruthy();
});
