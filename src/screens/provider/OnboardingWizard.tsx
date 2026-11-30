import React, {useMemo, useState} from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {ONBOARDING_LABELS} from '../../config/labels';
import {ServiceMultiSelect} from '../../components/ServiceMultiSelect';
import {
  advanceProviderOnboardingStep,
  requestOtp,
  requestProviderRecoveryEmail,
  type ProviderOnboardingSnapshot,
  verifyProviderRecoveryEmail,
} from '../../lib/api';
import {useAuth} from '../../contexts/AuthContext';
import {useTheme} from '../../theme/ThemeProvider';

type Props = {
  snapshot: ProviderOnboardingSnapshot;
  onUpdated: (next: ProviderOnboardingSnapshot) => void;
  /** Called when user skips the post–go-live email recommendation. */
  onSkipEmailPrompt?: () => void;
};

const STEPS = [
  'registered',
  'phone_verified',
  'details_submitted',
  'recovery_email_verified',
  'discoverable',
] as const;

function progressIndex(state: string): number {
  if (state === 'registered') {
    return 0;
  }
  if (state === 'phone_verified') {
    return 1;
  }
  if (state === 'details_submitted') {
    return 2;
  }
  if (state === 'recovery_email_verified') {
    return 3;
  }
  if (state === 'discoverable') {
    return 4;
  }
  return 0;
}

