import React, {useCallback, useEffect, useState} from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useNavigation} from '@react-navigation/native';
import {WebView} from 'react-native-webview';
import {
  fetchProviderPromotions,
  initializePremiumPayment,
  verifyPremiumPayment,
  type ProviderPromotion,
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

function formatExpiry(iso: string | null): string {
  if (!iso) {
    return '—';
  }
  try {
    return new Date(iso).toLocaleString();
  } catch {
    return iso;
  }
}

export function PromotionScreen() {
  const {colors, tokens} = useTheme();
  const navigation = useNavigation();
  const {
    promotionPlan,
    loading: plansLoading,
    error: plansError,
  } = usePlans();
  const [loading, setLoading] = useState(true);
  const [boosting, setBoosting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [active, setActive] = useState<ProviderPromotion[]>([]);
  const [isPremium, setIsPremium] = useState(false);
  const [session, setSession] = useState<CheckoutSession | null>(null);
  const [verifying, setVerifying] = useState(false);

  const listPriceLabel = promotionPlan
    ? formatPlanPriceNgn(promotionPlan)
    : null;
  const discountedNgn =
    promotionPlan && isPremium
      ? Math.round(
          (typeof promotionPlan.price_ngn === 'number'
            ? promotionPlan.price_ngn
            : promotionPlan.price / 100) * 0.8,
        )
      : null;
  const priceLabel =
    discountedNgn != null
      ? `NGN ${discountedNgn.toLocaleString('en-NG', {
          maximumFractionDigits: 0,
        })}`
      : listPriceLabel;
  const durationLabel = promotionPlan
    ? formatPlanDuration(promotionPlan)
    : null;
  const ctaLabel =
    priceLabel && durationLabel
      ? `Boost for ${durationLabel} - ${priceLabel}`
      : 'Boost unavailable';

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await fetchProviderPromotions();
      if (!result.ok) {
        setError(result.error.message);
        setActive([]);
        setIsPremium(false);
        return;
      }
      setActive(result.data.active ?? []);
      setIsPremium(Boolean(result.data.is_premium));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load().catch(() => {});
  }, [load]);

  useEffect(() => {
    if (!toast) {
      return;
    }
    const t = setTimeout(() => setToast(null), 2500);
    return () => clearTimeout(t);
  }, [toast]);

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
        setToast(
          durationLabel
            ? `Your profile is boosted for ${durationLabel}.`
            : 'Your profile is boosted.',
        );
        setSession(null);
        await load();
        setTimeout(() => {
          navigation.goBack();
        }, 900);
      } finally {
        setVerifying(false);
      }
    },
    [durationLabel, load, navigation],
  );

  const startBoost = async () => {
    if (!promotionPlan) {
      setError('No active Boost plan is available right now.');
      return;
    }
    setBoosting(true);
    setError(null);
    setToast(null);
    try {
      const init = await initializePremiumPayment(promotionPlan.id);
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
      setBoosting(false);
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
      testID="screen-Promotion">
      <ScrollView contentContainerStyle={styles.content}>
        <Text
          style={[
            styles.title,
            {color: colors.textPrimary, fontSize: tokens.typography.sizeXl},
          ]}>
          Boost Your Profile
        </Text>
        <Text style={{color: colors.textSecondary, marginBottom: 16}}>
          Appear at the top of matching search results as Sponsored
          {durationLabel ? ` for ${durationLabel}` : ''}.
        </Text>

        {loading ? (
          <ActivityIndicator color={colors.brandDeepBlue} />
        ) : (
          <View
            style={[
              styles.card,
              {borderColor: colors.border, backgroundColor: colors.surfaceMuted},
            ]}
            testID="active-promotions-card">
            <Text
              style={{
                color: colors.textPrimary,
                fontWeight: '800',
                marginBottom: 8,
              }}>
              Active promotions
            </Text>
            {active.length === 0 ? (
              <Text style={{color: colors.textSecondary}}>
                No active boost right now.
              </Text>
            ) : (
              active.map(promo => (
                <View key={promo.id} style={{marginBottom: 10}}>
                  <Text style={{color: colors.textPrimary, fontWeight: '700'}}>
                    {promo.service_category?.name ?? 'All categories'}
                  </Text>
                  <Text
                    style={{color: colors.textSecondary, marginTop: 4}}
                    testID={`promo-expires-${promo.id}`}>
                    Expires {formatExpiry(promo.ends_at)}
                  </Text>
                </View>
              ))
            )}
          </View>
        )}

        {plansLoading ? (
          <ActivityIndicator
            color={colors.brandDeepBlue}
            style={{marginTop: 16}}
          />
        ) : priceLabel && durationLabel ? (
          <View style={{marginTop: 16}}>
            {isPremium ? (
              <Text
                style={{
                  color: colors.brandDeepBlue,
                  fontWeight: '800',
                  marginBottom: 6,
                }}
                testID="promotion-premium-discount">
                Premium Member: 20% off!
              </Text>
            ) : null}
            <Text
              style={{
                color: colors.textPrimary,
                fontWeight: '700',
              }}
              testID="promotion-price">
              {priceLabel} · {durationLabel}
            </Text>
            {isPremium && listPriceLabel ? (
              <Text
                style={{
                  color: colors.textSecondary,
                  marginTop: 4,
                  textDecorationLine: 'line-through',
                }}
                testID="promotion-list-price">
                Was {listPriceLabel}
              </Text>
            ) : null}
          </View>
        ) : (
          <Text style={{color: colors.danger, marginTop: 16}}>
            {plansError || 'Boost plan unavailable.'}
          </Text>
        )}

        {error ? (
          <Text style={{color: colors.danger, marginTop: 12}}>{error}</Text>
        ) : null}
        {toast ? (
          <Text
            style={{color: colors.success, marginTop: 12, fontWeight: '700'}}
            testID="promotion-success-toast">
            {toast}
          </Text>
        ) : null}

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={ctaLabel}
          testID="boost-pay-button"
          disabled={
            boosting ||
            verifying ||
            loading ||
            plansLoading ||
            !promotionPlan
          }
          onPress={() => {
            startBoost().catch(() => {});
          }}
          style={[
            styles.btn,
            {
              backgroundColor: '#EA580C',
              minHeight: tokens.touch.minTouch,
              opacity:
                boosting ||
                verifying ||
                loading ||
                plansLoading ||
                !promotionPlan
                  ? 0.7
                  : 1,
            },
          ]}>
          {boosting || verifying ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={{color: '#FFFFFF', fontWeight: '800'}}>{ctaLabel}</Text>
          )}
        </Pressable>
      </ScrollView>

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
  root: {flex: 1},
  content: {padding: 24, paddingBottom: 40},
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
    paddingHorizontal: 16,
  },
  modalHeader: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
});
