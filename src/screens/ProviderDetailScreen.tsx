import React from 'react';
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
import {useTheme} from '../theme/ThemeProvider';
import {formatDistanceKm, getBearerToken} from '../lib/api';
import type {DiscoverStackParamList} from '../navigation/types';

type Props = NativeStackScreenProps<DiscoverStackParamList, 'ProviderDetail'>;

/**
 * M9 will wire Call:
 * - POST /api/calls/authorize (with customer lat/lng)
 * - POST /api/calls/{authToken}/handoff → tel: URI → Linking.openURL
 * - deny → display provider_unavailable_label
 * - 422 location_required → reopen AreaPicker
 * Never log tokens or raw phone numbers.
 */
export function ProviderDetailScreen({navigation, route}: Props) {
  const {colors, tokens} = useTheme();
  const {provider} = route.params;
  const authenticated = Boolean(getBearerToken());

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
              {color: colors.textPrimary, fontSize: tokens.typography.sizeXl},
            ]}>
            {provider.display_name ?? 'Provider'}
          </Text>
          <Text style={{color: colors.textSecondary, marginBottom: 8}}>
            {formatDistanceKm(provider.approximate_distance_km)}
          </Text>
          <Text style={{color: colors.textPrimary, marginBottom: 16}}>
            {provider.availability_label}
          </Text>
          <Text style={[styles.about, {color: colors.textSecondary}]}>
            More about this provider coming soon
          </Text>

          {authenticated ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Call provider"
              onPress={() =>
                navigation.navigate('CallGate', {
                  providerName: provider.display_name ?? 'Provider',
                  providerId: provider.provider_id,
                })
              }
              style={[
                styles.callBtn,
                {
                  backgroundColor: colors.brandDeepBlue,
                  minHeight: tokens.touch.minTouch,
                },
              ]}>
              <Text
                style={{
                  color: colors.textOnBrand,
                  fontWeight: '700',
                  fontSize: 16,
                }}>
                Call
              </Text>
            </Pressable>
          ) : (
            <View
              style={[
                styles.loginBox,
                {
                  borderColor: colors.border,
                  backgroundColor: colors.surfaceMuted,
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
              <Text style={{color: colors.textSecondary}}>
                You&apos;ll be asked to verify your phone before calling. Coming
                in the next update.
              </Text>
            </View>
          )}

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Go back"
            onPress={() => navigation.goBack()}
            style={[styles.backBtn, {minHeight: tokens.touch.minTouch}]}>
            <Text style={{color: colors.brandDeepBlue, fontSize: 16}}>Back</Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: {flex: 1},
  flex: {flex: 1},
  scroll: {padding: 24},
  name: {fontWeight: '700', marginBottom: 4},
  about: {fontSize: 15, marginBottom: 24, lineHeight: 22},
  callBtn: {
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loginBox: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 16,
  },
  backBtn: {
    marginTop: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
