import React, {useCallback, useState} from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useFocusEffect} from '@react-navigation/native';
import {
  getProviderAvailability,
  putProviderAvailability,
  type ProviderAvailabilityResponse,
} from '../../lib/api';
import {useTheme} from '../../theme/ThemeProvider';

/**
 * M12 Part A: availability toggle only. Live GPS lands in Part B.
 */
export function ProviderAvailabilityScreen() {
  const {colors, tokens} = useTheme();
  const [availability, setAvailability] =
    useState<ProviderAvailabilityResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toggling, setToggling] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const result = await getProviderAvailability();
    if (!result.ok) {
      setError(result.error.message);
      setAvailability(null);
    } else {
      setAvailability(result.data);
    }
    setLoading(false);
  }, []);

  useFocusEffect(
    useCallback(() => {
      load().catch(() => {});
    }, [load]),
  );

  const onToggle = async (next: boolean) => {
    setToggling(true);
    setError(null);
    const result = await putProviderAvailability(next, next ? null : 'paused');
    if (!result.ok) {
      setError(result.error.message);
    } else {
      setAvailability(result.data);
    }
    setToggling(false);
  };

  if (loading) {
    return (
      <SafeAreaView
        style={[styles.center, {backgroundColor: colors.surface}]}
        testID="screen-ProviderAvailability">
        <ActivityIndicator color={colors.brandDeepBlue} />
      </SafeAreaView>
    );
  }

  const accepting = Boolean(availability?.is_available);

  return (
    <SafeAreaView
      style={[styles.root, {backgroundColor: colors.surface}]}
      testID="screen-ProviderAvailability">
      <Text
        style={[
          styles.title,
          {color: colors.textPrimary, fontSize: tokens.typography.sizeXl},
        ]}>
        Availability
      </Text>
      <Text style={{color: colors.textSecondary, marginBottom: 24}}>
        Live location sharing comes next. For now, tell customers when you are
        taking calls.
      </Text>

      <View style={styles.row}>
        <View style={{flex: 1}}>
          <Text
            style={{color: colors.textPrimary, fontWeight: '700', fontSize: 18}}>
            Accepting Calls
          </Text>
          <Text style={{color: colors.textSecondary, marginTop: 4}}>
            {availability?.label ||
              (accepting ? 'Available' : 'Unavailable — calls paused')}
          </Text>
        </View>
        <Switch
          accessibilityLabel="Accepting Calls"
          value={accepting}
          disabled={toggling}
          onValueChange={value => {
            onToggle(value).catch(() => {});
          }}
          trackColor={{false: colors.border, true: colors.brandDeepBlue}}
          thumbColor="#FFFFFF"
        />
      </View>

      {error ? (
        <Text style={{color: colors.danger, marginTop: 16}}>{error}</Text>
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  center: {flex: 1, alignItems: 'center', justifyContent: 'center'},
  root: {flex: 1, padding: 24},
  title: {fontWeight: '700', marginBottom: 8},
  row: {flexDirection: 'row', alignItems: 'center', gap: 16},
});
