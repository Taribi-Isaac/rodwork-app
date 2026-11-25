import React, {useCallback, useEffect, useState} from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useFocusEffect, useNavigation} from '@react-navigation/native';
import {useAuth} from '../../contexts/AuthContext';
import {
  getProviderAvailability,
  getProviderOnboardingState,
  putProviderAvailability,
  startProviderOnboarding,
  type ProviderAvailabilityResponse,
  type ProviderOnboardingSnapshot,
} from '../../lib/api';
import {useTheme} from '../../theme/ThemeProvider';
import {OnboardingWizard} from './OnboardingWizard';

export function ProviderHomeScreen() {
  const {colors, tokens} = useTheme();
  const {isAuthenticated, isLoading: authLoading} = useAuth();
  const navigation = useNavigation();
  const [snapshot, setSnapshot] = useState<ProviderOnboardingSnapshot | null>(
    null,
  );
  const [availability, setAvailability] =
    useState<ProviderAvailabilityResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toggling, setToggling] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      let stateResult = await getProviderOnboardingState();
      if (!stateResult.ok) {
        const started = await startProviderOnboarding();
        if (!started.ok) {
          setError(started.error.message);
          setSnapshot(null);
          return;
        }
        stateResult = started;
      }
      setSnapshot(stateResult.data);

      if (stateResult.data.state === 'discoverable') {
        const avail = await getProviderAvailability();
        if (avail.ok) {
          setAvailability(avail.data);
        } else {
          setAvailability(null);
        }
      } else {
        setAvailability(null);
      }
    } catch {
      setError('Could not load your provider status. Try again.');
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      if (!authLoading && isAuthenticated) {
        load().catch(() => {});
      }
    }, [authLoading, isAuthenticated, load]),
  );

  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      setLoading(false);
    }
  }, [authLoading, isAuthenticated]);

  const onToggleCalls = async (next: boolean) => {
    setToggling(true);
    setError(null);
    try {
      const result = await putProviderAvailability(
        next,
        next ? null : 'paused',
      );
      if (!result.ok) {
        setError(result.error.message);
        return;
      }
      setAvailability(result.data);
    } finally {
      setToggling(false);
    }
  };

  if (authLoading || loading) {
    return (
      <SafeAreaView
        style={[styles.root, {backgroundColor: colors.surface}]}
        testID="screen-ProviderHome">
        <ActivityIndicator color={colors.brandDeepBlue} />
      </SafeAreaView>
    );
  }

  if (!isAuthenticated) {
    return (
      <SafeAreaView
        style={[styles.root, {backgroundColor: colors.surface}]}
        testID="screen-ProviderHome">
        <Text style={[styles.title, {color: colors.textPrimary}]}>
          Provider Home
        </Text>
        <Text style={{color: colors.textSecondary, marginBottom: 16}}>
          Log in to set up your provider profile and take calls.
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Log in"
          onPress={() => {
            navigation.getParent()?.navigate('Auth' as never, {
              screen: 'LoginPhone',
              params: {returnTo: {type: 'provider_onboarding'}},
            } as never);
          }}
          style={[
            styles.btn,
            {
              backgroundColor: colors.brandDeepBlue,
              minHeight: tokens.touch.minTouch,
            },
          ]}>
          <Text style={{color: colors.textOnBrand, fontWeight: '700'}}>
            Log in
          </Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  if (error && !snapshot) {
    return (
      <SafeAreaView
        style={[styles.root, {backgroundColor: colors.surface}]}
        testID="screen-ProviderHome">
        <Text style={{color: colors.danger, marginBottom: 12}}>{error}</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Retry"
          onPress={() => {
            load().catch(() => {});
          }}
          style={[
            styles.btn,
            {
              backgroundColor: colors.brandDeepBlue,
              minHeight: tokens.touch.minTouch,
            },
          ]}>
          <Text style={{color: colors.textOnBrand, fontWeight: '700'}}>
            Retry
          </Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  const needsOnboarding =
    snapshot != null &&
    snapshot.state !== 'discoverable' &&
    snapshot.state !== 'suspended' &&
    snapshot.state !== 'closed';

  if (needsOnboarding && snapshot) {
    return (
      <SafeAreaView
        style={{flex: 1, backgroundColor: colors.surface}}
        testID="screen-ProviderHome">
        <OnboardingWizard snapshot={snapshot} onUpdated={setSnapshot} />
      </SafeAreaView>
    );
  }

  if (snapshot?.state === 'suspended' || snapshot?.state === 'closed') {
    return (
      <SafeAreaView
        style={[styles.root, {backgroundColor: colors.surface}]}
        testID="screen-ProviderHome">
        <OnboardingWizard snapshot={snapshot} onUpdated={setSnapshot} />
      </SafeAreaView>
    );
  }

  const accepting = Boolean(availability?.is_available);

  return (
    <SafeAreaView
      style={{flex: 1, backgroundColor: colors.surface}}
      testID="screen-ProviderHome">
      <ScrollView contentContainerStyle={styles.content}>
        <Text
          style={[
            styles.title,
            {color: colors.textPrimary, fontSize: tokens.typography.sizeXl},
          ]}>
          Provider Home
        </Text>

        <View
          style={[
            styles.statusCard,
            {
              backgroundColor: accepting
                ? colors.brandCyan
                : colors.surfaceMuted,
              borderColor: colors.border,
            },
          ]}
          testID="provider-status-card">
          <Text
            style={{
              color: colors.brandDeepBlue,
              fontSize: 22,
              fontWeight: '800',
            }}>
            {accepting
              ? 'You are discoverable'
              : 'You are currently unavailable'}
          </Text>
          <Text style={{color: colors.brandDeepBlue, marginTop: 8}}>
            {availability?.label ||
              (accepting
                ? 'Customers can find you.'
                : 'Update your availability to take calls.')}
          </Text>
        </View>

        <View style={styles.toggleRow}>
          <View style={{flex: 1}}>
            <Text
              style={{
                color: colors.textPrimary,
                fontWeight: '700',
                fontSize: 18,
              }}>
              Accepting Calls
            </Text>
            <Text style={{color: colors.textSecondary, marginTop: 4}}>
              Turn this on when you are ready for customers to reach you.
            </Text>
          </View>
          <Switch
            testID="accepting-calls-switch"
            accessibilityLabel="Accepting Calls"
            value={accepting}
            disabled={toggling}
            onValueChange={value => {
              onToggleCalls(value).catch(() => {});
            }}
            trackColor={{
              false: colors.border,
              true: colors.brandDeepBlue,
            }}
            thumbColor="#FFFFFF"
          />
        </View>

        {!accepting ? (
          <Text style={{color: colors.textSecondary, marginTop: 8}}>
            Next step: Update your availability to go online.
          </Text>
        ) : null}

        {error ? (
          <Text style={{color: colors.danger, marginTop: 12}}>{error}</Text>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: {flex: 1, padding: 24, justifyContent: 'center'},
  content: {padding: 24, paddingBottom: 40},
  title: {fontWeight: '700', marginBottom: 16},
  statusCard: {
    borderWidth: 1,
    borderRadius: 20,
    padding: 24,
    marginBottom: 24,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  btn: {
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
});
