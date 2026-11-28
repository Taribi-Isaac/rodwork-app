import React, {useCallback, useEffect, useState} from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {useAuth} from '../contexts/AuthContext';
import {
  advanceProviderOnboardingStep,
  cancelAccountClosure,
  closeAccount,
  getProviderOnboardingState,
  requestProviderRecoveryEmail,
  startProviderOnboarding,
  verifyProviderRecoveryEmail,
} from '../lib/api';
import {
  enablePushNotifications,
  getNotificationPermissionPref,
} from '../lib/fcm';
import {maskPhone} from '../lib/phone';
import {showError, showSuccess} from '../lib/toast';
import {useTheme} from '../theme/ThemeProvider';

const CLOSE_REASONS = [
  'No longer needed',
  'Privacy concerns',
  'Bad experience',
  'Other',
] as const;

export function AccountScreen() {
  const {colors, tokens, mode, toggleTheme} = useTheme();
  const {
    isAuthenticated,
    isLoading,
    phone,
    logout,
    currentRole,
    setRole,
    pendingClosure,
    closureExpiresAt,
    clearPendingClosure,
  } = useAuth();
  const navigation = useNavigation();
  const [roleBusy, setRoleBusy] = useState(false);
  const [roleError, setRoleError] = useState<string | null>(null);
  const [closeOpen, setCloseOpen] = useState(false);
  const [closeBusy, setCloseBusy] = useState(false);
  const [closeError, setCloseError] = useState<string | null>(null);
  const [selectedReason, setSelectedReason] = useState<string | null>(null);
  const [otherReason, setOtherReason] = useState('');
  const [toast, setToast] = useState<string | null>(null);
  const [cancelBusy, setCancelBusy] = useState(false);
  const [notificationsOff, setNotificationsOff] = useState(false);
  const [needsEmailVerify, setNeedsEmailVerify] = useState(false);
  const [emailModalOpen, setEmailModalOpen] = useState(false);
  const [emailDraft, setEmailDraft] = useState('');
  const [emailCode, setEmailCode] = useState('');
  const [emailSent, setEmailSent] = useState(false);
  const [emailBusy, setEmailBusy] = useState(false);

  const refreshNotificationPref = useCallback(async () => {
    const pref = await getNotificationPermissionPref();
    setNotificationsOff(pref === 'denied');
  }, []);

  const refreshEmailPrompt = useCallback(async () => {
    if (!isAuthenticated || currentRole !== 'provider') {
      setNeedsEmailVerify(false);
      return;
    }
    const state = await getProviderOnboardingState();
    if (!state.ok) {
      setNeedsEmailVerify(false);
      return;
    }
    setNeedsEmailVerify(Boolean(state.data.profile?.recovery_email_required_by));
  }, [currentRole, isAuthenticated]);

  useEffect(() => {
    if (isAuthenticated) {
      refreshNotificationPref().catch(() => {});
      refreshEmailPrompt().catch(() => {});
    }
  }, [isAuthenticated, refreshNotificationPref, refreshEmailPrompt]);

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
          showError(started.error.message);
          setRoleError(started.error.message);
          return;
        }
        await setRole('provider');
        showSuccess('You are now in Provider mode.');
      } finally {
        setRoleBusy(false);
      }
      return;
    }
    setRoleBusy(true);
    try {
      await setRole('customer');
      showSuccess('You are now in Customer mode.');
    } finally {
      setRoleBusy(false);
    }
  };

  const resolvedReason = (): string | null => {
    if (!selectedReason) {
      return null;
    }
    if (selectedReason === 'Other') {
      const trimmed = otherReason.trim();
      return trimmed.length >= 2 ? trimmed : null;
    }
    return selectedReason;
  };

  const onConfirmCloseAccount = async () => {
    const reason = resolvedReason();
    if (!reason) {
      setCloseError('Please choose a reason.');
      return;
    }
    setCloseError(null);
    setCloseBusy(true);
    try {
      const result = await closeAccount(reason);
      if (!result.ok) {
        setCloseError(result.error.message);
        return;
      }
      setCloseOpen(false);
      setToast('Your account will be closed in 30 days.');
      await logout();
    } catch {
      setCloseError('Could not close your account. Try again.');
    } finally {
      setCloseBusy(false);
    }
  };

  const onCancelClosure = async () => {
    setCancelBusy(true);
    try {
      const result = await cancelAccountClosure();
      if (!result.ok) {
        setRoleError(result.error.message);
        return;
      }
      clearPendingClosure();
      setToast('Account closure cancelled.');
    } finally {
      setCancelBusy(false);
    }
  };

  const roleButtonLabel =
    currentRole === 'customer'
      ? isAuthenticated
        ? 'Switch to Provider Mode'
        : 'Become a Provider'
      : 'Switch to Customer Mode';

  const closureDateLabel = closureExpiresAt
    ? new Date(closureExpiresAt).toLocaleDateString()
    : 'soon';

  return (
    <View
      style={[styles.root, {backgroundColor: colors.surface}]}
      testID="screen-Account">
      {toast ? (
        <Text
          style={{color: colors.success, marginBottom: 12}}
          testID="account-toast">
          {toast}
        </Text>
      ) : null}

      {isLoading ? (
        <Text style={{color: colors.textSecondary, marginBottom: 24}}>
          Checking your session…
        </Text>
      ) : isAuthenticated ? (
        <View style={{marginBottom: 24}} testID="account-logged-in">
          {pendingClosure ? (
            <View
              style={[
                styles.banner,
                {
                  backgroundColor: colors.surfaceMuted,
                  borderColor: colors.warning,
                },
              ]}
              testID="pending-closure-banner">
              <Text style={{color: colors.textPrimary, fontWeight: '700'}}>
                Your account is scheduled for closure on {closureDateLabel}.
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Cancel Closure"
                testID="cancel-closure-button"
                disabled={cancelBusy}
                onPress={() => {
                  onCancelClosure().catch(() => {});
                }}
                style={{marginTop: 8}}>
                <Text style={{color: colors.brandDeepBlue, fontWeight: '800'}}>
                  {cancelBusy ? 'Cancelling…' : 'Cancel Closure'}
                </Text>
              </Pressable>
            </View>
          ) : null}

          <Text style={{color: colors.textPrimary, marginBottom: 8}}>
            Signed in{phone ? ` as ${maskPhone(phone)}` : ''}
          </Text>
          <Text style={{color: colors.textSecondary, marginBottom: 12}}>
            Mode: {currentRole === 'provider' ? 'Provider' : 'Customer'}
          </Text>

          {notificationsOff ? (
            <View
              style={[
                styles.banner,
                {
                  backgroundColor: colors.surfaceMuted,
                  borderColor: colors.border,
                  marginBottom: 12,
                },
              ]}
              testID="notifications-off-note">
              <Text style={{color: colors.textPrimary}}>
                Notifications are off. You may miss customer calls.
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Enable"
                testID="account-enable-notifications"
                onPress={() => {
                  enablePushNotifications()
                    .then(() => refreshNotificationPref())
                    .catch(() => {});
                }}
                style={{marginTop: 8}}>
                <Text style={{color: colors.brandDeepBlue, fontWeight: '800'}}>
                  Enable
                </Text>
              </Pressable>
            </View>
          ) : null}

          {needsEmailVerify ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Verify email"
              testID="account-verify-email-link"
              onPress={() => {
                setEmailDraft('');
                setEmailCode('');
                setEmailSent(false);
                setEmailModalOpen(true);
              }}
              style={{marginBottom: 12}}>
              <Text style={{color: colors.brandDeepBlue, fontWeight: '700'}}>
                Verify email
              </Text>
            </Pressable>
          ) : null}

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

          {!pendingClosure ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close Account"
              testID="account-close"
              onPress={() => {
                setCloseError(null);
                setSelectedReason(null);
                setOtherReason('');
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
              <Text
                style={{color: colors.danger, fontWeight: '700', fontSize: 16}}>
                Close Account
              </Text>
            </Pressable>
          ) : null}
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
            minHeight: tokens.touch.minTouch,
            opacity: roleBusy ? 0.6 : 1,
            marginBottom: 16,
          },
        ]}>
        <Text style={{color: colors.brandDeepBlue, fontWeight: '700'}}>
          {roleButtonLabel}
        </Text>
      </Pressable>
      {roleError ? (
        <Text style={{color: colors.danger, marginBottom: 12}}>{roleError}</Text>
      ) : null}

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={
          mode === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'
        }
        onPress={toggleTheme}
        style={[
          styles.themeBtn,
          {
            borderColor: colors.border,
            minHeight: tokens.touch.minTouch,
          },
        ]}>
        <Text style={{color: colors.textPrimary, fontWeight: '600'}}>
          {mode === 'dark' ? 'Light theme' : 'Dark theme'}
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
            <Text style={{color: colors.textSecondary, marginBottom: 12}}>
              Your account will be permanently closed in 30 days. You can log
              back in anytime to cancel.
            </Text>

            {CLOSE_REASONS.map(reason => (
              <Pressable
                key={reason}
                accessibilityRole="button"
                accessibilityLabel={reason}
                testID={`close-reason-${reason}`}
                onPress={() => setSelectedReason(reason)}
                style={[
                  styles.reasonRow,
                  {
                    borderColor:
                      selectedReason === reason
                        ? colors.brandDeepBlue
                        : colors.border,
                    backgroundColor:
                      selectedReason === reason
                        ? colors.brandDeepBlueLight
                        : colors.surface,
                  },
                ]}>
                <Text style={{color: colors.textPrimary, fontWeight: '600'}}>
                  {reason}
                </Text>
              </Pressable>
            ))}

            {selectedReason === 'Other' ? (
              <TextInput
                testID="close-reason-other"
                value={otherReason}
                onChangeText={setOtherReason}
                placeholder="Tell us more"
                placeholderTextColor={colors.textSecondary}
                style={[
                  styles.otherInput,
                  {
                    borderColor: colors.border,
                    color: colors.textPrimary,
                    marginTop: 8,
                  },
                ]}
              />
            ) : null}

            {closeError ? (
              <Text style={{color: colors.danger, marginVertical: 12}}>
                {closeError}
              </Text>
            ) : (
              <View style={{height: 12}} />
            )}

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Confirm Closure"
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
                {closeBusy ? 'Closing…' : 'Confirm Closure'}
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Cancel"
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

      <Modal
        visible={emailModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setEmailModalOpen(false)}>
        <View style={styles.modalBackdrop}>
          <View
            style={[
              styles.modalCard,
              {backgroundColor: colors.surface, borderColor: colors.border},
            ]}
            testID="account-verify-email-modal">
            <Text
              style={{
                color: colors.textPrimary,
                fontWeight: '700',
                fontSize: 18,
                marginBottom: 8,
              }}>
              Verify email
            </Text>
            <Text style={{color: colors.textSecondary, marginBottom: 12}}>
              Secure your account with a recovery email.
            </Text>
            <TextInput
              testID="account-recovery-email"
              autoCapitalize="none"
              keyboardType="email-address"
              value={emailDraft}
              onChangeText={setEmailDraft}
              placeholder="you@example.com"
              placeholderTextColor={colors.textSecondary}
              style={[
                styles.otherInput,
                {
                  borderColor: colors.border,
                  color: colors.textPrimary,
                  marginBottom: 10,
                },
              ]}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Send verification code"
              disabled={emailBusy}
              onPress={() => {
                (async () => {
                  setEmailBusy(true);
                  try {
                    const sent = await requestProviderRecoveryEmail(
                      emailDraft.trim(),
                    );
                    if (!sent.ok) {
                      showError(sent.error.message);
                      return;
                    }
                    setEmailSent(true);
                    showSuccess('Verification code sent.');
                  } finally {
                    setEmailBusy(false);
                  }
                })().catch(() => {});
              }}
              style={[
                styles.actionBtn,
                {
                  backgroundColor: colors.brandDeepBlue,
                  minHeight: tokens.touch.minTouch,
                  opacity: emailBusy ? 0.7 : 1,
                  marginBottom: 10,
                },
              ]}>
              <Text style={{color: colors.textOnBrand, fontWeight: '700'}}>
                {emailSent ? 'Resend code' : 'Send code'}
              </Text>
            </Pressable>
            {emailSent ? (
              <>
                <TextInput
                  testID="account-recovery-email-code"
                  value={emailCode}
                  onChangeText={text =>
                    setEmailCode(text.replace(/\D/g, '').slice(0, 6))
                  }
                  keyboardType="number-pad"
                  maxLength={6}
                  placeholder="••••••"
                  placeholderTextColor={colors.textSecondary}
                  style={[
                    styles.otherInput,
                    {
                      borderColor: colors.border,
                      color: colors.textPrimary,
                      marginBottom: 10,
                    },
                  ]}
                />
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Confirm email code"
                  disabled={emailBusy || emailCode.length !== 6}
                  onPress={() => {
                    (async () => {
                      setEmailBusy(true);
                      try {
                        const verified =
                          await verifyProviderRecoveryEmail(emailCode);
                        if (!verified.ok) {
                          showError(verified.error.message);
                          return;
                        }
                        const stepped = await advanceProviderOnboardingStep(
                          'recovery_email_verified',
                        );
                        if (!stepped.ok) {
                          showError(stepped.error.message);
                          return;
                        }
                        setNeedsEmailVerify(false);
                        setEmailModalOpen(false);
                        showSuccess('Email verified.');
                      } finally {
                        setEmailBusy(false);
                      }
                    })().catch(() => {});
                  }}
                  style={[
                    styles.actionBtn,
                    {
                      backgroundColor: colors.brandDeepBlue,
                      minHeight: tokens.touch.minTouch,
                      opacity:
                        emailBusy || emailCode.length !== 6 ? 0.6 : 1,
                      marginBottom: 10,
                    },
                  ]}>
                  <Text style={{color: colors.textOnBrand, fontWeight: '700'}}>
                    Confirm
                  </Text>
                </Pressable>
              </>
            ) : null}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Cancel"
              onPress={() => setEmailModalOpen(false)}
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
  banner: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    marginBottom: 16,
  },
  reasonRow: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 12,
    marginBottom: 8,
  },
  otherInput: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    minHeight: 44,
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
