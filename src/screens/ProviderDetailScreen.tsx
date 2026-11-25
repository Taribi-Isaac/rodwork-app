import React, {useEffect, useState} from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import {ReportModal} from '../components/ReportModal';
import {useAuth} from '../contexts/AuthContext';
import {useTheme} from '../theme/ThemeProvider';
import {formatDistanceKm} from '../lib/api';
import {recordRecentContact} from '../lib/recentContacts';
import type {DiscoverStackParamList} from '../navigation/types';

type Props = NativeStackScreenProps<DiscoverStackParamList, 'ProviderDetail'>;

/**
 * Provider detail + Call Now CTA.
 * Call auth / handoff lives on CallGate — do not alter that flow here.
 */
export function ProviderDetailScreen({navigation, route}: Props) {
  const {colors, tokens} = useTheme();
  const {isAuthenticated} = useAuth();
  const {provider} = route.params;
  const [reportOpen, setReportOpen] = useState(false);

  useEffect(() => {
    recordRecentContact({
      providerId: provider.provider_id,
      name: provider.display_name ?? 'Provider',
    }).catch(() => {});
  }, [provider.display_name, provider.provider_id]);

  const onCallPress = () => {
    if (isAuthenticated) {
      navigation.navigate('CallGate', {
        providerName: provider.display_name ?? 'Provider',
        providerId: provider.provider_id,
        approximate_distance_km: provider.approximate_distance_km,
        availability_label: provider.availability_label,
      });
      return;
    }
    // After login, return to ProviderDetail with the same provider;
    // user must tap Call again (no auto-dial).
    navigation.getParent()?.getParent()?.navigate('Auth', {
      screen: 'LoginPhone',
      params: {returnTo: {type: 'provider', provider}},
    });
  };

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
          <Text
            style={[
              styles.name,
              {
                color: colors.textPrimary,
                fontSize: tokens.typography.sizeXl,
                flexWrap: 'wrap',
              },
            ]}>
            {provider.display_name ?? 'Provider'}
          </Text>
          <View style={styles.distanceRow}>
            <Text style={styles.pin} accessible={false}>
              📍
            </Text>
            <Text style={{color: colors.textSecondary, marginBottom: 0}}>
              {formatDistanceKm(provider.approximate_distance_km)}
            </Text>
          </View>
          <View style={[styles.metaRow, {flexWrap: 'wrap'}]}>
            <Text
              style={{
                color: colors.textPrimary,
                flex: 1,
                flexWrap: 'wrap',
                minWidth: '50%',
              }}>
              {provider.availability_label}
            </Text>
            {provider.is_live_nearby ? (
              <View
                style={[styles.livePill, {backgroundColor: colors.brandCyan}]}
                accessibilityLabel="Live now">
                <Text
                  style={{
                    // Deep blue on cyan — WCAG AA contrast.
                    color: colors.brandDeepBlue,
                    fontWeight: '700',
                    fontSize: 12,
                  }}>
                  Live now
                </Text>
              </View>
            ) : null}
          </View>
          <Text
            style={[
              styles.about,
              {color: colors.textSecondary, flexWrap: 'wrap'},
            ]}>
            More about this provider coming soon
          </Text>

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
          providerName={provider.display_name ?? 'Provider'}
          onClose={() => setReportOpen(false)}
        />
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: {flex: 1},
  flex: {flex: 1},
  scroll: {padding: 24, paddingBottom: 16},
  name: {fontWeight: '700', marginBottom: 8},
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
    marginBottom: 16,
  },
  livePill: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  about: {fontSize: 15, marginBottom: 24, lineHeight: 24},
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
});
