/**
 * @format
 */

import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import {NavigationContainer} from '@react-navigation/native';
import {ThemeProvider} from '../src/theme/ThemeProvider';
import {PremiumScreen} from '../src/screens/provider/PremiumScreen';
import {
  initializePremiumPayment,
  verifyPremiumPayment,
} from '../src/lib/api';

jest.mock('../src/lib/api', () => {
  const actual = jest.requireActual('../src/lib/api');
  return {
    ...actual,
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
    },
  });
  (verifyPremiumPayment as jest.Mock).mockResolvedValue({
    ok: true,
    status: 200,
    data: {success: true, status: 'success', reference: 'RW_MOBILE_TEST'},
  });
});

test('PremiumScreen renders price and calls initialize on upgrade', async () => {
  let tree: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(async () => {
    tree = ReactTestRenderer.create(wrap(<PremiumScreen />));
  });
  await flush();

  expect(tree!.root.findByProps({testID: 'screen-Premium'})).toBeTruthy();
  expect(tree!.root.findByProps({testID: 'premium-price'}).props.children).toBe(
    'NGN 2,500 / month',
  );

  const button = tree!.root.findByProps({testID: 'premium-upgrade-button'});
  await ReactTestRenderer.act(async () => {
    button.props.onPress();
  });
  await flush();

  expect(initializePremiumPayment).toHaveBeenCalledWith('premium');
  expect(tree!.root.findByProps({testID: 'paystack-webview'})).toBeTruthy();
});
