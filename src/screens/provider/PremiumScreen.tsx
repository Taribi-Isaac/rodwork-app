import React, {useCallback, useEffect, useState} from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useNavigation} from '@react-navigation/native';
import {WebView} from 'react-native-webview';
import {
  initializePremiumPayment,
  verifyPremiumPayment,
} from '../../lib/api';
import {
  formatPlanDuration,
  formatPlanPriceNgn,
  usePlans,
} from '../../hooks/usePlans';
import {useTheme} from '../../theme/ThemeProvider';

type CheckoutSession = {
  authorization_url: string;
  access_code: string;
  reference: string;
};

export function PremiumScreen() {
  const {colors, tokens} = useTheme();
  const navigation = useNavigation();
  const {premiumPlan, loading: plansLoading, error: plansError} = usePlans();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [session, setSession] = useState<CheckoutSession | null>(null);
  const [verifying, setVerifying] = useState(false);

  useEffect(() => {
    if (!toast) {
      return;
    }
    const t = setTimeout(() => setToast(null), 2500);
    return () => clearTimeout(t);
  }, [toast]);

  const priceLabel = premiumPlan ? formatPlanPriceNgn(premiumPlan) : null;
  const durationLabel = premiumPlan
    ? formatPlanDuration(premiumPlan)
    : null;

  const finishSuccess = useCallback(
    async (reference: string) => {
      setVerifying(true);
      setError(null);
      try {
        const result = await verifyPremiumPayment(reference);
        if (!result.ok || !result.data.success) {
          setError(
            result.ok
              ? 'Payment could not be confirmed yet. Try again shortly.'
              : result.error.message,
          );
          return;
        }
        setToast('You are now Premium. Welcome!');
        setSession(null);
        setTimeout(() => {
          navigation.goBack();
        }, 900);
      } finally {
        setVerifying(false);
      }
    },
    [navigation],
  );

  const startUpgrade = async () => {
    if (!premiumPlan) {
      setError('No active Premium plan is available right now.');
      return;
    }
    setLoading(true);
    setError(null);
    setToast(null);
    try {
      const init = await initializePremiumPayment(premiumPlan.id);
      if (!init.ok) {
        setError(init.error.message);
        return;
      }

      setSession({
        authorization_url: init.data.authorization_url,
        access_code: init.data.access_code,
        reference: init.data.reference,
      });
    } finally {
      setLoading(false);
    }
  };

  const onNavChange = (url: string) => {
    if (!session || verifying) {
      return;
    }
    const lower = url.toLowerCase();
    if (
      lower.includes('reference=') ||
      lower.includes('trxref=') ||
      lower.includes('/api/payments/callback')
    ) {
      finishSuccess(session.reference).catch(() => {});
    }
  };

  return (
    <SafeAreaView
      style={[styles.root, {backgroundColor: colors.surface}]}
      testID="screen-Premium">
      <Text
        style={[
          styles.title,
          {color: colors.textPrimary, fontSize: tokens.typography.sizeXl},
        ]}>
        Go Premium
      </Text>
      <Text style={{color: colors.textSecondary, marginBottom: 16}}>
        Get noticed. Stand out from the crowd.
      </Text>

      <View
        style={[
          styles.card,
          {borderColor: colors.border, backgroundColor: colors.surfaceMuted},
        ]}>
        <Text
          style={{color: colors.textPrimary, marginBottom: 10, lineHeight: 22}}>
          • Show a Premium badge on your profile and in search results
        </Text>
        <Text
          style={{color: colors.textPrimary, marginBottom: 10, lineHeight: 22}}>
          • Stand out visually so customers notice you faster
        </Text>
        <Text
          style={{color: colors.textPrimary, marginBottom: 10, lineHeight: 22}}>
          • Signal that you are an active, committed local provider
        </Text>
        {plansLoading ? (
          <ActivityIndicator color={colors.brandDeepBlue} />
        ) : priceLabel && durationLabel ? (
          <Text
            style={{
              color: colors.brandDeepBlue,
              fontWeight: '800',
              fontSize: 22,
              marginTop: 8,
            }}
            testID="premium-price">
            {priceLabel} / {durationLabel}
          </Text>
        ) : (
          <Text style={{color: colors.danger, marginTop: 8}}>
            {plansError || 'Premium plan unavailable.'}
          </Text>
        )}
      </View>

      {error ? (
        <Text style={{color: colors.danger, marginTop: 12}}>{error}</Text>
      ) : null}
      {toast ? (
        <Text
          style={{color: colors.success, marginTop: 12, fontWeight: '700'}}
          testID="premium-success-toast">
          {toast}
        </Text>
      ) : null}

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Upgrade Now"
        testID="premium-upgrade-button"
        disabled={loading || verifying || plansLoading || !premiumPlan}
        onPress={() => {
          startUpgrade().catch(() => {});
        }}
        style={[
          styles.btn,
          {
            backgroundColor: colors.brandDeepBlue,
            minHeight: tokens.touch.minTouch,
            opacity:
              loading || verifying || plansLoading || !premiumPlan ? 0.7 : 1,
          },
        ]}>
        {loading || verifying ? (
          <ActivityIndicator color={colors.textOnBrand} />
        ) : (
          <Text style={{color: colors.textOnBrand, fontWeight: '800'}}>
            Upgrade Now
          </Text>
        )}
      </Pressable>

      <Modal
        visible={Boolean(session?.authorization_url)}
        animationType="slide"
        onRequestClose={() => setSession(null)}>
        <SafeAreaView style={{flex: 1, backgroundColor: colors.surface}}>
          <View style={styles.modalHeader}>
            <Text style={{color: colors.textPrimary, fontWeight: '700'}}>
              Complete payment
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close payment"
              onPress={() => setSession(null)}>
              <Text style={{color: colors.brandDeepBlue, fontWeight: '700'}}>
                Close
              </Text>
            </Pressable>
          </View>
          {session ? (
            <WebView
              testID="paystack-webview"
              source={{uri: session.authorization_url}}
              onNavigationStateChange={nav => onNavChange(nav.url)}
              startInLoadingState
            />
          ) : null}
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: {flex: 1, padding: 24},
  title: {fontWeight: '800', marginBottom: 8},
  card: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 16,
  },
  btn: {
    marginTop: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalHeader: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
});
