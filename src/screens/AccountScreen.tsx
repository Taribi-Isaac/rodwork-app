import React, {useCallback, useEffect, useState} from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {useFocusEffect, useNavigation} from '@react-navigation/native';
import {useAuth} from '../contexts/AuthContext';
import {
  cancelAccountClosure,
  closeAccount,
  getUserRecoveryEmail,
  requestUserRecoveryEmail,
  startProviderOnboarding,
  verifyUserRecoveryEmail,
} from '../lib/api';
import {
  checkNotificationPermission,
  enablePushNotifications,
  openNotificationSettings,
  type LiveNotificationPermission,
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
  const [notificationLive, setNotificationLive] =
    useState<LiveNotificationPermission | null>(null);
  const [recoveryEmail, setRecoveryEmail] = useState<string | null>(null);
  const [recoveryVerifiedAt, setRecoveryVerifiedAt] = useState<string | null>(
    null,
  );
  const [emailModalOpen, setEmailModalOpen] = useState(false);
  const [emailDraft, setEmailDraft] = useState('');
  const [emailCode, setEmailCode] = useState('');
  const [emailSent, setEmailSent] = useState(false);
  const [emailBusy, setEmailBusy] = useState(false);

  const refreshNotificationLive = useCallback(async () => {
    if (!isAuthenticated) {
      setNotificationLive(null);
      return;
    }
    const live = await checkNotificationPermission();
    setNotificationLive(live);
  }, [isAuthenticated]);

  const refreshRecoveryEmail = useCallback(async () => {
    if (!isAuthenticated) {
      setRecoveryEmail(null);
      setRecoveryVerifiedAt(null);
      return;
    }
    const status = await getUserRecoveryEmail();
    if (!status.ok) {
      return;
    }
    setRecoveryEmail(status.data.recovery_email);
    setRecoveryVerifiedAt(status.data.recovery_email_verified_at);
  }, [isAuthenticated]);

  useEffect(() => {
    if (isAuthenticated) {
      refreshNotificationLive().catch(() => {});
      refreshRecoveryEmail().catch(() => {});
    }
  }, [isAuthenticated, refreshNotificationLive, refreshRecoveryEmail]);

  useFocusEffect(
    useCallback(() => {
      if (!isAuthenticated) {
        return;
      }
      refreshNotificationLive().catch(() => {});
    }, [isAuthenticated, refreshNotificationLive]),
  );

  const notificationsOff =
    notificationLive === 'denied' || notificationLive === 'not_determined';

  const onEnableNotifications = async () => {
    const live = await checkNotificationPermission();
    if (live === 'not_determined') {
      const result = await enablePushNotifications();
      if (result.needsSettings) {
        await openNotificationSettings();
      }
      await refreshNotificationLive();
      return;
    }
    if (live === 'denied') {
      await openNotificationSettings();
      return;
    }
    await refreshNotificationLive();
  };

  const openRecoveryModal = (prefill?: string) => {
    setEmailDraft(prefill ?? recoveryEmail ?? '');
    setEmailCode('');
    setEmailSent(false);
    setEmailModalOpen(true);
  };

  const recoveryStatus: 'none' | 'unverified' | 'verified' = !recoveryEmail
    ? 'none'
    : recoveryVerifiedAt
      ? 'verified'
      : 'unverified';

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
              <Text
                style={{color: colors.textPrimary}}
                testID="notifications-off-copy">
                {currentRole === 'provider'
                  ? 'Notifications are off. You may miss customer calls and job requests.'
                  : 'Notifications are off. You may miss call alerts from providers.'}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Enable notifications"
                testID="account-enable-notifications"
                hitSlop={{top: 8, bottom: 8, left: 8, right: 8}}
                onPress={() => {
                  onEnableNotifications().catch(() => {});
                }}
                style={{marginTop: 8, minHeight: tokens.touch.minTouch, justifyContent: 'center'}}>
                <Text style={{color: colors.brandDeepBlue, fontWeight: '800'}}>
                  Enable
                </Text>
              </Pressable>
            </View>
          ) : null}

          <View
            style={[
              styles.recoveryCard,
              {
                backgroundColor: colors.surfaceMuted,
                borderColor: colors.border,
                marginBottom: 16,
              },
            ]}
            testID="account-recovery-section">
            <Text
              style={{
                color: colors.textPrimary,
                fontWeight: '700',
                fontSize: 16,
                marginBottom: 6,
              }}>
              Recovery Email
            </Text>
            {recoveryStatus === 'none' ? (
              <>
                <Text style={{color: colors.textSecondary, marginBottom: 10}}>
                  Add a recovery email to protect your account
                </Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Add recovery email"
                  testID="account-recovery-add"
                  onPress={() => openRecoveryModal()}
                  style={{minHeight: tokens.touch.minTouch, justifyContent: 'center'}}>
                  <Text style={{color: colors.brandDeepBlue, fontWeight: '800'}}>
                    Add
                  </Text>
                </Pressable>
              </>
            ) : null}
            {recoveryStatus === 'unverified' ? (
              <>
                <Text style={{color: colors.textSecondary, marginBottom: 4}}>
                  {recoveryEmail}
                </Text>
                <Text style={{color: colors.textSecondary, marginBottom: 10}}>
                  Verify your email
                </Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Verify recovery email"
                  testID="account-recovery-verify"
                  onPress={() => openRecoveryModal(recoveryEmail ?? undefined)}
                  style={{minHeight: tokens.touch.minTouch, justifyContent: 'center'}}>
                  <Text style={{color: colors.brandDeepBlue, fontWeight: '800'}}>
                    Verify
                  </Text>
                </Pressable>
              </>
            ) : null}
            {recoveryStatus === 'verified' ? (
              <>
                <Text style={{color: colors.textSecondary, marginBottom: 4}}>
                  {recoveryEmail}
                </Text>
                <Text style={{color: colors.textPrimary, marginBottom: 10}}>
                  Email verified
                </Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Change recovery email"
                  testID="account-recovery-change"
                  onPress={() => openRecoveryModal()}
                  style={{minHeight: tokens.touch.minTouch, justifyContent: 'center'}}>
                  <Text style={{color: colors.brandDeepBlue, fontWeight: '800'}}>
                    Change
                  </Text>
                </Pressable>
              </>
            ) : null}
          </View>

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
              Recovery email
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
                    const sent = await requestUserRecoveryEmail(
                      emailDraft.trim(),
                    );
                    if (!sent.ok) {
                      showError(sent.error.message);
                      return;
                    }
                    setRecoveryEmail(emailDraft.trim());
                    setRecoveryVerifiedAt(null);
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
                  accessibilityLabel="Recovery email code"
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
                        const verified = await verifyUserRecoveryEmail(
                          emailDraft.trim(),
                          emailCode,
                        );
                        if (!verified.ok) {
                          showError(verified.error.message);
                          return;
                        }
                        setRecoveryEmail(emailDraft.trim());
                        setRecoveryVerifiedAt(new Date().toISOString());
                        setEmailModalOpen(false);
                        showSuccess('Email verified.');
                        await refreshRecoveryEmail();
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
  recoveryCard: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 14,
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
