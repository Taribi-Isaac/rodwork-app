import React, {useEffect, useRef, useState} from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {CommonActions} from '@react-navigation/native';
import {SafeAreaView} from 'react-native-safe-area-context';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import {useAuth} from '../../contexts/AuthContext';
import {
  advanceProviderOnboardingStep,
  ApiAuthError,
  ApiNetworkError,
  ApiRateLimitError,
  requestOtp,
  startProviderOnboarding,
  verifyOtp,
} from '../../lib/api';
import {maskPhone} from '../../lib/phone';
import type {AuthReturnTo, AuthStackParamList} from '../../navigation/types';
import {useTheme} from '../../theme/ThemeProvider';

type Props = NativeStackScreenProps<AuthStackParamList, 'LoginOtp'>;

function leaveAfterLogin(
  navigation: Props['navigation'],
  returnTo?: AuthReturnTo,
) {
  if (returnTo?.type === 'account') {
    navigation.getParent()?.dispatch(
      CommonActions.reset({
        index: 0,
        routes: [
          {
            name: 'Main',
            state: {
              routes: [
                {name: 'Discover'},
                {name: 'RecentContacts'},
                {name: 'Account'},
              ],
              index: 2,
            },
          },
        ],
      }),
    );
    return;
  }

  if (returnTo?.type === 'provider_onboarding') {
    navigation.getParent()?.dispatch(
      CommonActions.reset({
        index: 0,
        routes: [
          {
            name: 'Main',
            state: {
              routes: [
                {name: 'ProviderHome'},
                {name: 'ProviderProfile'},
                {name: 'ProviderAvailability'},
                {name: 'ProviderReviews'},
                {name: 'Account'},
              ],
              index: 0,
            },
          },
        ],
      }),
    );
    return;
  }

  if (returnTo?.type === 'provider') {
    navigation.getParent()?.dispatch(
      CommonActions.reset({
        index: 0,
        routes: [
          {
            name: 'Main',
            state: {
              routes: [
                {
                  name: 'Discover',
                  state: {
                    routes: [
                      {name: 'DiscoverHome'},
                      {
                        name: 'ProviderDetail',
                        params: {provider: returnTo.provider},
                      },
                    ],
                    index: 1,
                  },
                },
                {name: 'RecentContacts'},
                {name: 'Account'},
              ],
              index: 0,
            },
          },
        ],
      }),
    );
    return;
  }

  navigation.getParent()?.dispatch(
    CommonActions.reset({
      index: 0,
      routes: [
        {
          name: 'Main',
          state: {
            routes: [
              {
                name: 'Discover',
                state: {routes: [{name: 'DiscoverHome'}]},
              },
              {name: 'RecentContacts'},
              {name: 'Account'},
            ],
            index: 0,
          },
        },
      ],
    }),
  );
}

