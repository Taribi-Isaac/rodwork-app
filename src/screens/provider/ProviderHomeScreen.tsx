import React, {useCallback, useEffect, useRef, useState} from 'react';
import {
  ActivityIndicator,
  AppState,
  type AppStateStatus,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useNavigation} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {
  OfflineReasonModal,
  type OfflineReasonChoice,
} from '../../components/OfflineReasonModal';
import {PremiumBadge} from '../../components/PremiumBadge';
import {useAuth} from '../../contexts/AuthContext';
import {
  advanceProviderOnboardingStep,
  fetchProviderActiveShares,
  fetchProviderPromotions,
  getProviderAvailability,
  getProviderOnboardingState,
  requestProviderRecoveryEmail,
  startProviderOnboarding,
  trackLocationShare,
  updateAvailability,
  verifyProviderRecoveryEmail,
  type ProviderActiveShare,
  type ProviderAvailabilityResponse,
  type ProviderOnboardingSnapshot,
  type ProviderPromotion,
} from '../../lib/api';
import {requestLocationPermission} from '../../lib/location';
import {
  offlineReasonCode,
  startLocationPingInterval,
  type LocationPingController,
} from '../../lib/providerGps';
import type {ProviderHomeStackParamList} from '../../navigation/types';
import {useTheme} from '../../theme/ThemeProvider';
import {OnboardingWizard} from './OnboardingWizard';

