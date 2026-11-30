import React, {useCallback, useEffect, useState} from 'react';
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import type {BottomTabScreenProps} from '@react-navigation/bottom-tabs';
import {LocationRecoveryModal} from '../components/LocationRecoveryModal';
import {LocationShareLinkModal} from '../components/LocationShareLinkModal';
import {ReportModal} from '../components/ReportModal';
import {ReviewModal} from '../components/ReviewModal';
import {useAuth} from '../contexts/AuthContext';
import {createLocationShare, revokeLocationShare} from '../lib/api';
import {
  getCurrentLocation,
  isLocationError,
  loadCachedSearchLocation,
  requestLocationPermission,
  type LocationErrorCode,
} from '../lib/location';
import {
  attachLocationShareToRecentContact,
  clearLocationShareFromRecentContact,
  isLocationShareActive,
  loadRecentContacts,
  markRecentContactReviewed,
  type RecentContact,
} from '../lib/recentContacts';
import {trackingLinkForToken} from '../lib/locationShare';
import {showError} from '../lib/toast';
import {useTheme} from '../theme/ThemeProvider';
import type {RootTabParamList} from '../navigation/types';

type Props = Partial<BottomTabScreenProps<RootTabParamList, 'RecentContacts'>>;

const SHARE_DURATIONS = [15, 30, 60, 120] as const;
type ShareDuration = (typeof SHARE_DURATIONS)[number];

