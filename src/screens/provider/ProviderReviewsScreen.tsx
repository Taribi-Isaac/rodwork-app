import React, {useCallback, useEffect, useState} from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {
  fetchProviderReviews,
  getProviderOnboardingState,
  respondToReview,
  startProviderOnboarding,
  type ReviewPayload,
} from '../../lib/api';
import {useTheme} from '../../theme/ThemeProvider';

export function ProviderReviewsScreen() {
  const {colors, tokens} = useTheme();
  const [reviews, setReviews] = useState<ReviewPayload[]>([]);
  const [average, setAverage] = useState<number | null>(null);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [replyFor, setReplyFor] = useState<number | null>(null);
  const [replyText, setReplyText] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      let state = await getProviderOnboardingState();
      if (!state.ok) {
        state = await startProviderOnboarding();
      }
      if (!state.ok || !state.data.profile?.id) {
        setError(state.ok ? 'Start onboarding first.' : state.error.message);
        setReviews([]);
        return;
      }
      const listed = await fetchProviderReviews(state.data.profile.id);
      if (!listed.ok) {
        setError(listed.error.message);
        setReviews([]);
        return;
      }
      setReviews(listed.data.data);
      setAverage(listed.data.average_rating);
      setTotal(listed.data.total);
    } catch {
      setError('Could not load reviews.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load().catch(() => {});
  }, [load]);

  const onSendReply = async (reviewId: number) => {
    const text = replyText.trim();
    if (!text) {
      return;
    }
    setSaving(true);
    const result = await respondToReview(reviewId, text);
    setSaving(false);
    if (!result.ok) {
      setError(result.error.message);
      return;
    }
    setReplyFor(null);
    setReplyText('');
    await load();
  };

  if (loading) {
    return (
      <SafeAreaView
        style={[styles.center, {backgroundColor: colors.surface}]}
        testID="screen-ProviderReviews">
        <ActivityIndicator color={colors.brandDeepBlue} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView
      style={{flex: 1, backgroundColor: colors.surface}}
      testID="screen-ProviderReviews">
      <View style={styles.header}>
        <Text
          style={{
            color: colors.textPrimary,
            fontSize: tokens.typography.sizeXl,
            fontWeight: '800',
          }}>
          Reviews
        </Text>
        <Text style={{color: colors.textSecondary, marginTop: 4}}>
          {total === 0
            ? 'No reviews yet'
            : `${average?.toFixed(1) ?? '—'} average · ${total} review${total === 1 ? '' : 's'}`}
        </Text>
        {error ? (
          <Text style={{color: colors.danger, marginTop: 8}}>{error}</Text>
        ) : null}
      </View>

      <FlatList
        data={reviews}
        keyExtractor={item => String(item.id)}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <Text style={{color: colors.textSecondary, padding: 16}}>
            When customers leave feedback after a call, it will show here.
          </Text>
        }
        renderItem={({item}) => (
          <View
            style={[
              styles.card,
              {borderColor: colors.border, backgroundColor: colors.surfaceMuted},
            ]}
            testID={`provider-review-${item.id}`}>
            <Text style={{color: colors.brandDeepBlue, fontSize: 18}}>
              {'★'.repeat(item.rating)}
              {'☆'.repeat(Math.max(0, 5 - item.rating))}
            </Text>
            <Text style={{color: colors.textSecondary, marginTop: 4}}>
              {item.customer_name_masked}
            </Text>
            {item.text ? (
              <Text style={{color: colors.textPrimary, marginTop: 8}}>
                {item.text}
              </Text>
            ) : null}
            {item.provider_response ? (
              <View
                style={[
                  styles.responseBox,
                  {borderColor: colors.border, backgroundColor: colors.surface},
                ]}>
                <Text style={{color: colors.textSecondary, fontWeight: '700'}}>
                  Your reply
                </Text>
                <Text style={{color: colors.textPrimary, marginTop: 4}}>
                  {item.provider_response}
                </Text>
              </View>
            ) : replyFor === item.id ? (
              <View style={{marginTop: 12}}>
                <TextInput
                  testID={`reply-input-${item.id}`}
                  value={replyText}
                  onChangeText={setReplyText}
                  placeholder="Write a short thank-you"
                  placeholderTextColor={colors.textSecondary}
                  multiline
                  style={[
                    styles.input,
                    {
                      borderColor: colors.border,
                      color: colors.textPrimary,
                      backgroundColor: colors.surface,
                      minHeight: 72,
                    },
                  ]}
                />
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Send reply"
                  disabled={saving}
                  onPress={() => {
                    onSendReply(item.id).catch(() => {});
                  }}
                  style={[
                    styles.replyBtn,
                    {
                      backgroundColor: colors.brandDeepBlue,
                      minHeight: tokens.touch.minTouch,
                      opacity: saving ? 0.6 : 1,
                    },
                  ]}>
                  <Text style={{color: colors.textOnBrand, fontWeight: '800'}}>
                    Send reply
                  </Text>
                </Pressable>
              </View>
            ) : (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Reply"
                testID={`reply-review-${item.id}`}
                onPress={() => {
                  setReplyFor(item.id);
                  setReplyText('');
                }}
                style={[
                  styles.replyBtn,
                  {
                    borderColor: colors.brandDeepBlue,
                    borderWidth: 2,
                    backgroundColor: colors.surface,
                    minHeight: tokens.touch.minTouch,
                    marginTop: 12,
                  },
                ]}>
                <Text style={{color: colors.brandDeepBlue, fontWeight: '800'}}>
                  Reply
                </Text>
              </Pressable>
            )}
          </View>
        )}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  center: {flex: 1, alignItems: 'center', justifyContent: 'center'},
  header: {paddingHorizontal: 24, paddingTop: 16, paddingBottom: 8},
  list: {padding: 16, paddingBottom: 40},
  card: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
    marginBottom: 12,
  },
  responseBox: {
    marginTop: 12,
    borderWidth: 1,
    borderRadius: 10,
    padding: 10,
  },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 10,
    textAlignVertical: 'top',
    marginBottom: 8,
  },
  replyBtn: {
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