export function OnboardingWizard({
  snapshot,
  onUpdated,
  onSkipEmailPrompt,
}: Props) {
  const {colors, tokens} = useTheme();
  const {phone, isAuthenticated} = useAuth();
  const navigation = useNavigation();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [displayName, setDisplayName] = useState('');
  const [profileType, setProfileType] = useState<'individual' | 'business'>(
    'individual',
  );
  const [isMobile, setIsMobile] = useState(true);
  const [serviceIds, setServiceIds] = useState<number[]>([]);

  const [email, setEmail] = useState('');
  const [emailToken, setEmailToken] = useState('');
  const [emailSent, setEmailSent] = useState(false);
  /** Post–go-live recommended email UI: intro vs form. */
  const [emailFormOpen, setEmailFormOpen] = useState(false);

  const stepIndex = progressIndex(snapshot.state);
  const nextHint = useMemo(() => {
    const first = snapshot.next[0];
    if (!first) {
      return null;
    }
    return first.label || ONBOARDING_LABELS[first.step] || first.step;
  }, [snapshot.next]);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong.');
    } finally {
      setBusy(false);
    }
  };

  const applyResult = (
    result: Awaited<ReturnType<typeof advanceProviderOnboardingStep>>,
  ) => {
    if (!result.ok) {
      throw new Error(result.error.message);
    }
    onUpdated(result.data);
  };

  const onVerifyPhone = () =>
    run(async () => {
      if (!isAuthenticated || !phone) {
        navigation.getParent()?.navigate('Auth' as never, {
          screen: 'LoginPhone',
          params: {returnTo: {type: 'provider_onboarding'}},
        } as never);
        return;
      }

      const result = await advanceProviderOnboardingStep('phone_verified');
      if (
        !result.ok &&
        (result.error.code === 'phone_not_verified' ||
          result.status === 422)
      ) {
        try {
          await requestOtp(phone);
        } catch {
          // Fall through to auth UI even if request fails.
        }
        navigation.getParent()?.navigate('Auth' as never, {
          screen: 'LoginOtp',
          params: {phone, returnTo: {type: 'provider_onboarding'}},
        } as never);
        return;
      }
      applyResult(result);
    });

  const onSubmitDetails = () =>
    run(async () => {
      const name = displayName.trim();
      if (name.length < 2) {
        throw new Error('Enter the name customers will see.');
      }
      if (serviceIds.length < 1) {
        throw new Error('Select at least one service you offer.');
      }
      if (serviceIds.length > 5) {
        throw new Error('You can offer at most 5 services.');
      }
      const result = await advanceProviderOnboardingStep('details_submitted', {
        display_name: name,
        profile_type: profileType,
        is_mobile: isMobile,
        service_category_ids: serviceIds,
      });
      applyResult(result);
    });

  const onSendEmail = () =>
    run(async () => {
      const trimmed = email.trim();
      if (!trimmed.includes('@')) {
        throw new Error('Enter a valid email address.');
      }
      const result = await requestProviderRecoveryEmail(trimmed);
      if (!result.ok) {
        throw new Error(result.error.message);
      }
      setEmailSent(true);
    });

  const onVerifyEmail = () =>
    run(async () => {
      const token = emailToken.trim();
      if (!token) {
        throw new Error('Enter the code from your email.');
      }
      const verified = await verifyProviderRecoveryEmail(token);
      if (!verified.ok) {
        throw new Error(verified.error.message);
      }
      const result = await advanceProviderOnboardingStep(
        'recovery_email_verified',
      );
      applyResult(result);
    });

  const onGoLive = () =>
    run(async () => {
      const result = await advanceProviderOnboardingStep('discoverable');
      applyResult(result);
    });

  return (
    <ScrollView
      style={{flex: 1}}
      contentContainerStyle={styles.content}
      testID="onboarding-wizard">
      <Text
        style={[
          styles.title,
          {color: colors.textPrimary, fontSize: tokens.typography.sizeXl},
        ]}>
        Set up your provider profile
      </Text>
      <Text style={{color: colors.textSecondary, marginBottom: 16}}>
        One step at a time. {nextHint ? `Next: ${nextHint}` : null}
      </Text>

      <View style={styles.progressRow} testID="onboarding-progress">
        {STEPS.map((step, idx) => (
          <View
            key={step}
            style={[
              styles.progressDot,
              {
                backgroundColor:
                  idx <= stepIndex
                    ? colors.brandDeepBlue
                    : colors.surfaceMuted,
              },
            ]}
          />
        ))}
      </View>

      {error ? (
        <Text testID="onboarding-error" style={{color: colors.danger, marginBottom: 12}}>
          {error}
        </Text>
      ) : null}

      {snapshot.state === 'registered' ? (
        <StepCard
          title="Verify your phone"
          body="We use the same one-time code as login. This confirms you own the number customers will call."
          colors={colors}
          tokens={tokens}>
          <PrimaryButton
            label="Verify your phone"
            onPress={onVerifyPhone}
            busy={busy}
            colors={colors}
            tokens={tokens}
          />
        </StepCard>
      ) : null}

      {snapshot.state === 'phone_verified' ? (
        <StepCard
          title="Tell customers who you are"
          body="Choose a clear name and whether you travel to customers or work from a fixed place."
          colors={colors}
          tokens={tokens}>
          <Text style={[styles.label, {color: colors.textSecondary}]}>
            Display name
          </Text>
          <TextInput
            testID="onboarding-display-name"
            value={displayName}
            onChangeText={setDisplayName}
            placeholder="e.g. Ada Plumbing"
            placeholderTextColor={colors.textSecondary}
            style={[
              styles.input,
              {
                borderColor: colors.border,
                color: colors.textPrimary,
                backgroundColor: colors.surface,
                minHeight: tokens.touch.minTouch,
              },
            ]}
          />

          <Text style={[styles.label, {color: colors.textSecondary}]}>
            Profile type
          </Text>
          <View style={styles.row}>
            <ChoiceChip
              label="Individual"
              selected={profileType === 'individual'}
              onPress={() => setProfileType('individual')}
              colors={colors}
            />
            <ChoiceChip
              label="Business"
              selected={profileType === 'business'}
              onPress={() => setProfileType('business')}
              colors={colors}
            />
          </View>

          <Text style={[styles.label, {color: colors.textSecondary}]}>
            How do you work?
          </Text>
          <View style={styles.row}>
            <ChoiceChip
              label="Mobile (I travel)"
              selected={isMobile}
              onPress={() => setIsMobile(true)}
              colors={colors}
            />
            <ChoiceChip
              label="Workshop (fixed)"
              selected={!isMobile}
              onPress={() => setIsMobile(false)}
              colors={colors}
            />
          </View>

          <Text style={[styles.label, {color: colors.textSecondary}]}>
            Services
          </Text>
          <ServiceMultiSelect
            selectedIds={serviceIds}
            onChange={setServiceIds}
            testID="onboarding-services"
          />

          <PrimaryButton
            label="Save details"
            onPress={onSubmitDetails}
            busy={busy}
            colors={colors}
            tokens={tokens}
          />
        </StepCard>
      ) : null}

      {snapshot.state === 'details_submitted' ||
      snapshot.state === 'recovery_email_verified' ? (
        <StepCard
          title="Go live"
          body="Customers near you will be able to find your profile. You can pause calls any time from Home."
          colors={colors}
          tokens={tokens}>
          <PrimaryButton
            label="Go Live"
            onPress={onGoLive}
            busy={busy}
            colors={colors}
            tokens={tokens}
            testID="onboarding-go-live"
          />
        </StepCard>
      ) : null}

      {snapshot.state === 'discoverable' &&
      snapshot.profile?.recovery_email_required_by &&
      !emailFormOpen ? (
        <StepCard
          title="Recommended"
          body="Secure your account by verifying your email."
          colors={colors}
          tokens={tokens}>
          <PrimaryButton
            label="Verify Now"
            onPress={() => setEmailFormOpen(true)}
            busy={busy}
            colors={colors}
            tokens={tokens}
            testID="onboarding-verify-email-now"
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Skip"
            testID="onboarding-skip-email"
            disabled={busy}
            onPress={() => onSkipEmailPrompt?.()}
            style={{
              marginTop: 12,
              minHeight: tokens.touch.minTouch,
              justifyContent: 'center',
              alignItems: 'center',
            }}>
            <Text style={{color: colors.textSecondary, fontWeight: '600'}}>
              Skip
            </Text>
          </Pressable>
        </StepCard>
      ) : null}

      {snapshot.state === 'discoverable' &&
      snapshot.profile?.recovery_email_required_by &&
      emailFormOpen ? (
        <StepCard
          title="Add a recovery email"
          body="If you lose access to your phone, this email helps you recover your account."
          colors={colors}
          tokens={tokens}>
          <Text style={[styles.label, {color: colors.textSecondary}]}>
            Email
          </Text>
          <TextInput
            testID="onboarding-email"
            autoCapitalize="none"
            keyboardType="email-address"
            value={email}
            onChangeText={setEmail}
            placeholder="you@example.com"
            placeholderTextColor={colors.textSecondary}
            style={[
              styles.input,
              {
                borderColor: colors.border,
                color: colors.textPrimary,
                backgroundColor: colors.surface,
                minHeight: tokens.touch.minTouch,
              },
            ]}
          />
          <PrimaryButton
            label={emailSent ? 'Resend code' : 'Send verification code'}
            onPress={onSendEmail}
            busy={busy}
            colors={colors}
            tokens={tokens}
          />

          {emailSent ? (
            <>
              <Text style={[styles.label, {color: colors.textSecondary}]}>
                Enter the code from your email
              </Text>
              <TextInput
                testID="onboarding-email-token"
                value={emailToken}
                onChangeText={text =>
                  setEmailToken(text.replace(/\D/g, '').slice(0, 6))
                }
                autoFocus
                keyboardType="number-pad"
                maxLength={6}
                accessibilityLabel="Recovery email code"
                placeholder="••••••"
                placeholderTextColor={colors.textSecondary}
                style={[
                  styles.input,
                  {
                    borderColor: colors.border,
                    color: colors.textPrimary,
                    backgroundColor: colors.surface,
                    minHeight: tokens.touch.minTouch,
                  },
                ]}
              />
              <PrimaryButton
                label="Verify email"
                onPress={onVerifyEmail}
                busy={busy}
                colors={colors}
                tokens={tokens}
              />
            </>
          ) : null}

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Skip"
            testID="onboarding-skip-email-form"
            disabled={busy}
            onPress={() => onSkipEmailPrompt?.()}
            style={{
              marginTop: 12,
              minHeight: tokens.touch.minTouch,
              justifyContent: 'center',
            }}>
            <Text style={{color: colors.textSecondary, fontWeight: '600'}}>
              Skip
            </Text>
          </Pressable>
        </StepCard>
      ) : null}

      {snapshot.state === 'suspended' || snapshot.state === 'closed' ? (
        <StepCard
          title="Account under review"
          body="Your provider profile is not visible to customers right now. Contact Rodwork support if you need help."
          colors={colors}
          tokens={tokens}
        />
      ) : null}

      {busy ? (
        <ActivityIndicator
          color={colors.brandDeepBlue}
          style={{marginTop: 16}}
        />
      ) : null}
    </ScrollView>
  );
}

