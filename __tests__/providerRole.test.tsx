/**
 * @format
 */

import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import {Text} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {NavigationContainer} from '@react-navigation/native';
import {ThemeProvider} from '../src/theme/ThemeProvider';
import {AuthProvider, useAuth} from '../src/contexts/AuthContext';
import {OnboardingWizard} from '../src/screens/provider/OnboardingWizard';
import {clearToken} from '../src/lib/secureToken';

jest.mock('../src/lib/api', () => {
  const actual = jest.requireActual('../src/lib/api');
  return {
    ...actual,
    advanceProviderOnboardingStep: jest.fn(),
    requestOtp: jest.fn(),
    requestProviderRecoveryEmail: jest.fn(),
    verifyProviderRecoveryEmail: jest.fn(),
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

async function flush() {
  await ReactTestRenderer.act(async () => {
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
  });
}

function RoleProbe() {
  const {currentRole, toggleRole, setRole} = useAuth();
  return (
    <>
      <Text testID="role-probe">{currentRole}</Text>
      <Text
        testID="do-toggle-role"
        onPress={() => {
          toggleRole().catch(() => {});
        }}
      />
      <Text
        testID="do-set-provider"
        onPress={() => {
          setRole('provider').catch(() => {});
        }}
      />
    </>
  );
}

beforeEach(async () => {
  await clearToken();
  await AsyncStorage.clear();
  jest.clearAllMocks();
});

test('AuthContext role defaults to customer and toggles with persistence', async () => {
  let tree: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(() => {
    tree = ReactTestRenderer.create(wrap(<RoleProbe />));
  });
  await flush();

  expect(String(tree!.root.findByProps({testID: 'role-probe'}).props.children)).toBe(
    'customer',
  );

  await ReactTestRenderer.act(async () => {
    await tree!.root.findByProps({testID: 'do-toggle-role'}).props.onPress();
  });
  await flush();

  expect(String(tree!.root.findByProps({testID: 'role-probe'}).props.children)).toBe(
    'provider',
  );
  expect(AsyncStorage.setItem).toHaveBeenCalledWith(
    'rodwork.currentRole',
    'provider',
  );
});

test('AuthContext restores provider role from AsyncStorage', async () => {
  await AsyncStorage.setItem('rodwork.currentRole', 'provider');

  let tree: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(() => {
    tree = ReactTestRenderer.create(wrap(<RoleProbe />));
  });
  await flush();
  await flush();

  expect(String(tree!.root.findByProps({testID: 'role-probe'}).props.children)).toBe(
    'provider',
  );
});

test('OnboardingWizard renders phone verify step for registered state', async () => {
  let tree: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(() => {
    tree = ReactTestRenderer.create(
      wrap(
        <OnboardingWizard
          snapshot={{
            state: 'registered',
            next: [{step: 'phone_verified', label: 'Verify your phone number with OTP'}],
          }}
          onUpdated={() => {}}
        />,
      ),
    );
  });
  await flush();

  expect(tree!.root.findByProps({testID: 'onboarding-wizard'})).toBeTruthy();
  expect(
    tree!.root.findByProps({accessibilityLabel: 'Verify your phone'}),
  ).toBeTruthy();
});

test('OnboardingWizard renders details form for phone_verified state', async () => {
  let tree: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(() => {
    tree = ReactTestRenderer.create(
      wrap(
        <OnboardingWizard
          snapshot={{
            state: 'phone_verified',
            next: [{step: 'details_submitted', label: 'Submit details'}],
          }}
          onUpdated={() => {}}
        />,
      ),
    );
  });
  await flush();

  expect(tree!.root.findByProps({testID: 'onboarding-display-name'})).toBeTruthy();
  expect(
    tree!.root.findByProps({accessibilityLabel: 'Save details'}),
  ).toBeTruthy();
});

test('OnboardingWizard renders Go Live for recovery_email_verified', async () => {
  let tree: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(() => {
    tree = ReactTestRenderer.create(
      wrap(
        <OnboardingWizard
          snapshot={{
            state: 'recovery_email_verified',
            next: [{step: 'discoverable', label: 'Make discoverable'}],
          }}
          onUpdated={() => {}}
        />,
      ),
    );
  });
  await flush();

  expect(tree!.root.findByProps({testID: 'onboarding-go-live'})).toBeTruthy();
});
