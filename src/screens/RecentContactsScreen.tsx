import React, {useCallback, useEffect, useState} from 'react';
import {FlatList, Pressable, StyleSheet, Text, View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import type {BottomTabScreenProps} from '@react-navigation/bottom-tabs';
import {ReportModal} from '../components/ReportModal';
import {ReviewModal} from '../components/ReviewModal';
import {useAuth} from '../contexts/AuthContext';
import {revokeLocationShare} from '../lib/api';
import {
  clearLocationShareFromRecentContact,
  isLocationShareActive,
  loadRecentContacts,
  markRecentContactReviewed,
  type RecentContact,
} from '../lib/recentContacts';
import {useTheme} from '../theme/ThemeProvider';
import type {RootTabParamList} from '../navigation/types';

type Props = Partial<BottomTabScreenProps<RootTabParamList, 'RecentContacts'>>;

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

  return (
    <SafeAreaView
      style={[styles.root, {backgroundColor: colors.surfaceMuted}]}
      edges={['top', 'left', 'right']}
      testID="screen-Recent Contacts">
      <Text
        style={[
          styles.title,
          {color: colors.textPrimary, fontSize: tokens.typography.sizeXl},
        ]}>
        Recent Contacts
      </Text>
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
                  <Text style={{color: colors.textSecondary, fontSize: 13, flex: 1}}>
                    Viewed {formatViewedAt(item.lastViewedAt)}
                  </Text>
                  {isAuthenticated ? (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="More options"
                      testID={`recent-menu-${item.providerId}`}
                      onPress={() =>
                        setMenuFor(menuFor === item.providerId ? null : item.providerId)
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
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: {flex: 1},
  title: {
    fontWeight: '700',
    paddingHorizontal: 24,
    paddingTop: 16,
  },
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
});
