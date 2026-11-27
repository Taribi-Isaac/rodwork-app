/**
 * @format
 */

import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import {NavigationContainer} from '@react-navigation/native';
import {ThemeProvider} from '../src/theme/ThemeProvider';
import {PremiumScreen} from '../src/screens/provider/PremiumScreen';
import {
  fetchPlans,
  initializePremiumPayment,
  verifyPremiumPayment,
} from '../src/lib/api';

jest.mock('../src/lib/api', () => {
  const actual = jest.requireActual('../src/lib/api');
  return {
    ...actual,
    fetchPlans: jest.fn(),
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
          id: 1,
          name: 'Premium Monthly',
          type: 'premium',
          price: 250000,
          price_ngn: 2500,
          duration_days: 30,
          is_active: true,
        },
      ],
      by_type: {
        premium: [
          {
            id: 1,
            name: 'Premium Monthly',
            type: 'premium',
            price: 250000,
            price_ngn: 2500,
            duration_days: 30,
            is_active: true,
          },
        ],
        promotion: [],
      },
    },
  });
  (initializePremiumPayment as jest.Mock).mockResolvedValue({
    ok: true,
    status: 200,
    data: {
      authorization_url: 'https://checkout.paystack.com/access_abc',
      access_code: 'access_abc',
      reference: 'RW_MOBILE_TEST',
      public_key: 'pk_test_x',
      amount: 2500,
      currency: 'NGN',
      plan_id: 1,
    },
  });
  (verifyPremiumPayment as jest.Mock).mockResolvedValue({
    ok: true,
    status: 200,
    data: {success: true, status: 'success', reference: 'RW_MOBILE_TEST'},
  });
});

test('PremiumScreen renders dynamic price and calls initialize with plan_id', async () => {
  let tree: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(async () => {
    tree = ReactTestRenderer.create(wrap(<PremiumScreen />));
  });
  await flush();

  expect(tree!.root.findByProps({testID: 'screen-Premium'})).toBeTruthy();
  const price = tree!.root.findByProps({testID: 'premium-price'});
  expect(String(price.props.children.join?.(' ') ?? price.props.children)).toContain(
    'NGN',
  );
  expect(String(price.props.children.join?.(' ') ?? price.props.children)).toContain(
    '2,500',
  );

  await ReactTestRenderer.act(async () => {
    tree!.root.findByProps({testID: 'premium-upgrade-button'}).props.onPress();
    await Promise.resolve();
    await Promise.resolve();
  });
  await flush();

  expect(initializePremiumPayment).toHaveBeenCalledWith(1);
});
