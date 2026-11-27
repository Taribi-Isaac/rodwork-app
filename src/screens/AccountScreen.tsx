import React, {useState} from 'react';
import {Modal, Pressable, StyleSheet, Text, View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {useAuth} from '../contexts/AuthContext';
import {closeAccount, startProviderOnboarding} from '../lib/api';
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
  const [closeOpen, setCloseOpen] = useState(false);
  const [closeBusy, setCloseBusy] = useState(false);
  const [closeError, setCloseError] = useState<string | null>(null);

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

  const onConfirmCloseAccount = async () => {
    setCloseError(null);
    setCloseBusy(true);
    try {
      const result = await closeAccount();
      if (!result.ok) {
        setCloseError(result.error.message);
        return;
      }
      setCloseOpen(false);
      await logout();
    } catch {
      setCloseError('Could not close your account. Try again.');
    } finally {
      setCloseBusy(false);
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

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close Account"
            testID="account-close"
            onPress={() => {
              setCloseError(null);
              setCloseOpen(true);
            }}
            style={[
              styles.closeBtn,
              {
                borderColor: colors.danger,
                minHeight: tokens.touch.minTouch,
                marginTop: 12,
              },
            ]}>
            <Text style={{color: colors.danger, fontWeight: '700', fontSize: 16}}>
              Close Account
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

      <Modal
        visible={closeOpen}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!closeBusy) {
            setCloseOpen(false);
          }
        }}>
        <View style={styles.modalBackdrop}>
          <View
            style={[
              styles.modalCard,
              {backgroundColor: colors.surface, borderColor: colors.border},
            ]}
            testID="account-close-modal">
            <Text
              style={{
                color: colors.textPrimary,
                fontWeight: '700',
                fontSize: 18,
                marginBottom: 8,
              }}>
              Close your account?
            </Text>
            <Text style={{color: colors.textSecondary, marginBottom: 16}}>
              This permanently closes your Rodwork account. You will be signed
              out on this device.
            </Text>
            {closeError ? (
              <Text style={{color: colors.danger, marginBottom: 12}}>
                {closeError}
              </Text>
            ) : null}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Confirm close account"
              testID="account-close-confirm"
              disabled={closeBusy}
              onPress={() => {
                onConfirmCloseAccount().catch(() => {});
              }}
              style={[
                styles.actionBtn,
                {
                  backgroundColor: colors.danger,
                  minHeight: tokens.touch.minTouch,
                  opacity: closeBusy ? 0.6 : 1,
                  marginBottom: 10,
                },
              ]}>
              <Text
                style={{
                  color: colors.textOnBrand,
                  fontWeight: '700',
                  fontSize: 16,
                }}>
                {closeBusy ? 'Closing…' : 'Yes, close account'}
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Cancel close account"
              disabled={closeBusy}
              onPress={() => setCloseOpen(false)}
              style={[
                styles.closeBtn,
                {
                  borderColor: colors.border,
                  minHeight: tokens.touch.minTouch,
                },
              ]}>
              <Text style={{color: colors.textPrimary, fontWeight: '600'}}>
                Cancel
              </Text>
            </Pressable>
          </View>
        </View>
      </Modal>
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
  closeBtn: {
    borderWidth: 2,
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
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    padding: 24,
  },
  modalCard: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 20,
  },
});
