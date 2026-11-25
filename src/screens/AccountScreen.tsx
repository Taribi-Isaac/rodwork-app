import React, {useState} from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {useAuth} from '../contexts/AuthContext';
import {startProviderOnboarding} from '../lib/api';
import {maskPhone} from '../lib/phone';
import {useTheme} from '../theme/ThemeProvider';

export function AccountScreen() {
  const {colors, tokens, mode, toggleTheme} = useTheme();
  const {
    isAuthenticated,
    isLoading,
    phone,
    logout,
    currentRole,
    setRole,
  } = useAuth();
  const navigation = useNavigation();
  const [roleBusy, setRoleBusy] = useState(false);
  const [roleError, setRoleError] = useState<string | null>(null);

  const onLogin = () => {
    navigation.getParent()?.navigate('Auth' as never, {
      screen: 'LoginPhone',
      params: {returnTo: {type: 'account'}},
    } as never);
  };

  const onSwitchRole = async () => {
    setRoleError(null);
    if (currentRole === 'customer') {
      if (!isAuthenticated) {
        onLogin();
        return;
      }
      setRoleBusy(true);
      try {
        const started = await startProviderOnboarding();
        if (!started.ok) {
          setRoleError(started.error.message);
          return;
        }
        await setRole('provider');
      } finally {
        setRoleBusy(false);
      }
      return;
    }
    setRoleBusy(true);
    try {
      await setRole('customer');
    } finally {
      setRoleBusy(false);
    }
  };

  const roleButtonLabel =
    currentRole === 'customer'
      ? isAuthenticated
        ? 'Switch to Provider Mode'
        : 'Become a Provider'
      : 'Switch to Customer Mode';

  return (
    <View
      style={[styles.root, {backgroundColor: colors.surface}]}
      testID="screen-Account">
      <Text
        style={[
          styles.title,
          {color: colors.textPrimary, fontSize: tokens.typography.sizeXl},
        ]}>
        Account
      </Text>

      {isLoading ? (
        <Text style={{color: colors.textSecondary, marginBottom: 24}}>
          Checking your session…
        </Text>
      ) : isAuthenticated ? (
        <View style={{marginBottom: 24}} testID="account-logged-in">
          <Text style={{color: colors.textPrimary, marginBottom: 8}}>
            Signed in{phone ? ` as ${maskPhone(phone)}` : ''}
          </Text>
          <Text style={{color: colors.textSecondary, marginBottom: 12}}>
            Mode:{' '}
            {currentRole === 'provider' ? 'Provider' : 'Customer'}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Log out"
            onPress={() => {
              logout().catch(() => {});
            }}
            style={[
              styles.actionBtn,
              {
                backgroundColor: colors.brandDeepBlue,
                minHeight: tokens.touch.minTouch,
              },
            ]}>
            <Text
              style={{
                color: colors.textOnBrand,
                fontWeight: '700',
                fontSize: 16,
              }}>
              Log out
            </Text>
          </Pressable>
        </View>
      ) : (
        <View style={{marginBottom: 24}} testID="account-logged-out">
          <Text style={{color: colors.textSecondary, marginBottom: 12}}>
            Log in to call providers. We&apos;ll send a one-time code to your
            phone.
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Log in to call providers"
            onPress={onLogin}
            style={[
              styles.actionBtn,
              {
                backgroundColor: colors.brandDeepBlue,
                minHeight: tokens.touch.minTouch,
              },
            ]}>
            <Text
              style={{
                color: colors.textOnBrand,
                fontWeight: '700',
                fontSize: 16,
              }}>
              Log in to call providers
            </Text>
          </Pressable>
        </View>
      )}

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={roleButtonLabel}
        disabled={roleBusy}
        onPress={() => {
          onSwitchRole().catch(() => {});
        }}
        style={[
          styles.roleBtn,
          {
            borderColor: colors.brandDeepBlue,
            backgroundColor: colors.surfaceMuted,
            minHeight: tokens.touch.minTouch,
            opacity: roleBusy ? 0.6 : 1,
            marginBottom: 16,
          },
        ]}
        testID="account-role-switch">
        <Text style={{color: colors.brandDeepBlue, fontWeight: '700'}}>
          {roleButtonLabel}
        </Text>
      </Pressable>
      {roleError ? (
        <Text style={{color: colors.danger, marginBottom: 16}}>{roleError}</Text>
      ) : null}

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Switch to ${mode === 'light' ? 'dark' : 'light'} theme`}
        onPress={toggleTheme}
        style={[
          styles.themeBtn,
          {
            borderColor: colors.border,
            backgroundColor: colors.surfaceMuted,
            minHeight: tokens.touch.minTouch,
          },
        ]}>
        <Text style={{color: colors.textPrimary, fontWeight: '600'}}>
          Theme: {mode === 'light' ? 'Light' : 'Dark'} (tap to switch)
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {flex: 1, padding: 24},
  title: {fontWeight: '700', marginBottom: 8},
  actionBtn: {
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  roleBtn: {
    borderWidth: 2,
    borderRadius: 12,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  themeBtn: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 16,
    justifyContent: 'center',
  },
});
