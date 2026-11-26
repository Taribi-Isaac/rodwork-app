import React, {useCallback, useEffect, useState} from 'react';
import {
  ActivityIndicator,
  Clipboard,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import {AreaPickerModal} from '../components/AreaPickerModal';
import {useAuth} from '../contexts/AuthContext';
import {
  ApiAuthError,
  ApiNetworkError,
  ApiRateLimitError,
  ApiValidationError,
  authorizeCall,
  createLocationShare,
  formatDistanceKm,
  handoffCall,
  initiateContact,
  makeIdempotencyKey,
  reportHandoffOutcome,
} from '../lib/api';
import {detectOutcome} from '../lib/handoffOutcome';
import {
  cacheGpsLocation,
  getCurrentLocation,
  loadCachedSearchLocation,
  requestLocationPermission,
  setManualLocation,
  type SearchLocation,
} from '../lib/location';
import {savePendingReview} from '../lib/pendingReview';
import {
  attachLocationShareToRecentContact,
  recordRecentContact,
} from '../lib/recentContacts';
import type {DiscoverStackParamList} from '../navigation/types';
import {useTheme} from '../theme/ThemeProvider';

type Props = NativeStackScreenProps<DiscoverStackParamList, 'CallGate'>;

type GatePhase =
  | 'ready'
  | 'checking'
  | 'need_location'
  | 'deny'
  | 'error'
  | 'dialer_fallback'
  | 'share_offer';

const SHARE_DURATIONS = [15, 30, 60, 120] as const;
type ShareDuration = (typeof SHARE_DURATIONS)[number];

export function trackingLinkForToken(token: string): string {
  return `https://rodwork.com/track/${token}`;
}

/** Normalize backend tel_uri to a clean dialler URL. */
export function normalizeTelUri(telUri: string): string {
  const raw = telUri.trim();
  const withoutScheme = raw.replace(/^tel:/i, '');
  const cleaned = withoutScheme.replace(/[^0-9+]/g, '');
  return `tel:${cleaned}`;
}

/** Human-readable number for manual-call fallback UI. */
export function formatTelForDisplay(telUri: string): string {
  const digits = normalizeTelUri(telUri).replace(/^tel:/i, '');
  const m = digits.match(/^(\+234)(\d{3})(\d{3})(\d{4})$/);
  if (m) {
    return `${m[1]} ${m[2]} ${m[3]} ${m[4]}`;
  }
  return digits;
}

/**
 * Functional CallGate (M9c):
 * authorize → handoff → Linking.openURL(tel_uri) only after both succeed.
 * Never log tokens in production; __DEV__ may log the dial URL for diagnostics.
 */
export function CallGateScreen({navigation, route}: Props) {
  const {colors, tokens} = useTheme();
  const {isAuthenticated} = useAuth();
  const {
    providerId,
    providerName,
    approximate_distance_km,
    availability_label,
    contact_reference_id: initialContactId,
  } = route.params;

  const [location, setLocation] = useState<SearchLocation | null>(null);
  const [phase, setPhase] = useState<GatePhase>('ready');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [denyLabel, setDenyLabel] = useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [dialerFallbackDisplay, setDialerFallbackDisplay] = useState<
    string | null
  >(null);
  const [dialerFallbackRaw, setDialerFallbackRaw] = useState<string | null>(
    null,
  );
  const [copied, setCopied] = useState(false);
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [shareDuration, setShareDuration] = useState<ShareDuration>(30);
  const [shareBusy, setShareBusy] = useState(false);
  const [shareToast, setShareToast] = useState<string | null>(null);
  const [shareLink, setShareLink] = useState<string | null>(null);
  const [contactId, setContactId] = useState<number | null>(
    initialContactId ?? null,
  );

  useEffect(() => {
    let cancelled = false;
    loadCachedSearchLocation().then(loc => {
      if (cancelled) {
        return;
      }
      if (loc) {
        setLocation(loc);
        setPhase('ready');
      } else {
        setPhase('need_location');
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const goAuth = () => {
    navigation.getParent()?.getParent()?.navigate('Auth', {
      screen: 'LoginPhone',
      params: {returnTo: {type: 'discover'}},
    });
  };

  const onUseGps = async () => {
    setErrorMessage(null);
    const permission = await requestLocationPermission();
    if (permission !== 'granted') {
      setErrorMessage(
        "Location permission was denied. Choose an area instead, or enable location in settings.",
      );
      setPickerOpen(true);
      return;
    }
    const coords = await getCurrentLocation();
    if (!coords) {
      setErrorMessage(
        "We couldn't get your location. Choose an area instead.",
      );
      setPickerOpen(true);
      return;
    }
    const loc = await cacheGpsLocation(coords);
    setLocation(loc);
    setPhase('ready');
  };

  const onAreaSelected = async (selected: {
    lat: number;
    lng: number;
    areaLabel: string;
  }) => {
    await setManualLocation(selected);
    setLocation({
      lat: selected.lat,
      lng: selected.lng,
      source: 'manual',
      areaLabel: selected.areaLabel,
    });
    setPickerOpen(false);
    setPhase('ready');
    setErrorMessage(null);
  };

  const runCall = useCallback(async () => {
    if (!isAuthenticated) {
      goAuth();
      return;
    }
    if (!location) {
      setPhase('need_location');
      setErrorMessage(
        'We need your area to check availability. Set your location first.',
      );
      return;
    }

    setPhase('checking');
    setErrorMessage(null);
    setDenyLabel(null);

    try {
      let contactReferenceId = contactId;
      if (contactReferenceId == null) {
        const created = await initiateContact(providerId);
        contactReferenceId = created.contact_reference_id;
        setContactId(contactReferenceId);
      }

      const auth = await authorizeCall(
        providerId,
        location.lat,
        location.lng,
        contactReferenceId,
        makeIdempotencyKey(),
      );

      if (auth.decision === 'deny') {
        setDenyLabel(
          auth.provider_unavailable_label || 'Provider unavailable',
        );
        setPhase('deny');
        return;
      }

      const handoff = await handoffCall(auth.authorisation_token);
      const url = normalizeTelUri(handoff.tel_uri);
      const showManualFallback = () => {
        reportHandoffOutcome(handoff.handoff_token, 'os_unavailable');
        setDialerFallbackDisplay(formatTelForDisplay(url));
        setDialerFallbackRaw(url.replace(/^tel:/i, ''));
        setCopied(false);
        setErrorMessage(null);
        setPhase('dialer_fallback');
      };

      try {
        if (typeof __DEV__ !== 'undefined' && __DEV__) {
          // Diagnostics only — never log in production builds.
          console.log('[dialer] Attempting to open:', url);
        }
        const supported = await Linking.canOpenURL(url);
        if (supported) {
          await Linking.openURL(url);
        } else {
          showManualFallback();
          return;
        }
      } catch {
        showManualFallback();
        return;
      }

      // Honest fallback first; AppState may refine after the user returns.
      reportHandoffOutcome(handoff.handoff_token, 'unknown');
      detectOutcome(handoff.handoff_token).catch(() => {});
      // Queue a review prompt for when the customer returns from the dialer.
      savePendingReview({
        providerId,
        providerName,
        contactReferenceId,
      }).catch(() => {});
      recordRecentContact({
        providerId,
        name: providerName,
        contactReferenceId,
        reviewed: false,
      }).catch(() => {});
      setPhase('share_offer');
    } catch (err) {
      if (err instanceof ApiValidationError && err.code === 'location_required') {
        setPhase('need_location');
        setErrorMessage(err.message);
        return;
      }
      if (err instanceof ApiRateLimitError) {
        setErrorMessage(
          `You're calling too quickly. Please wait ${err.retryAfter} seconds before trying again.`,
        );
        setPhase('error');
        return;
      }
      if (err instanceof ApiAuthError) {
        if (err.code === 'token_expired') {
          setErrorMessage('Call session expired. Please try again.');
          setPhase('error');
          return;
        }
        if (err.code === 'unauthenticated') {
          goAuth();
          return;
        }
        setErrorMessage(err.message);
        setPhase('error');
        return;
      }
      if (err instanceof ApiNetworkError) {
        setErrorMessage(err.message);
        setPhase('error');
        return;
      }
      setErrorMessage("Couldn't connect. Check your internet and try again.");
      setPhase('error');
    }
  }, [
    contactId,
    isAuthenticated,
    location,
    navigation,
    providerId,
  ]);

  const callEnabled =
    Boolean(location) && phase !== 'checking' && phase !== 'share_offer';

  const onShareLocation = async () => {
    if (!location) {
      setErrorMessage('We need your location to share it with the provider.');
      return;
    }
    setShareBusy(true);
    setErrorMessage(null);
    try {
      const result = await createLocationShare({
        provider_id: providerId,
        duration_minutes: shareDuration,
        lat: location.lat,
        lng: location.lng,
      });
      if (!result.ok) {
        setErrorMessage(result.error.message);
        return;
      }
      const link = trackingLinkForToken(result.data.share_token);
      setShareLink(link);
      setShareToast('Location shared. Copy the tracking link below.');
      await attachLocationShareToRecentContact({
        providerId,
        token: result.data.share_token,
        expiresAt: result.data.expires_at,
      });
      setShareModalOpen(false);
      setTimeout(() => {
        navigation.popToTop();
      }, 1200);
    } finally {
      setShareBusy(false);
    }
  };

  return (
    <SafeAreaView
      style={[styles.root, {backgroundColor: colors.surface}]}
      edges={['left', 'right', 'bottom']}
      testID="screen-CallGate">
      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled">
        {phase === 'share_offer' ? (
          <View style={styles.shareOffer} testID="callgate-share-offer">
            <Text
              style={{
                color: colors.textPrimary,
                fontSize: tokens.typography.sizeLg,
                fontWeight: '800',
                marginBottom: 8,
              }}>
              Need the provider to find you?
            </Text>
            <Text style={{color: colors.textSecondary, marginBottom: 20}}>
              Share a temporary location pin with {providerName}. You can stop
              sharing anytime from Recent Contacts.
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Share Location"
              testID="callgate-share-location"
              onPress={() => setShareModalOpen(true)}
              style={[
                styles.callBtn,
                {
                  backgroundColor: colors.brandDeepBlue,
                  minHeight: Math.max(56, tokens.touch.minTouch),
                  marginBottom: 12,
                },
              ]}>
              <Text style={{color: colors.textOnBrand, fontWeight: '800'}}>
                Share Location
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="No thanks"
              testID="callgate-share-skip"
              onPress={() => navigation.popToTop()}
              style={[styles.notNow, {minHeight: tokens.touch.minTouch}]}>
              <Text style={{color: colors.brandDeepBlue, fontWeight: '600'}}>
                No thanks
              </Text>
            </Pressable>
            {shareToast ? (
              <Text
                style={{color: colors.success, marginTop: 16, fontWeight: '700'}}
                testID="callgate-share-toast">
                {shareToast}
              </Text>
            ) : null}
            {shareLink ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Copy tracking link"
                testID="callgate-copy-share-link"
                onPress={() => {
                  Clipboard.setString(shareLink);
                  setShareToast('Tracking link copied.');
                }}
                style={[
                  styles.secondaryBtn,
                  {
                    borderColor: colors.brandDeepBlue,
                    minHeight: tokens.touch.minTouch,
                    marginTop: 12,
                  },
                ]}>
                <Text style={{color: colors.brandDeepBlue, fontWeight: '700'}}>
                  Copy link
                </Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}

        {phase !== 'share_offer' && (phase === 'need_location' || !location) ? (
          <View
            style={[
              styles.banner,
              {backgroundColor: colors.surfaceMuted, borderColor: colors.border},
            ]}
            testID="callgate-need-location">
            <Text style={{color: colors.textPrimary, fontWeight: '600'}}>
              We need your area to check availability.
            </Text>
            <View style={styles.bannerActions}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Use current location"
                onPress={onUseGps}
                style={[
                  styles.secondaryBtn,
                  {
                    borderColor: colors.brandDeepBlue,
                    minHeight: tokens.touch.minTouch,
                  },
                ]}>
                <Text style={{color: colors.brandDeepBlue, fontWeight: '600'}}>
                  Use current location
                </Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Choose area"
                onPress={() => setPickerOpen(true)}
                style={[
                  styles.secondaryBtn,
                  {
                    borderColor: colors.brandDeepBlue,
                    minHeight: tokens.touch.minTouch,
                  },
                ]}>
                <Text style={{color: colors.brandDeepBlue, fontWeight: '600'}}>
                  Choose area
                </Text>
              </Pressable>
            </View>
          </View>
        ) : null}

        <View
          style={[
            styles.card,
            {borderColor: colors.border, backgroundColor: colors.surfaceMuted},
          ]}
          testID="callgate-provider-card">
          <Text
            style={{
              color: colors.textPrimary,
              fontSize: tokens.typography.sizeLg,
              fontWeight: '700',
              flexWrap: 'wrap',
            }}>
            {providerName}
          </Text>
          <Text style={{color: colors.textSecondary, marginTop: 4}}>
            {formatDistanceKm(approximate_distance_km ?? null)}
          </Text>
          <Text
            style={{
              color: colors.textPrimary,
              marginTop: 4,
              flexWrap: 'wrap',
            }}>
            {availability_label ?? 'Available'}
          </Text>
        </View>

        {phase !== 'share_offer' ? (
          <>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Call provider."
              accessibilityState={{disabled: !callEnabled}}
              disabled={!callEnabled}
              onPress={runCall}
              style={[
                styles.callBtn,
                {
                  backgroundColor: callEnabled
                    ? colors.brandDeepBlue
                    : colors.border,
                  minHeight: Math.max(56, tokens.touch.minTouch),
                  opacity: callEnabled ? 1 : 0.6,
                },
              ]}
              testID="callgate-call-now">
              {phase === 'checking' ? (
                <ActivityIndicator color={colors.textOnBrand} />
              ) : (
                <Text
                  style={{
                    color: callEnabled
                      ? colors.textOnBrand
                      : colors.textSecondary,
                    fontWeight: '700',
                    fontSize: 18,
                  }}>
                  {phase === 'checking'
                    ? 'Checking availability…'
                    : 'Call Now'}
                </Text>
              )}
            </Pressable>

            {phase === 'checking' ? (
              <Text
                style={{
                  color: colors.textSecondary,
                  textAlign: 'center',
                  marginTop: 12,
                }}
                testID="callgate-checking">
                Checking availability…
              </Text>
            ) : null}

            <Text
              style={[
                styles.explain,
                {color: colors.textSecondary, flexWrap: 'wrap'},
              ]}>
              You&apos;ll be connected directly with the provider. Rodwork does
              not manage bookings, payments, or jobs.
            </Text>
          </>
        ) : null}

        {phase === 'dialer_fallback' && dialerFallbackDisplay ? (
          <View
            style={[
              styles.fallbackBox,
              {borderColor: colors.border, backgroundColor: colors.surfaceMuted},
            ]}
            testID="callgate-dialer-fallback">
            <Text style={{color: colors.textPrimary, marginBottom: 8}}>
              Couldn&apos;t open the dialer. Call this number manually:
            </Text>
            <Text
              style={{
                color: colors.brandDeepBlue,
                fontWeight: '700',
                fontSize: 18,
                marginBottom: 12,
              }}
              testID="callgate-fallback-number"
              selectable>
              {dialerFallbackDisplay}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Copy Number"
              onPress={() => {
                if (dialerFallbackRaw) {
                  Clipboard.setString(dialerFallbackRaw);
                  setCopied(true);
                }
              }}
              style={[
                styles.secondaryBtn,
                {
                  borderColor: colors.brandDeepBlue,
                  minHeight: tokens.touch.minTouch,
                },
              ]}>
              <Text style={{color: colors.brandDeepBlue, fontWeight: '600'}}>
                {copied ? 'Copied' : 'Copy Number'}
              </Text>
            </Pressable>
          </View>
        ) : null}

        {errorMessage ? (
          <View style={{marginTop: 16}} testID="callgate-error">
            <Text style={{color: colors.danger, marginBottom: 8}}>
              {errorMessage}
            </Text>
            {errorMessage.includes('location') ||
            errorMessage.includes('area') ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Set your area"
                onPress={() => setPickerOpen(true)}
                style={[
                  styles.secondaryBtn,
                  {
                    borderColor: colors.brandDeepBlue,
                    minHeight: tokens.touch.minTouch,
                  },
                ]}>
                <Text style={{color: colors.brandDeepBlue, fontWeight: '600'}}>
                  Set your area
                </Text>
              </Pressable>
            ) : (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Retry"
                onPress={runCall}
                style={[
                  styles.secondaryBtn,
                  {
                    borderColor: colors.brandDeepBlue,
                    minHeight: tokens.touch.minTouch,
                  },
                ]}>
                <Text style={{color: colors.brandDeepBlue, fontWeight: '600'}}>
                  Retry
                </Text>
              </Pressable>
            )}
          </View>
        ) : null}

        {phase !== 'share_offer' ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Not now"
            onPress={() => navigation.goBack()}
            style={[styles.notNow, {minHeight: tokens.touch.minTouch}]}>
            <Text style={{color: colors.brandDeepBlue, fontWeight: '600'}}>
              Not now
            </Text>
          </Pressable>
        ) : null}
      </ScrollView>

      <Modal
        visible={shareModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setShareModalOpen(false)}>
        <View style={styles.modalBackdrop}>
          <View
            style={[styles.modalCard, {backgroundColor: colors.surface}]}
            testID="callgate-share-modal">
            <Text
              style={{
                color: colors.textPrimary,
                fontWeight: '800',
                fontSize: 18,
                marginBottom: 8,
              }}>
              How long should we share?
            </Text>
            <Text style={{color: colors.textSecondary, marginBottom: 16}}>
              Default is 30 minutes. Maximum is 120 minutes.
            </Text>
            <View style={styles.durationRow}>
              {SHARE_DURATIONS.map(minutes => {
                const selected = shareDuration === minutes;
                return (
                  <Pressable
                    key={minutes}
                    accessibilityRole="button"
                    accessibilityLabel={`${minutes} minutes`}
                    testID={`share-duration-${minutes}`}
                    onPress={() => setShareDuration(minutes)}
                    style={[
                      styles.durationChip,
                      {
                        borderColor: selected
                          ? colors.brandDeepBlue
                          : colors.border,
                        backgroundColor: selected
                          ? colors.brandCyan
                          : colors.surfaceMuted,
                      },
                    ]}>
                    <Text
                      style={{
                        color: colors.brandDeepBlue,
                        fontWeight: '800',
                      }}>
                      {minutes}m
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Confirm share location"
              testID="callgate-confirm-share"
              disabled={shareBusy}
              onPress={() => {
                onShareLocation().catch(() => {});
              }}
              style={[
                styles.callBtn,
                {
                  backgroundColor: colors.brandDeepBlue,
                  minHeight: tokens.touch.minTouch,
                  marginTop: 16,
                  opacity: shareBusy ? 0.7 : 1,
                },
              ]}>
              {shareBusy ? (
                <ActivityIndicator color={colors.textOnBrand} />
              ) : (
                <Text style={{color: colors.textOnBrand, fontWeight: '800'}}>
                  Share Location
                </Text>
              )}
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Cancel"
              onPress={() => setShareModalOpen(false)}
              style={[styles.notNow, {minHeight: tokens.touch.minTouch}]}>
              <Text style={{color: colors.brandDeepBlue, fontWeight: '600'}}>
                Cancel
              </Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      <Modal
        visible={phase === 'deny'}
        transparent
        animationType="fade"
        onRequestClose={() => setPhase('ready')}>
        <View style={styles.modalBackdrop}>
          <View
            style={[styles.modalCard, {backgroundColor: colors.surface}]}
            testID="callgate-deny-modal">
            <Text
              style={{
                color: colors.textPrimary,
                fontWeight: '700',
                fontSize: 18,
                marginBottom: 8,
              }}>
              Provider unavailable
            </Text>
            <Text style={{color: colors.textSecondary, marginBottom: 16}}>
              {denyLabel}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Try Again"
              onPress={() => {
                setPhase('ready');
                runCall();
              }}
              style={[
                styles.callBtn,
                {
                  backgroundColor: colors.brandDeepBlue,
                  minHeight: tokens.touch.minTouch,
                  marginBottom: 8,
                },
              ]}>
              <Text style={{color: colors.textOnBrand, fontWeight: '700'}}>
                Try Again
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Go Back"
              onPress={() => navigation.goBack()}
              style={[styles.notNow, {minHeight: tokens.touch.minTouch}]}>
              <Text style={{color: colors.brandDeepBlue, fontWeight: '600'}}>
                Go Back
              </Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      <AreaPickerModal
        visible={pickerOpen}
        onClose={() => setPickerOpen(false)}
        onSelect={onAreaSelected}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: {flex: 1},
  scroll: {padding: 24, paddingBottom: 40},
  banner: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    marginBottom: 16,
    gap: 8,
  },
  bannerActions: {gap: 8},
  card: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 16,
    marginBottom: 24,
  },
  callBtn: {
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  explain: {
    marginTop: 16,
    fontSize: 14,
    lineHeight: 22,
    textAlign: 'center',
    paddingHorizontal: 8,
  },
  secondaryBtn: {
    borderWidth: 1,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  fallbackBox: {
    marginTop: 16,
    borderWidth: 1,
    borderRadius: 12,
    padding: 16,
  },
  notNow: {
    marginTop: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    padding: 24,
  },
  modalCard: {
    borderRadius: 16,
    padding: 20,
  },
  shareOffer: {
    marginBottom: 16,
  },
  durationRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  durationChip: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 10,
    minWidth: 64,
    alignItems: 'center',
  },
});