function formatViewedAt(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) {
    return '';
  }
  return d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function RecentContactsScreen({navigation}: Props = {}) {
  const {colors, tokens} = useTheme();
  const {isAuthenticated} = useAuth();
  const [rows, setRows] = useState<RecentContact[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [reviewTarget, setReviewTarget] = useState<RecentContact | null>(null);
  const [reportTarget, setReportTarget] = useState<RecentContact | null>(null);
  const [menuFor, setMenuFor] = useState<number | null>(null);
  const [revokingId, setRevokingId] = useState<number | null>(null);
  const [stopError, setStopError] = useState<string | null>(null);
  const [shareTarget, setShareTarget] = useState<RecentContact | null>(null);
  const [shareDuration, setShareDuration] = useState<ShareDuration>(30);
  const [shareBusy, setShareBusy] = useState(false);
  const [linkModal, setLinkModal] = useState<{
    providerName: string;
    link: string;
  } | null>(null);
  const [locationModal, setLocationModal] = useState<{
    code: LocationErrorCode;
    hasSavedArea: boolean;
  } | null>(null);

  const refresh = useCallback(() => {
    loadRecentContacts().then(list => {
      setRows(list);
      setLoaded(true);
    });
  }, []);

  useEffect(() => {
    refresh();
    const unsub = navigation?.addListener?.('focus', refresh);
    return () => {
      unsub?.();
    };
  }, [navigation, refresh]);

  const completeShareAt = async (
    target: RecentContact,
    lat: number,
    lng: number,
  ) => {
    const result = await createLocationShare({
      provider_id: target.providerId,
      duration_minutes: shareDuration,
      lat,
      lng,
    });
    if (!result.ok) {
      showError(result.error.message);
      return;
    }
    await attachLocationShareToRecentContact({
      providerId: target.providerId,
      token: result.data.share_token,
      expiresAt: result.data.expires_at,
    });
    const link = trackingLinkForToken(result.data.share_token);
    setLinkModal({providerName: target.name, link});
    setShareTarget(null);
    setLocationModal(null);
    refresh();
  };

  const onConfirmShare = async () => {
    if (!shareTarget) {
      return;
    }
    const target = shareTarget;
    setShareBusy(true);
    try {
      const permission = await requestLocationPermission();
      if (permission !== 'granted') {
        const cached = await loadCachedSearchLocation();
        setLocationModal({
          code: 'permission_denied',
          hasSavedArea: cached != null,
        });
        return;
      }
      try {
        const coords = await getCurrentLocation();
        await completeShareAt(target, coords.lat, coords.lng);
      } catch (err) {
        const cached = await loadCachedSearchLocation();
        const code: LocationErrorCode = isLocationError(err)
          ? err.code
          : 'unavailable';
        if (__DEV__ && isLocationError(err)) {
          // eslint-disable-next-line no-console
          console.log('[recent-share] location failed', {
            code: err.code,
            diagnostics: err.diagnostics,
          });
        }
        setLocationModal({
          code,
          hasSavedArea: cached != null,
        });
      }
    } finally {
      setShareBusy(false);
    }
  };

  const onUseSavedAreaForShare = async () => {
    if (!shareTarget) {
      return;
    }
    setShareBusy(true);
    try {
      const cached = await loadCachedSearchLocation();
      if (!cached) {
        showError('No saved area found. Try again or choose another option.');
        return;
      }
      await completeShareAt(shareTarget, cached.lat, cached.lng);
    } finally {
      setShareBusy(false);
    }
  };

  return (
    <SafeAreaView
      style={[styles.root, {backgroundColor: colors.surfaceMuted}]}
      edges={['top', 'left', 'right']}
      testID="screen-Recent Contacts">
      <Text style={[styles.subtitle, {color: colors.textSecondary}]}>
        Recently viewed providers
      </Text>
      {stopError ? (
        <Text
          style={{
            color: colors.danger,
            paddingHorizontal: 24,
            marginBottom: 8,
          }}>
          {stopError}
        </Text>
      ) : null}

      {loaded && rows.length === 0 ? (
        <View style={styles.empty} testID="recent-empty">
          <Text style={{color: colors.textPrimary, textAlign: 'center'}}>
            You haven&apos;t viewed any providers yet. Search to find an
            artisan.
          </Text>
        </View>
      ) : (
        <FlatList
          data={rows}
          keyExtractor={item => String(item.providerId)}
          contentContainerStyle={styles.list}
          ItemSeparatorComponent={() => <View style={{height: 10}} />}
          renderItem={({item}) => {
            const canReview =
              typeof item.contactReferenceId === 'number' && !item.reviewed;
            const sharing = isLocationShareActive(item);
            return (
              <View
                style={[
                  styles.card,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                    minHeight: tokens.touch.minTouch,
                    ...tokens.shadow.soft,
                  },
                ]}
                testID={`recent-${item.providerId}`}>
                <Text
                  style={{
                    color: colors.textPrimary,
                    fontWeight: '700',
                    fontSize: tokens.typography.sizeMd,
                  }}
                  numberOfLines={1}>
                  {item.name}
                </Text>
                <View style={styles.cardHeader}>
                  <Text
                    style={{
                      color: colors.textSecondary,
                      fontSize: 13,
                      flex: 1,
                    }}>
                    Viewed {formatViewedAt(item.lastViewedAt)}
                  </Text>
                  {isAuthenticated ? (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="More options"
                      testID={`recent-menu-${item.providerId}`}
                      onPress={() =>
                        setMenuFor(
                          menuFor === item.providerId ? null : item.providerId,
                        )
                      }
                      hitSlop={8}
                      style={styles.menuBtn}>
                      <Text
                        style={{
                          color: colors.textPrimary,
                          fontWeight: '800',
                          fontSize: 18,
                        }}>
                        ···
                      </Text>
                    </Pressable>
                  ) : null}
                </View>
                {menuFor === item.providerId ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Report Provider"
                    testID={`report-recent-${item.providerId}`}
                    onPress={() => {
                      setMenuFor(null);
                      setReportTarget(item);
                    }}
                    style={[
                      styles.reviewBtn,
                      {
                        borderColor: colors.border,
                        minHeight: tokens.touch.minTouch,
                      },
                    ]}>
                    <Text style={{color: colors.danger, fontWeight: '800'}}>
                      Report Provider
                    </Text>
                  </Pressable>
                ) : null}
                {sharing && item.locationShareToken ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Stop Sharing"
                    testID={`stop-share-${item.providerId}`}
                    disabled={revokingId === item.providerId}
                    onPress={() => {
                      const token = item.locationShareToken;
                      if (!token) {
                        return;
                      }
                      setStopError(null);
                      setRevokingId(item.providerId);
                      revokeLocationShare(token)
                        .then(async result => {
                          if (!result.ok) {
                            setStopError(result.error.message);
                            return;
                          }
                          await clearLocationShareFromRecentContact(
                            item.providerId,
                          );
                          refresh();
                        })
                        .finally(() => setRevokingId(null));
                    }}
                    style={[
                      styles.reviewBtn,
                      {
                        borderColor: colors.danger,
                        minHeight: tokens.touch.minTouch,
                      },
                    ]}>
                    <Text style={{color: colors.danger, fontWeight: '800'}}>
                      {revokingId === item.providerId
                        ? 'Stopping…'
                        : 'Stop Sharing'}
                    </Text>
                  </Pressable>
                ) : null}
                {isAuthenticated && !sharing ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Share Location"
                    testID={`share-location-${item.providerId}`}
                    onPress={() => {
                      setShareDuration(30);
                      setShareTarget(item);
                    }}
                    style={[
                      styles.reviewBtn,
                      {
                        borderColor: colors.brandDeepBlue,
                        minHeight: tokens.touch.minTouch,
                      },
                    ]}>
                    <Text
                      style={{color: colors.brandDeepBlue, fontWeight: '800'}}>
                      Share Location
                    </Text>
                  </Pressable>
                ) : null}
                {canReview ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Leave a Review"
                    testID={`leave-review-${item.providerId}`}
                    onPress={() => setReviewTarget(item)}
                    style={[
                      styles.reviewBtn,
                      {
                        borderColor: colors.brandDeepBlue,
                        minHeight: tokens.touch.minTouch,
                      },
                    ]}>
                    <Text
                      style={{color: colors.brandDeepBlue, fontWeight: '800'}}>
                      Leave a Review
                    </Text>
                  </Pressable>
                ) : null}
              </View>
            );
          }}
          ListEmptyComponent={
            !loaded ? (
              <Text style={{color: colors.textSecondary, padding: 16}}>
                Loading…
              </Text>
            ) : null
          }
        />
      )}

      {reviewTarget?.contactReferenceId != null ? (
        <ReviewModal
          visible
          providerId={reviewTarget.providerId}
          providerName={reviewTarget.name}
          contactReferenceId={reviewTarget.contactReferenceId}
          onClose={() => setReviewTarget(null)}
          onSubmitted={() => {
            markRecentContactReviewed(reviewTarget.providerId).catch(() => {});
            setReviewTarget(null);
            refresh();
          }}
        />
      ) : null}

      {reportTarget ? (
        <ReportModal
          visible
          providerId={reportTarget.providerId}
          providerName={reportTarget.name}
          onClose={() => setReportTarget(null)}
        />
      ) : null}

      <Modal
        visible={shareTarget != null}
        transparent
        animationType="fade"
        onRequestClose={() => setShareTarget(null)}>
        <View style={styles.modalBackdrop}>
          <View
            style={[styles.modalCard, {backgroundColor: colors.surface}]}
            testID="recent-share-duration-modal">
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
              Share a temporary pin with {shareTarget?.name ?? 'the provider'}.
            </Text>
            <View style={styles.durationRow}>
              {SHARE_DURATIONS.map(minutes => {
                const selected = shareDuration === minutes;
                return (
                  <Pressable
                    key={minutes}
                    accessibilityRole="button"
                    accessibilityLabel={`${minutes} minutes`}
                    testID={`recent-share-duration-${minutes}`}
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
              testID="recent-confirm-share"
              disabled={shareBusy}
              onPress={() => {
                onConfirmShare().catch(() => {});
              }}
              style={[
                styles.primaryBtn,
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
              onPress={() => setShareTarget(null)}
              style={[styles.cancelBtn, {minHeight: tokens.touch.minTouch}]}>
              <Text style={{color: colors.brandDeepBlue, fontWeight: '600'}}>
                Cancel
              </Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      <LocationShareLinkModal
        visible={linkModal != null}
        providerName={linkModal?.providerName ?? ''}
        shareLink={linkModal?.link ?? ''}
        testID="recent-share-link-modal"
        onDone={() => setLinkModal(null)}
      />

      <LocationRecoveryModal
        visible={locationModal != null}
        errorCode={locationModal?.code ?? 'unavailable'}
        busy={shareBusy}
        hasSavedArea={locationModal?.hasSavedArea ?? false}
        testID="recent-location-recovery"
        onTryAgain={() => {
          setLocationModal(null);
          onConfirmShare().catch(() => {});
        }}
        onUseSavedArea={() => {
          onUseSavedAreaForShare().catch(() => {});
        }}
        onCancel={() => setLocationModal(null)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: {flex: 1},
  subtitle: {
    paddingHorizontal: 24,
    marginBottom: 12,
    fontSize: 14,
  },
  list: {
    paddingHorizontal: 16,
    paddingBottom: 24,
  },
  card: {
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 14,
    gap: 4,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  menuBtn: {
    paddingHorizontal: 4,
    paddingVertical: 2,
  },
  reviewBtn: {
    marginTop: 10,
    borderWidth: 2,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  empty: {
    flex: 1,
    paddingHorizontal: 32,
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
    borderWidth: 2,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  primaryBtn: {
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
});
