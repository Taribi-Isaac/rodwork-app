import React, {useState} from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import {
  ApiNetworkError,
  ApiRateLimitError,
  ApiValidationError,
  requestOtp,
} from '../../lib/api';
import {
  buildFullPhone,
  COUNTRY_CODES,
  type CountryCode,
} from '../../lib/phone';
import type {AuthStackParamList} from '../../navigation/types';
import {useTheme} from '../../theme/ThemeProvider';

type Props = NativeStackScreenProps<AuthStackParamList, 'LoginPhone'>;

export function LoginPhoneScreen({navigation, route}: Props) {
  const {colors, tokens} = useTheme();
  const [countryCode, setCountryCode] = useState<CountryCode>('+234');
  const [national, setNational] = useState(route.params?.initialPhone ?? '');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const onSend = async () => {
    setError(null);
    const full = buildFullPhone(countryCode, national);
    if (!full) {
      setError(
        'Enter a valid phone number (7–11 digits). Check the digits and try again.',
      );
      return;
    }

    setLoading(true);
    try {
      await requestOtp(full);
      navigation.navigate('LoginOtp', {
        phone: full,
        returnTo: route.params?.returnTo,
      });
    } catch (err) {
      if (err instanceof ApiRateLimitError) {
        setError(
          "You're trying too quickly. Please wait a moment before trying again.",
        );
      } else if (err instanceof ApiValidationError) {
        setError(err.message);
      } else if (err instanceof ApiNetworkError) {
        setError(err.message);
      } else {
        setError("Couldn't send a code. Check your internet and try again.");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView
      style={[styles.root, {backgroundColor: colors.surface}]}
      edges={['top', 'left', 'right', 'bottom']}
      testID="screen-LoginPhone">
      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled">

          {/* Leave this part commented for now */}
       {/*  <Text
          style={[
            styles.brand,
            {color: colors.brandDeepBlue, fontSize: tokens.typography.sizeLg},
          ]}>
          Rodwork
        </Text> */}
        <Text
          style={[
            styles.title,
            {color: colors.textPrimary, fontSize: tokens.typography.sizeXl},
          ]}>
          Welcome to Rodwork
        </Text>
        <Text style={[styles.subhead, {color: colors.textSecondary}]}>
          Enter your phone number to get a one-time code.
        </Text>

        <Text style={[styles.label, {color: colors.textSecondary}]}>
          Phone number
        </Text>
        <View style={styles.row}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Country code"
            onPress={() => setPickerOpen(open => !open)}
            style={[
              styles.codeBtn,
              {
                borderColor: colors.border,
                backgroundColor: colors.surfaceMuted,
                minHeight: tokens.touch.minTouch,
              },
            ]}>
            <Text style={{color: colors.textPrimary, fontWeight: '600'}}>
              {countryCode} ▾
            </Text>
          </Pressable>
          <TextInput
            value={national}
            onChangeText={text => {
              setNational(text);
              setError(null);
            }}
            placeholder="Enter your phone number"
            placeholderTextColor={colors.textPlaceholder}
            keyboardType="phone-pad"
            accessibilityLabel="Phone number"
            style={[
              styles.input,
              {
                borderColor: colors.border,
                color: colors.textPrimary,
                minHeight: tokens.touch.minTouch,
              },
            ]}
          />
        </View>

        {pickerOpen ? (
          <View
            style={[
              styles.picker,
              {borderColor: colors.border, backgroundColor: colors.surface},
            ]}
            testID="country-code-picker">
            {COUNTRY_CODES.map(item => (
              <Pressable
                key={item.code}
                accessibilityRole="button"
                accessibilityLabel={item.label}
                onPress={() => {
                  setCountryCode(item.code);
                  setPickerOpen(false);
                }}
                style={{minHeight: tokens.touch.minTouch, justifyContent: 'center'}}>
                <Text style={{color: colors.textPrimary}}>{item.label}</Text>
              </Pressable>
            ))}
          </View>
        ) : null}

        {error ? (
          <Text
            style={{color: colors.danger, marginTop: 8}}
            testID="login-phone-error">
            {error}
          </Text>
        ) : null}

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Send code"
          disabled={loading}
          onPress={onSend}
          style={[
            styles.primary,
            {
              backgroundColor: colors.brandDeepBlue,
              minHeight: tokens.touch.minTouch,
              opacity: loading ? 0.7 : 1,
            },
          ]}>
          {loading ? (
            <ActivityIndicator color={colors.textOnBrand} />
          ) : (
            <Text
              style={{
                color: colors.textOnBrand,
                fontWeight: '700',
                fontSize: 16,
              }}>
              Send code
            </Text>
          )}
        </Pressable>

        {error && error.includes("Couldn't") ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Retry send code"
            onPress={onSend}
            style={[styles.retry, {minHeight: tokens.touch.minTouch}]}>
            <Text style={{color: colors.brandDeepBlue, fontWeight: '600'}}>
              Retry
            </Text>
          </Pressable>
        ) : null}

        <Text style={[styles.footer, {color: colors.textSecondary}]}>
          Already have an account? Log in — same phone verification for new and
          returning customers.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: {flex: 1},
  scroll: {padding: 24, paddingBottom: 40},
  brand: {fontWeight: '800', marginBottom: 8},
  title: {fontWeight: '700', marginBottom: 8},
  subhead: {fontSize: 15, lineHeight: 22, marginBottom: 24},
  label: {fontSize: 13, marginBottom: 6},
  row: {flexDirection: 'row', gap: 8},
  codeBtn: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    justifyContent: 'center',
  },
  input: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    fontSize: 16,
  },
  picker: {
    marginTop: 8,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
  },
  primary: {
    marginTop: 20,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  retry: {marginTop: 8, alignItems: 'center', justifyContent: 'center'},
  footer: {marginTop: 24, fontSize: 13, lineHeight: 18, textAlign: 'center'},
});