export function LoginOtpScreen({navigation, route}: Props) {
  const {colors, tokens} = useTheme();
  const {login, setRole} = useAuth();
  const phone = route.params.phone;
  const returnTo = route.params.returnTo;
  const inputRef = useRef<TextInput>(null);
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [toastVisible, setToastVisible] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => inputRef.current?.focus(), 250);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    if (resendCooldown <= 0) {
      return;
    }
    const id = setInterval(() => {
      setResendCooldown(s => (s <= 1 ? 0 : s - 1));
    }, 1000);
    return () => clearInterval(id);
  }, [resendCooldown]);

  const onVerify = async () => {
    if (code.trim().length !== 6 || loading) {
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const result = await verifyOtp(phone, code.trim());
      await login(result.user.phone, result.user.id, result.token, {
        pendingClosure: Boolean(result.pending_closure),
        closureExpiresAt: result.closure_expires_at ?? null,
      });
      if (returnTo?.type === 'provider_onboarding') {
        await setRole('provider');
        await startProviderOnboarding();
        await advanceProviderOnboardingStep('phone_verified');
      }
      setToastVisible(true);
      setTimeout(() => {
        setToastVisible(false);
        leaveAfterLogin(navigation, returnTo);
      }, 1500);
    } catch (err) {
      if (err instanceof ApiAuthError) {
        if (err.attemptsRemaining === 0) {
          setError(
            'Too many incorrect attempts. Request a new code.',
          );
          setCode('');
          setTimeout(() => {
            navigation.navigate('LoginPhone', {
              initialPhone: phone.replace(/^\+\d{1,3}/, ''),
              returnTo,
            });
          }, 800);
        } else if (typeof err.attemptsRemaining === 'number') {
          setError(
            `That code is incorrect. ${err.attemptsRemaining} attempts left.`,
          );
          setCode('');
          inputRef.current?.focus();
        } else {
          setError('That code is incorrect. Please try again.');
          setCode('');
          inputRef.current?.focus();
        }
      } else if (err instanceof ApiRateLimitError) {
        setError(
          "You're trying too quickly. Please wait a moment before trying again.",
        );
      } else if (err instanceof ApiNetworkError) {
        setError(err.message);
      } else {
        setError("Couldn't verify. Check your internet and try again.");
      }
    } finally {
      setLoading(false);
    }
  };

  const onResend = async () => {
    if (resendCooldown > 0 || loading) {
      return;
    }
    setError(null);
    setCode('');
    setLoading(true);
    try {
      await requestOtp(phone);
      setResendCooldown(60);
      inputRef.current?.focus();
    } catch (err) {
      if (err instanceof ApiRateLimitError) {
        setError(
          "You're trying too quickly. Please wait a moment before trying again.",
        );
        setResendCooldown(err.retryAfter);
      } else if (err instanceof ApiNetworkError) {
        setError(err.message);
      } else {
        setError("Couldn't send a code. Check your internet and try again.");
      }
    } finally {
      setLoading(false);
    }
  };

  const canVerify = code.trim().length === 6 && !loading;

  return (
    <SafeAreaView
      style={[styles.root, {backgroundColor: colors.surface}]}
      edges={['top', 'left', 'right', 'bottom']}
      testID="screen-LoginOtp">
      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Go back"
          onPress={() => navigation.goBack()}
          style={[styles.back, {minHeight: tokens.touch.minTouch}]}>
          <Text style={{color: colors.brandDeepBlue, fontWeight: '600'}}>
            ← Back
          </Text>
        </Pressable>

        <Text
          style={[
            styles.title,
            {color: colors.textPrimary, fontSize: tokens.typography.sizeXl},
          ]}>
          Enter your code
        </Text>
        <Text style={[styles.subhead, {color: colors.textSecondary}]}>
          We sent a 6-digit code to {maskPhone(phone)}. It expires in 10
          minutes.
        </Text>

        <TextInput
          ref={inputRef}
          value={code}
          onChangeText={text => {
            setCode(text.replace(/\D/g, '').slice(0, 6));
            setError(null);
          }}
          keyboardType="number-pad"
          maxLength={6}
          accessibilityLabel="One-time code"
          placeholder="••••••"
          placeholderTextColor={colors.textPlaceholder}
          style={[
            styles.input,
            {
              borderColor: colors.border,
              color: colors.textPrimary,
              minHeight: tokens.touch.minTouch,
            },
          ]}
          testID="otp-input"
        />

        {error ? (
          <Text
            style={{color: colors.danger, marginTop: 8}}
            testID="login-otp-error">
            {error}
          </Text>
        ) : null}

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Verify"
          disabled={!canVerify}
          onPress={onVerify}
          style={[
            styles.primary,
            {
              backgroundColor: colors.brandDeepBlue,
              minHeight: tokens.touch.minTouch,
              opacity: canVerify ? 1 : 0.5,
            },
          ]}>
          {loading ? (
            <ActivityIndicator color={colors.textOnBrand} />
          ) : (
            <Text
              style={{
                color: colors.textOnBrand,
                fontWeight: '700',
                fontSize: 16,
              }}>
              Verify
            </Text>
          )}
        </Pressable>

        {error && error.includes("Couldn't") ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Retry verify"
            onPress={onVerify}
            style={[styles.linkBtn, {minHeight: tokens.touch.minTouch}]}>
            <Text style={{color: colors.brandDeepBlue, fontWeight: '600'}}>
              Retry
            </Text>
          </Pressable>
        ) : null}

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={
            resendCooldown > 0
              ? `Resend in ${resendCooldown} seconds`
              : "Didn't receive a code? Resend"
          }
          disabled={resendCooldown > 0 || loading}
          onPress={onResend}
          style={[styles.linkBtn, {minHeight: tokens.touch.minTouch}]}
          testID="otp-resend">
          <Text
            style={{
              color:
                resendCooldown > 0 ? colors.textSecondary : colors.brandDeepBlue,
              fontWeight: '600',
            }}>
            {resendCooldown > 0
              ? `Resend in ${resendCooldown}s`
              : "Didn't receive a code? Resend"}
          </Text>
        </Pressable>
      </ScrollView>

      {toastVisible ? (
        <View
          style={[styles.toast, {backgroundColor: colors.brandDeepBlue}]}
          testID="login-success-toast">
          <Text style={{color: colors.textOnBrand, fontWeight: '600'}}>
            Phone verified — you&apos;re logged in
          </Text>
        </View>
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: {flex: 1},
  scroll: {padding: 24, paddingBottom: 40},
  back: {justifyContent: 'center', marginBottom: 8},
  title: {fontWeight: '700', marginBottom: 8},
  subhead: {fontSize: 15, lineHeight: 22, marginBottom: 24},
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    fontSize: 24,
    letterSpacing: 8,
    textAlign: 'center',
  },
  primary: {
    marginTop: 20,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  linkBtn: {
    marginTop: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toast: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 32,
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 16,
    alignItems: 'center',
  },
});
