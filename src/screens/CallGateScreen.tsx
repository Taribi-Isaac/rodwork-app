import React from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import {useTheme} from '../theme/ThemeProvider';
import type {DiscoverStackParamList} from '../navigation/types';

type Props = NativeStackScreenProps<DiscoverStackParamList, 'CallGate'>;

/**
 * M8 stub — navigation reachable; call authorisation lands in M9+.
 *
 * Future contract (M9+):
 * 1. POST /api/calls/authorize with { provider_id, contact_reference_id,
 *    client_idempotency_key, customer_lat, customer_lng }
 * 2. On allow → POST /api/calls/{authToken}/handoff → tel: URI → Linking.openURL
 * 3. On deny → show provider_unavailable_label (plain language)
 * 4. On 422 location_required → reopen AreaPicker
 * 5. On network error → retry with plain-language message
 * Never log full phone numbers or tokens.
 */
export function CallGateScreen({navigation, route}: Props) {
  const {colors, tokens} = useTheme();
  const {providerName} = route.params;

  return (
    <View
      style={[styles.root, {backgroundColor: colors.surface}]}
      testID="screen-CallGate">
      <Text
        style={[
          styles.title,
          {color: colors.textPrimary, fontSize: tokens.typography.sizeXl},
        ]}>
        Ready to call {providerName}?
      </Text>
      <Text style={[styles.body, {color: colors.textSecondary}]}>
        After phone verification, Rodwork will check this provider is available
        for your area, then open your phone dialler. We do not book or complete
        the job for you.
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Start call. Available after phone verification"
        accessibilityState={{disabled: true}}
        disabled
        style={[
          styles.startBtn,
          {
            backgroundColor: colors.border,
            minHeight: tokens.touch.minTouch,
          },
        ]}>
        <Text style={{color: colors.textSecondary, fontWeight: '700'}}>
          Start Call
        </Text>
      </Pressable>
      <Text style={[styles.note, {color: colors.textSecondary}]}>
        Available after phone verification — coming in the next update.
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Go back"
        onPress={() => navigation.goBack()}
        style={[styles.back, {minHeight: tokens.touch.minTouch}]}>
        <Text style={{color: colors.brandDeepBlue}}>Back</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {flex: 1, padding: 24},
  title: {fontWeight: '700', marginBottom: 12},
  body: {fontSize: 15, lineHeight: 22, marginBottom: 24},
  startBtn: {
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  note: {
    marginTop: 12,
    fontSize: 14,
    textAlign: 'center',
  },
  back: {
    marginTop: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