export function ProviderHomeScreen() {
  const {colors, tokens} = useTheme();
  const {isAuthenticated, isLoading: authLoading} = useAuth();
  const navigation =
    useNavigation<NativeStackNavigationProp<ProviderHomeStackParamList>>();
  const [snapshot, setSnapshot] = useState<ProviderOnboardingSnapshot | null>(
    null,
  );
  const [availability, setAvailability] =
    useState<ProviderAvailabilityResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toggling, setToggling] = useState(false);
  const [reasonModalOpen, setReasonModalOpen] = useState(false);

  const [shareLocation, setShareLocation] = useState(false);
  const [locationActive, setLocationActive] = useState(false);
  const [locationMessage, setLocationMessage] = useState('Location off');
  const [activeShares, setActiveShares] = useState<ProviderActiveShare[]>([]);
  const [activePromotions, setActivePromotions] = useState<ProviderPromotion[]>(
    [],
  );
  const [openingShareToken, setOpeningShareToken] = useState<string | null>(
    null,
  );
  const [emailVerifyOpen, setEmailVerifyOpen] = useState(false);
  const [emailDraft, setEmailDraft] = useState('');
  const [emailCode, setEmailCode] = useState('');
  const [emailSent, setEmailSent] = useState(false);
  const [emailBusy, setEmailBusy] = useState(false);
  const [emailError, setEmailError] = useState<string | null>(null);
  const pingRef = useRef<LocationPingController | null>(null);
  const shareDesiredRef = useRef(false);

  const stopPings = useCallback((inactiveLabel = 'Location off') => {
    pingRef.current?.stop();
    pingRef.current = null;
    setLocationActive(false);
    setLocationMessage(inactiveLabel);
  }, []);

  const startPings = useCallback(() => {
    pingRef.current?.stop();
    pingRef.current = startLocationPingInterval();
    setLocationActive(true);
    setLocationMessage('Location active');
  }, []);

  useEffect(() => {
    return () => {
      pingRef.current?.stop();
      pingRef.current = null;
    };
  }, []);

  useEffect(() => {
    const onAppState = (next: AppStateStatus) => {
      if (next !== 'active') {
        // No background tracking — pause pings while backgrounded.
        if (pingRef.current) {
          pingRef.current.stop();
          pingRef.current = null;
          setLocationActive(false);
          setLocationMessage('Location inactive');
        }
        return;
      }
      if (shareDesiredRef.current && !pingRef.current) {
        startPings();
      }
    };
    const sub = AppState.addEventListener('change', onAppState);
    return () => sub.remove();
  }, [startPings]);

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
        const shares = await fetchProviderActiveShares();
        if (shares.ok) {
          setActiveShares(shares.data.data ?? []);
        } else {
          setActiveShares([]);
        }
        const promotions = await fetchProviderPromotions();
        if (promotions.ok) {
          setActivePromotions(promotions.data.active ?? []);
        } else {
          setActivePromotions([]);
        }
      } else {
        setAvailability(null);
        setActiveShares([]);
        setActivePromotions([]);
        shareDesiredRef.current = false;
        setShareLocation(false);
        stopPings();
      }
    } catch {
      setError('Could not load your provider status. Try again.');
    } finally {
      setLoading(false);
    }
  }, [stopPings]);

  const openCustomerLocation = async (share: ProviderActiveShare) => {
    setOpeningShareToken(share.token);
    setError(null);
    try {
      const tracked = await trackLocationShare(share.token);
      if (!tracked.ok) {
        setError(tracked.error.message);
        await load();
        return;
      }
      const {lat, lng} = tracked.data;
      const geoUrl = `geo:${lat},${lng}?q=${lat},${lng}`;
      const supported = await Linking.canOpenURL(geoUrl);
      if (supported) {
        await Linking.openURL(geoUrl);
        return;
      }
      await Linking.openURL(
        `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`,
      );
    } catch {
      setError('Could not open maps for this location.');
    } finally {
      setOpeningShareToken(null);
    }
  };

  useEffect(() => {
    if (authLoading) {
      return;
    }
    if (!isAuthenticated) {
      setLoading(false);
      return;
    }
    load().catch(() => {});
  }, [authLoading, isAuthenticated, load]);

  const goOnline = async () => {
    setToggling(true);
    setError(null);
    try {
      const result = await updateAvailability(true);
      if (!result.ok) {
        setError(result.error.message);
        return;
      }
      setAvailability(result.data);
    } finally {
      setToggling(false);
    }
  };

  const goOffline = async (choice: OfflineReasonChoice) => {
    setReasonModalOpen(false);
    setToggling(true);
    setError(null);
    try {
      const result = await updateAvailability(false, offlineReasonCode(choice));
      if (!result.ok) {
        setError(result.error.message);
        return;
      }
      setAvailability(result.data);
    } finally {
      setToggling(false);
    }
  };

  const onToggleCalls = (next: boolean) => {
    if (next) {
      goOnline().catch(() => {});
      return;
    }
    setReasonModalOpen(true);
  };

  const onToggleShareLocation = async (next: boolean) => {
    setError(null);
    if (!next) {
      shareDesiredRef.current = false;
      setShareLocation(false);
      stopPings('Location off');
      return;
    }

    const permission = await requestLocationPermission();
    if (permission !== 'granted') {
      setError('Location permission is required to share live location.');
      shareDesiredRef.current = false;
      setShareLocation(false);
      stopPings('Location off');
      return;
    }

    shareDesiredRef.current = true;
    setShareLocation(true);
    if (AppState.currentState === 'active') {
      startPings();
    } else {
      setLocationActive(false);
      setLocationMessage('Location inactive');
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
  const isMobile = Boolean(snapshot?.profile?.is_mobile);
  const isPremium = Boolean(snapshot?.profile?.is_premium);
  const hasActiveBoost = activePromotions.length > 0;
  const boostExpiresLabel = hasActiveBoost
    ? (() => {
        const ends = activePromotions[0]?.ends_at;
        if (!ends) {
          return null;
        }
        try {
          return new Date(ends).toLocaleDateString();
        } catch {
          return ends;
        }
      })()
    : null;

  return (
    <SafeAreaView
      style={{flex: 1, backgroundColor: colors.surface}}
      testID="screen-ProviderHome">
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.titleRow}>
          <Text
            style={[
              styles.title,
              {
                color: colors.textPrimary,
                fontSize: tokens.typography.sizeXl,
                marginBottom: 0,
              },
            ]}>
            Provider Home
          </Text>
          <View style={styles.badgeRow}>
            {isPremium ? <PremiumBadge /> : null}
            {hasActiveBoost ? (
              <View
                style={styles.boostBadge}
                testID="active-promotion-badge"
                accessibilityRole="text"
                accessibilityLabel="Active profile boost">
                <Text style={styles.boostBadgeText}>Boosted</Text>
              </View>
            ) : null}
          </View>
        </View>

        {(() => {
          const deadline = snapshot?.profile?.recovery_email_required_by;
          if (!deadline) {
            return null;
          }
          const ms = Date.parse(deadline) - Date.now();
          const daysLeft = Math.max(0, Math.ceil(ms / (24 * 60 * 60 * 1000)));
          return (
            <View
              style={[
                styles.emailBanner,
                {
                  backgroundColor: colors.surfaceMuted,
                  borderColor: colors.warning,
                },
              ]}
              testID="recovery-email-deadline-banner">
              <Text style={{color: colors.textPrimary, fontWeight: '700'}}>
                Verify your email within {daysLeft} day
                {daysLeft === 1 ? '' : 's'} to keep your profile active.
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Verify Now"
                testID="recovery-email-verify-now"
                onPress={() => {
                  setEmailError(null);
                  setEmailVerifyOpen(true);
                }}
                style={{marginTop: 8}}>
                <Text style={{color: colors.brandDeepBlue, fontWeight: '800'}}>
                  Verify Now
                </Text>
              </Pressable>
              {emailVerifyOpen ? (
                <View style={{marginTop: 12, gap: 8}}>
                  <TextInput
                    testID="home-recovery-email"
                    autoCapitalize="none"
                    keyboardType="email-address"
                    value={emailDraft}
                    onChangeText={setEmailDraft}
                    placeholder="you@example.com"
                    placeholderTextColor={colors.textSecondary}
                    style={[
                      styles.emailInput,
                      {
                        borderColor: colors.border,
                        color: colors.textPrimary,
                        backgroundColor: colors.surface,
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
                        setEmailError(null);
                        try {
                          const sent = await requestProviderRecoveryEmail(
                            emailDraft.trim(),
                          );
                          if (!sent.ok) {
                            setEmailError(sent.error.message);
                            return;
                          }
                          setEmailSent(true);
                        } finally {
                          setEmailBusy(false);
                        }
                      })().catch(() => {});
                    }}
                    style={[
                      styles.btn,
                      {
                        backgroundColor: colors.brandDeepBlue,
                        minHeight: tokens.touch.minTouch,
                        opacity: emailBusy ? 0.7 : 1,
                      },
                    ]}>
                    <Text
                      style={{color: colors.textOnBrand, fontWeight: '700'}}>
                      {emailSent ? 'Resend code' : 'Send code'}
                    </Text>
                  </Pressable>
                  {emailSent ? (
                    <>
                      <TextInput
                        testID="home-recovery-email-code"
                        value={emailCode}
                        onChangeText={text =>
                          setEmailCode(text.replace(/\D/g, '').slice(0, 6))
                        }
                        keyboardType="number-pad"
                        maxLength={6}
                        placeholder="••••••"
                        placeholderTextColor={colors.textSecondary}
                        style={[
                          styles.emailInput,
                          {
                            borderColor: colors.border,
                            color: colors.textPrimary,
                            backgroundColor: colors.surface,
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
                            setEmailError(null);
                            try {
                              const verified =
                                await verifyProviderRecoveryEmail(emailCode);
                              if (!verified.ok) {
                                setEmailError(verified.error.message);
                                return;
                              }
                              const stepped =
                                await advanceProviderOnboardingStep(
                                  'recovery_email_verified',
                                );
                              if (!stepped.ok) {
                                setEmailError(stepped.error.message);
                                return;
                              }
                              setSnapshot(stepped.data);
                              setEmailVerifyOpen(false);
                              setEmailSent(false);
                              setEmailCode('');
                            } finally {
                              setEmailBusy(false);
                            }
                          })().catch(() => {});
                        }}
                        style={[
                          styles.btn,
                          {
                            backgroundColor: colors.brandDeepBlue,
                            minHeight: tokens.touch.minTouch,
                            opacity:
                              emailBusy || emailCode.length !== 6 ? 0.6 : 1,
                          },
                        ]}>
                        <Text
                          style={{
                            color: colors.textOnBrand,
                            fontWeight: '700',
                          }}>
                          Confirm
                        </Text>
                      </Pressable>
                    </>
                  ) : null}
                  {emailError ? (
                    <Text style={{color: colors.danger}}>{emailError}</Text>
                  ) : null}
                </View>
              ) : null}
            </View>
          );
        })()}

        {activeShares.length > 0 ? (
          <View style={{gap: 12, marginBottom: 20}} testID="active-shares-list">
            {activeShares.map(share => (
              <View
                key={share.token}
                style={[
                  styles.activeShareCard,
                  {
                    backgroundColor: '#E8FFF8',
                    borderColor: colors.brandCyan,
                  },
                ]}
                testID={`active-share-${share.token}`}>
                <Text
                  style={{
                    color: colors.brandDeepBlue,
                    fontWeight: '800',
                    fontSize: 18,
                  }}>
                  Customer is waiting for you
                </Text>
                <Text style={{color: colors.brandDeepBlue, marginTop: 6}}>
                  {share.customer_first_name} shared their location. Expires in{' '}
                  {Math.max(1, share.minutes_remaining)}m.
                </Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="View Location"
                  testID={`view-location-${share.token}`}
                  disabled={openingShareToken === share.token}
                  onPress={() => {
                    openCustomerLocation(share).catch(() => {});
                  }}
                  style={[
                    styles.btn,
                    {
                      marginTop: 12,
                      backgroundColor: colors.brandDeepBlue,
                      minHeight: tokens.touch.minTouch,
                      opacity: openingShareToken === share.token ? 0.7 : 1,
                    },
                  ]}>
                  <Text style={{color: colors.textOnBrand, fontWeight: '800'}}>
                    {openingShareToken === share.token
                      ? 'Opening…'
                      : 'View Location'}
                  </Text>
                </Pressable>
              </View>
            ))}
          </View>
        ) : null}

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
          <Text
            style={{color: colors.brandDeepBlue, marginTop: 8}}
            testID="availability-label">
            {availability?.label ||
              (accepting
                ? 'You are live and ready for calls.'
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
            onValueChange={onToggleCalls}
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

        {isMobile ? (
          <View
            style={[
              styles.gpsCard,
              {borderColor: colors.border, backgroundColor: colors.surfaceMuted},
            ]}
            testID="gps-status-row">
            <View style={styles.toggleRow}>
              <View style={{flex: 1}}>
                <Text
                  style={{
                    color: colors.textPrimary,
                    fontWeight: '700',
                    fontSize: 18,
                  }}>
                  Share Live Location
                </Text>
                <View style={styles.gpsStatus}>
                  <View
                    testID="gps-status-dot"
                    style={[
                      styles.dot,
                      {
                        backgroundColor: locationActive
                          ? colors.success
                          : '#9CA3AF',
                      },
                    ]}
                  />
                  <Text
                    testID="gps-status-label"
                    style={{color: colors.textSecondary}}>
                    {locationMessage}
                  </Text>
                </View>
              </View>
              <Switch
                testID="share-location-switch"
                accessibilityLabel="Share Live Location"
                value={shareLocation}
                onValueChange={value => {
                  onToggleShareLocation(value).catch(() => {});
                }}
                trackColor={{
                  false: colors.border,
                  true: colors.brandDeepBlue,
                }}
                thumbColor="#FFFFFF"
              />
            </View>
            <Text style={{color: colors.textSecondary, marginTop: 10, fontSize: 13}}>
              Location is only shared while Rodwork is open on your screen.
            </Text>
          </View>
        ) : null}

        {!isPremium ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Go Premium"
            testID="go-premium-card"
            onPress={() => navigation.navigate('Premium')}
            style={[
              styles.premiumCard,
              {
                borderColor: '#F5C518',
                backgroundColor: '#FFF8DB',
              },
            ]}>
            <Text style={{color: '#1A1400', fontWeight: '800', fontSize: 18}}>
              Go Premium
            </Text>
            <Text style={{color: '#5C4E00', marginTop: 6}}>
              Stand out with a Premium badge. See current pricing inside.
            </Text>
          </Pressable>
        ) : null}

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Boost Your Profile"
          testID="boost-profile-card"
          onPress={() => navigation.navigate('Promotion')}
          style={[
            styles.premiumCard,
            {
              borderColor: '#F97316',
              backgroundColor: '#FFF7ED',
              marginTop: !isPremium ? 12 : 24,
            },
          ]}>
          <Text style={{color: '#7C2D12', fontWeight: '800', fontSize: 18}}>
            Boost Your Profile
          </Text>
          <Text style={{color: '#9A3412', marginTop: 6}}>
            {hasActiveBoost && boostExpiresLabel
              ? `Active boost until ${boostExpiresLabel}. Tap to manage.`
              : 'Appear as Sponsored at the top of search. See current pricing inside.'}
          </Text>
        </Pressable>

        {error ? (
          <Text style={{color: colors.danger, marginTop: 12}}>{error}</Text>
        ) : null}
      </ScrollView>

      <OfflineReasonModal
        visible={reasonModalOpen}
        onCancel={() => setReasonModalOpen(false)}
        onSelect={choice => {
          goOffline(choice).catch(() => {});
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: {flex: 1, padding: 24, justifyContent: 'center'},
  content: {padding: 24, paddingBottom: 40},
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 16,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexShrink: 1,
  },
  boostBadge: {
    backgroundColor: '#F97316',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  boostBadgeText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 12,
  },
  title: {fontWeight: '700', marginBottom: 16},
  emailBanner: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
    marginBottom: 16,
  },
  emailInput: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    minHeight: 48,
  },
  statusCard: {
    borderWidth: 1,
    borderRadius: 20,
    padding: 24,
    marginBottom: 24,
  },
  premiumCard: {
    marginTop: 24,
    borderWidth: 1,
    borderRadius: 16,
    padding: 16,
  },
  activeShareCard: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 16,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  gpsCard: {
    marginTop: 24,
    borderWidth: 1,
    borderRadius: 16,
    padding: 16,
  },
  gpsStatus: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 8,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 999,
  },
  btn: {
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
});