function StepCard({
  title,
  body,
  children,
  colors,
  tokens,
}: {
  title: string;
  body: string;
  children?: React.ReactNode;
  colors: {surfaceMuted: string; textPrimary: string; textSecondary: string; border: string};
  tokens: {typography: {sizeLg: number}};
}) {
  return (
    <View
      style={[
        styles.card,
        {backgroundColor: colors.surfaceMuted, borderColor: colors.border},
      ]}>
      <Text
        style={{
          color: colors.textPrimary,
          fontSize: tokens.typography.sizeLg,
          fontWeight: '700',
          marginBottom: 8,
        }}>
        {title}
      </Text>
      <Text style={{color: colors.textSecondary, marginBottom: 16}}>{body}</Text>
      {children}
    </View>
  );
}

function PrimaryButton({
  label,
  onPress,
  busy,
  colors,
  tokens,
  testID,
}: {
  label: string;
  onPress: () => void;
  busy: boolean;
  colors: {brandDeepBlue: string; textOnBrand: string};
  tokens: {touch: {minTouch: number}};
  testID?: string;
}) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={busy}
      onPress={onPress}
      style={[
        styles.primaryBtn,
        {
          backgroundColor: colors.brandDeepBlue,
          minHeight: tokens.touch.minTouch,
          opacity: busy ? 0.6 : 1,
        },
      ]}>
      <Text style={{color: colors.textOnBrand, fontWeight: '700', fontSize: 16}}>
        {label}
      </Text>
    </Pressable>
  );
}

function ChoiceChip({
  label,
  selected,
  onPress,
  colors,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  colors: {
    brandDeepBlue: string;
    textOnBrand: string;
    textPrimary: string;
    border: string;
    surface: string;
  };
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={[
        styles.chip,
        {
          backgroundColor: selected ? colors.brandDeepBlue : colors.surface,
          borderColor: selected ? colors.brandDeepBlue : colors.border,
        },
      ]}>
      <Text
        style={{
          color: selected ? colors.textOnBrand : colors.textPrimary,
          fontWeight: '600',
        }}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: {padding: 24, paddingBottom: 48},
  title: {fontWeight: '700', marginBottom: 8},
  progressRow: {flexDirection: 'row', gap: 8, marginBottom: 20},
  progressDot: {flex: 1, height: 6, borderRadius: 999},
  card: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 16,
  },
  label: {fontSize: 13, fontWeight: '600', marginBottom: 6, marginTop: 8},
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    marginBottom: 8,
  },
  row: {flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12},
  chip: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  primaryBtn: {
    marginTop: 8,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
});
