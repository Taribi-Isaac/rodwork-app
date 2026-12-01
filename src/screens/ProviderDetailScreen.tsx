import React, {useEffect, useMemo, useRef, useState} from 'react';
import {
  ActivityIndicator,
  AppState,
  type AppStateStatus,
  Image,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import {AreaPickerModal} from '../components/AreaPickerModal';
import {CallConfirmationSheet} from '../components/CallConfirmationSheet';
import {LocationShareLinkModal} from '../components/LocationShareLinkModal';
import {ReportModal} from '../components/ReportModal';
import {useAuth} from '../contexts/AuthContext';
import {useLocationContext} from '../contexts/LocationContext';
import {useCallAuthorisation} from '../hooks/useCallAuthorisation';
import {useTheme} from '../theme/ThemeProvider';
import {
  createLocationShare,
  fetchPublicProvider,
  formatDistanceKm,
  reportHandoffOutcome,
  type PublicProviderDetail,
} from '../lib/api';
import {detectOutcome} from '../lib/handoffOutcome';
import {normalizeTelUri} from './CallGateScreen';
import {type SearchLocation} from '../lib/location';
import {trackingLinkForToken} from '../lib/locationShare';
import {savePendingReview} from '../lib/pendingReview';
import {
  attachLocationShareToRecentContact,
  recordRecentContact,
} from '../lib/recentContacts';
import {showError} from '../lib/toast';
import {PremiumBadge} from '../components/PremiumBadge';
import {ProviderAvatar} from '../components/ProviderAvatar';
import type {DiscoverStackParamList} from '../navigation/types';

type Props = NativeStackScreenProps<DiscoverStackParamList, 'ProviderDetail'>;

const SHARE_DURATIONS = [15, 30, 60, 120] as const;
type ShareDuration = (typeof SHARE_DURATIONS)[number];

function starLabel(rating: number | null | undefined): string {
  if (rating == null || Number.isNaN(rating)) {
    return 'No ratings yet';
  }
  const full = Math.round(rating);
  const stars = '★'.repeat(Math.max(0, Math.min(5, full))).padEnd(5, '☆');
  return `${stars} ${rating.toFixed(1)}`;
}

/**
 * Provider detail + Call confirmation sheet (M28.2).
 * Deep-link / shared URL call flow remains on CallGate.
 */
export function ProviderDetailScreen({navigation, route}: Props) {
  const {colors, tokens} = useTheme();
  const {isAuthenticated} = useAuth();
  const {setLocation: setSharedLocation, location: sharedLocation} =
    useLocationContext();
  const {confirmCall, isProcessing} = useCallAuthorisation();
  const {provider, service_category_id: serviceCategoryId} = route.params;
  const [reportOpen, setReportOpen] = useState(false);
  const [detail, setDetail] = useState<PublicProviderDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [viewerUrl, setViewerUrl] = useState<string | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [denyOpen, setDenyOpen] = useState(false);
  const [denyLabel, setDenyLabel] = useState<string | null>(null);
  const [denyReason, setDenyReason] = useState<string | null>(null);
  const [shareOfferOpen, setShareOfferOpen] = useState(false);
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [linkModalOpen, setLinkModalOpen] = useState(false);
  const [shareDuration, setShareDuration] = useState<ShareDuration>(30);
  const [shareBusy, setShareBusy] = useState(false);
  const [shareLink, setShareLink] = useState<string | null>(null);
  const awaitShareReturnRef = useRef(false);

  useEffect(() => {
    recordRecentContact({
      providerId: provider.provider_id,
      name: provider.display_name ?? 'Provider',
    }).catch(() => {});
  }, [provider.display_name, provider.provider_id]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setLoadError(null);
      const result = await fetchPublicProvider(provider.provider_id);
      if (cancelled) {
        return;
      }
      if (!result.ok) {
        setLoadError(result.error.message);
        setDetail(null);
        setLoading(false);
        return;
      }
      setDetail(result.data.provider);
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [provider.provider_id]);

  useEffect(() => {
    const onChange = (next: AppStateStatus) => {
      if (next === 'active' && awaitShareReturnRef.current) {
        awaitShareReturnRef.current = false;
        setShareOfferOpen(true);
      }
    };
    const sub = AppState.addEventListener('change', onChange);
    return () => sub.remove();
  }, []);

  const displayName = detail?.display_name ?? provider.display_name ?? 'Provider';
  const availability =
    detail?.availability_label ?? provider.availability_label ?? 'Availability unknown';

  const onCallPress = () => {
    if (isAuthenticated) {
      setSheetOpen(true);
      return;
    }
    // After login, return to ProviderDetail with the same provider;
    // user must tap Call again (no auto-dial).
    navigation.getParent()?.getParent()?.navigate('Auth', {
      screen: 'LoginPhone',
      params: {returnTo: {type: 'provider', provider}},
    });
  };

  const onConfirmCall = async () => {
    const result = await confirmCall(
      provider.provider_id,
      displayName,
      provider.approximate_distance_km,
      availability,
      serviceCategoryId ?? null,
      null,
    );

    if ('need_location' in result && result.need_location) {
      setSheetOpen(false);
      setPickerOpen(true);
      return;
    }
    if ('deny' in result && result.deny) {
      setSheetOpen(false);
      setDenyReason(result.reason);
      setDenyLabel(result.label);
      setDenyOpen(true);
      return;
    }
    if ('error' in result && result.error) {
      setSheetOpen(false);
      if (result.code === 'unauthenticated') {
        navigation.getParent()?.getParent()?.navigate('Auth', {
          screen: 'LoginPhone',
          params: {returnTo: {type: 'provider', provider}},
        });
        return;
      }
      showError(result.message);
      return;
    }
    if (!result.ok) {
      setSheetOpen(false);
      return;
    }

    const url = normalizeTelUri(result.tel_uri);
    try {
      const supported = await Linking.canOpenURL(url);
      if (supported) {
        await Linking.openURL(url);
      } else {
        setSheetOpen(false);
        showError("Couldn't open the dialer. Please try again.");
        return;
      }
    } catch {
      setSheetOpen(false);
      showError("Couldn't open the dialer. Please try again.");
      return;
    }

    reportHandoffOutcome(result.handoff_token, 'unknown');
    detectOutcome(result.handoff_token).catch(() => {});
    savePendingReview({
      providerId: provider.provider_id,
      providerName: displayName,
      contactReferenceId: result.contact_reference_id,
    }).catch(() => {});
    recordRecentContact({
      providerId: provider.provider_id,
      name: displayName,
      contactReferenceId: result.contact_reference_id,
      reviewed: false,
    }).catch(() => {});

    setSheetOpen(false);
    awaitShareReturnRef.current = true;
  };

  const onShareLocation = async () => {
    const loc = sharedLocation;
    if (!loc) {
      setShareOfferOpen(false);
      setPickerOpen(true);
      return;
    }
    setShareBusy(true);
    try {
      const created = await createLocationShare({
        provider_id: provider.provider_id,
        duration_minutes: shareDuration,
        lat: loc.lat,
        lng: loc.lng,
      });
      if (!created.ok) {
        showError(created.error.message);
        return;
      }
      const link = trackingLinkForToken(created.data.share_token);
      setShareLink(link);
      await attachLocationShareToRecentContact({
        providerId: provider.provider_id,
        token: created.data.share_token,
        expiresAt: created.data.expires_at,
      });
      setShareModalOpen(false);
      setShareOfferOpen(false);
      setLinkModalOpen(true);
    } finally {
      setShareBusy(false);
    }
  };

  const onAreaSelected = async (selected: {
    lat: number;
    lng: number;
    areaLabel: string;
  }) => {
    const loc: SearchLocation = {
      lat: selected.lat,
      lng: selected.lng,
      source: 'manual',
      areaLabel: selected.areaLabel,
    };
    await setSharedLocation(loc);
    setPickerOpen(false);
    setSheetOpen(true);
  };

  const topReviews = useMemo(
    () => (detail?.recent_reviews ?? []).slice(0, 3),
    [detail?.recent_reviews],
  );

  return (
    <SafeAreaView
      style={[styles.root, {backgroundColor: colors.surface}]}
      edges={['left', 'right', 'bottom']}
      testID="screen-ProviderDetail">
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag">
          <View style={styles.hero}>
            <View style={styles.nameRow}>
              <ProviderAvatar
                name={displayName}
                photoUrl={
                  detail?.profile_photo_url ?? provider.profile_photo_url
                }
                size={56}
                testID="detail-avatar"
              />
              <Text
                style={[
                  styles.name,
                  {
                    color: colors.textPrimary,
                    fontSize: tokens.typography.sizeXl,
                    flexShrink: 1,
                  },
                ]}>
                {displayName}
              </Text>
              {detail?.is_premium || provider.is_premium ? (
                <PremiumBadge />
              ) : null}
            </View>
            <Text
              style={[styles.stars, {color: colors.brandDeepBlue}]}
              accessibilityLabel={starLabel(detail?.average_rating)}>
              {starLabel(detail?.average_rating)}
              {detail != null && detail.total_reviews > 0
                ? ` · ${detail.total_reviews} review${detail.total_reviews === 1 ? '' : 's'}`
                : ''}
            </Text>
            <View style={styles.distanceRow}>
              <Text style={styles.pin} accessible={false}>
                📍
              </Text>
              <Text style={{color: colors.textSecondary}}>
                {formatDistanceKm(provider.approximate_distance_km)}
              </Text>
            </View>
            <View style={[styles.metaRow, {flexWrap: 'wrap'}]}>
              <View
                style={[
                  styles.badge,
                  {backgroundColor: colors.surfaceMuted, borderColor: colors.border},
                ]}>
                <Text style={{color: colors.textPrimary, fontWeight: '600'}}>
                  {availability}
                </Text>
              </View>
              {provider.is_live_nearby ? (
                <View
                  style={[styles.livePill, {backgroundColor: colors.brandCyan}]}
                  accessibilityLabel="Live now">
                  <Text
                    style={{
                      color: colors.brandDeepBlue,
                      fontWeight: '700',
                      fontSize: 12,
                    }}>
                    Live now
                  </Text>
                </View>
              ) : null}
              {detail?.is_mobile ? (
                <View
                  style={[
                    styles.badge,
                    {backgroundColor: colors.brandCyan + '33', borderColor: colors.brandCyan},
                  ]}>
                  <Text style={{color: colors.brandDeepBlue, fontWeight: '600'}}>
                    Mobile
                  </Text>
                </View>
              ) : null}
            </View>
            {detail?.coverage_summary?.label ? (
              <Text style={{color: colors.textSecondary, marginTop: 8}}>
                {detail.coverage_summary.label}
              </Text>
            ) : null}
          </View>

          {loading ? (
            <ActivityIndicator
              testID="provider-detail-loading"
              color={colors.brandDeepBlue}
              style={{marginVertical: 24}}
            />
          ) : null}

          {loadError ? (
            <Text style={{color: colors.danger, marginBottom: 16}}>{loadError}</Text>
          ) : null}

          <View style={styles.section}>
            <Text style={[styles.sectionTitle, {color: colors.textPrimary}]}>
              Services
            </Text>
            {detail == null && loading ? (
              <Text style={{color: colors.textSecondary}}>Loading services…</Text>
            ) : (detail?.services?.length ?? 0) === 0 ? (
              <Text style={{color: colors.textSecondary}}>
                Service categories will appear here when listed.
              </Text>
            ) : (
              <View style={styles.chips}>
                {detail!.services.map(service => (
                  <View
                    key={service.id}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: colors.surfaceMuted,
                        borderColor: colors.border,
                      },
                    ]}>
                    <Text style={{color: colors.textPrimary, fontWeight: '600'}}>
                      {service.name}
                    </Text>
                  </View>
                ))}
              </View>
            )}
          </View>

          {(detail?.portfolio_image_urls?.length ?? 0) > 0 ? (
            <View style={styles.section} testID="provider-portfolio-section">
              <Text style={[styles.sectionTitle, {color: colors.textPrimary}]}>
                Portfolio ({detail!.portfolio_image_urls!.length})
              </Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.portfolioRow}>
                {detail!.portfolio_image_urls!.map((url, index) => (
                  <Pressable
                    key={`${url}-${index}`}
                    accessibilityRole="button"
                    accessibilityLabel={`Portfolio photo ${index + 1}`}
                    testID={`portfolio-thumb-${index}`}
                    onPress={() => setViewerUrl(url)}
                    style={[
                      styles.portfolioThumb,
                      {borderColor: colors.border},
                    ]}>
                    <Image source={{uri: url}} style={styles.portfolioImage} />
                  </Pressable>
                ))}
              </ScrollView>
            </View>
          ) : null}

          <View style={styles.section}>
            <Text style={[styles.sectionTitle, {color: colors.textPrimary}]}>
              Reviews
            </Text>
            {topReviews.length === 0 ? (
              <Text style={{color: colors.textSecondary}}>
                No reviews yet for this provider.
              </Text>
            ) : (
              topReviews.map(review => (
                <View
                  key={review.id}
                  style={[
                    styles.reviewCard,
                    {
                      borderColor: colors.border,
                      backgroundColor: colors.surfaceMuted,
                    },
                  ]}>
                  <Text style={{color: colors.brandDeepBlue, fontWeight: '700'}}>
                    {starLabel(review.rating)}
                  </Text>
                  <Text style={{color: colors.textSecondary, marginTop: 4}}>
                    {review.customer_name_masked}
                  </Text>
                  {review.text ? (
                    <Text
                      style={{
                        color: colors.textPrimary,
                        marginTop: 8,
                        lineHeight: 22,
                      }}>
                      {review.text}
                    </Text>
                  ) : null}
                </View>
              ))
            )}
          </View>

          {isAuthenticated ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Report Provider"
              testID="report-provider"
              onPress={() => setReportOpen(true)}
              style={[
                styles.reportBtn,
                {
                  borderColor: colors.border,
                  minHeight: tokens.touch.minTouch,
                },
              ]}>
              <Text style={{color: colors.danger, fontWeight: '700'}}>
                Report Provider
              </Text>
            </Pressable>
          ) : null}

          {!isAuthenticated ? (
            <View
              style={[
                styles.loginBox,
                {
                  borderColor: colors.border,
                  backgroundColor: colors.surfaceMuted,
                  ...tokens.shadow.soft,
                },
              ]}
              testID="login-to-call">
              <Text
                style={{
                  color: colors.textPrimary,
                  fontWeight: '700',
                  fontSize: 16,
                  marginBottom: 8,
                }}>
                Login to call
              </Text>
              <Text style={{color: colors.textSecondary, marginBottom: 12}}>
                Verify your phone with a one-time code, then return here and tap
                Call.
              </Text>
            </View>
          ) : null}

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Go back"
            onPress={() => navigation.goBack()}
            hitSlop={12}
            style={[
              styles.backBtn,
              {
                minHeight: tokens.touch.minTouch,
                minWidth: tokens.touch.minTouch,
              },
            ]}>
            <Text style={{color: colors.brandDeepBlue, fontSize: 16}}>Back</Text>
          </Pressable>
        </ScrollView>

        <View
          style={[
            styles.callBar,
            {
              backgroundColor: colors.surface,
              borderTopColor: colors.border,
            },
          ]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={
              isAuthenticated ? 'Call provider.' : 'Login to call'
            }
            onPress={onCallPress}
            style={[
              styles.callBtn,
              {
                backgroundColor: tokens.gradients.primaryButton.solid,
                minHeight: Math.max(56, tokens.touch.minTouch),
                ...tokens.shadow.elevated,
              },
            ]}
            testID="provider-call-now">
            <Text
              style={{
                color: colors.textOnBrand,
                fontWeight: '700',
                fontSize: 18,
              }}>
              {isAuthenticated ? 'Call Now' : 'Login to call'}
            </Text>
          </Pressable>
        </View>

        <ReportModal
          visible={reportOpen}
          providerId={provider.provider_id}
          providerName={displayName}
          onClose={() => setReportOpen(false)}
        />

        <Modal
          visible={viewerUrl != null}
          transparent
          animationType="fade"
          onRequestClose={() => setViewerUrl(null)}>
          <Pressable
            style={styles.viewerBackdrop}
            accessibilityRole="button"
            accessibilityLabel="Close photo"
            testID="portfolio-viewer-close"
            onPress={() => setViewerUrl(null)}>
            {viewerUrl ? (
              <Image
                source={{uri: viewerUrl}}
                style={styles.viewerImage}
                resizeMode="contain"
                testID="portfolio-viewer-image"
              />
            ) : null}
          </Pressable>
        </Modal>

        <CallConfirmationSheet
          visible={sheetOpen}
          provider={{
            name: displayName,
            distance: provider.approximate_distance_km,
            availability,
          }}
          serviceCategoryId={serviceCategoryId}
          isProcessing={isProcessing}
          onCancel={() => setSheetOpen(false)}
          onConfirm={() => {
            onConfirmCall().catch(() => {});
          }}
        />

        <AreaPickerModal
          visible={pickerOpen}
          onClose={() => setPickerOpen(false)}
          onSelect={onAreaSelected}
        />

        <Modal
          visible={denyOpen}
          transparent
          animationType="fade"
          onRequestClose={() => setDenyOpen(false)}>
          <View style={styles.modalBackdrop}>
            <View
              style={[styles.modalCard, {backgroundColor: colors.surface}]}
              testID={
                denyReason === 'service_category_mismatch'
                  ? 'detail-service-mismatch-modal'
                  : 'detail-deny-modal'
              }>
              <Text
                style={{
                  color: colors.textPrimary,
                  fontWeight: '700',
                  fontSize: 18,
                  marginBottom: 8,
                }}>
                {denyReason === 'service_category_mismatch'
                  ? 'Service not offered'
                  : 'Provider unavailable'}
              </Text>
              <Text style={{color: colors.textSecondary, marginBottom: 16}}>
                {denyLabel}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close"
                onPress={() => setDenyOpen(false)}
                style={[
                  styles.callBtn,
                  {
                    backgroundColor: colors.brandDeepBlue,
                    minHeight: tokens.touch.minTouch,
                  },
                ]}>
                <Text style={{color: colors.textOnBrand, fontWeight: '700'}}>
                  Close
                </Text>
              </Pressable>
            </View>
          </View>
        </Modal>

        <Modal
          visible={shareOfferOpen}
          transparent
          animationType="fade"
          onRequestClose={() => setShareOfferOpen(false)}>
          <View style={styles.modalBackdrop}>
            <View
              style={[styles.modalCard, {backgroundColor: colors.surface}]}
              testID="detail-share-offer">
              <Text
                style={{
                  color: colors.textPrimary,
                  fontWeight: '800',
                  fontSize: 18,
                  marginBottom: 8,
                }}>
                Need the provider to find you?
              </Text>
              <Text style={{color: colors.textSecondary, marginBottom: 16}}>
                Share a temporary location pin with {displayName}.
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Share Location"
                testID="detail-share-location"
                onPress={() => {
                  setShareOfferOpen(false);
                  setShareModalOpen(true);
                }}
                style={[
                  styles.callBtn,
                  {
                    backgroundColor: colors.brandDeepBlue,
                    minHeight: tokens.touch.minTouch,
                    marginBottom: 8,
                  },
                ]}>
                <Text style={{color: colors.textOnBrand, fontWeight: '800'}}>
                  Share Location
                </Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="No thanks"
                onPress={() => setShareOfferOpen(false)}
                style={{minHeight: tokens.touch.minTouch, alignItems: 'center'}}>
                <Text style={{color: colors.brandDeepBlue, fontWeight: '600'}}>
                  No thanks
                </Text>
              </Pressable>
            </View>
          </View>
        </Modal>

        <Modal
          visible={shareModalOpen}
          transparent
          animationType="fade"
          onRequestClose={() => setShareModalOpen(false)}>
          <View style={styles.modalBackdrop}>
            <View
              style={[styles.modalCard, {backgroundColor: colors.surface}]}
              testID="detail-share-modal">
              <Text
                style={{
                  color: colors.textPrimary,
                  fontWeight: '800',
                  fontSize: 18,
                  marginBottom: 8,
                }}>
                How long should we share?
              </Text>
              <View style={styles.durationRow}>
                {SHARE_DURATIONS.map(minutes => {
                  const selected = shareDuration === minutes;
                  return (
                    <Pressable
                      key={minutes}
                      accessibilityRole="button"
                      accessibilityLabel={`${minutes} minutes`}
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
            </View>
          </View>
        </Modal>

        <LocationShareLinkModal
          visible={linkModalOpen && Boolean(shareLink)}
          providerName={displayName}
          shareLink={shareLink ?? ''}
          testID="detail-share-link-modal"
          onDone={() => setLinkModalOpen(false)}
        />
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: {flex: 1},
  flex: {flex: 1},
  scroll: {padding: 24, paddingBottom: 16},
  hero: {marginBottom: 20},
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flexWrap: 'wrap',
    marginBottom: 8,
  },
  name: {fontWeight: '700'},
  stars: {fontWeight: '700', marginBottom: 8, fontSize: 15},
  distanceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 8,
  },
  pin: {fontSize: 13},
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  badge: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  livePill: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  section: {marginBottom: 24},
  sectionTitle: {fontSize: 18, fontWeight: '700', marginBottom: 12},
  chips: {flexDirection: 'row', flexWrap: 'wrap', gap: 8},
  chip: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  portfolioRow: {gap: 10, paddingRight: 8},
  portfolioThumb: {
    width: 112,
    height: 112,
    borderRadius: 12,
    borderWidth: 1,
    overflow: 'hidden',
  },
  portfolioImage: {width: '100%', height: '100%'},
  viewerBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.92)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },
  viewerImage: {width: '100%', height: '80%'},
  reviewCard: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
  },
  reportBtn: {
    borderWidth: 1,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  callBar: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: Platform.OS === 'ios' ? 8 : 16,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  callBtn: {
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loginBox: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 16,
    marginBottom: 8,
  },
  backBtn: {
    marginTop: 8,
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
