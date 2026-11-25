import React, {useCallback, useEffect, useState} from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {
  OfflineReasonModal,
  type OfflineReasonChoice,
} from '../../components/OfflineReasonModal';
import {
  getProviderAvailability,
  updateAvailability,
  type ProviderAvailabilityResponse,
} from '../../lib/api';
import {offlineReasonCode} from '../../lib/providerGps';
import {useTheme} from '../../theme/ThemeProvider';

/**
 * Availability tab — toggle + offline reason. GPS lives on Provider Home.
 */
export function ProviderAvailabilityScreen() {
  const {colors, tokens} = useTheme();
  const [availability, setAvailability] =
    useState<ProviderAvailabilityResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toggling, setToggling] = useState(false);
  const [reasonModalOpen, setReasonModalOpen] = useState(false);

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

  useEffect(() => {
    load().catch(() => {});
  }, [load]);

  const goOnline = async () => {
    setToggling(true);
    setError(null);
    const result = await updateAvailability(true);
    if (!result.ok) {
      setError(result.error.message);
    } else {
      setAvailability(result.data);
    }
    setToggling(false);
  };

  const goOffline = async (choice: OfflineReasonChoice) => {
    setReasonModalOpen(false);
    setToggling(true);
    setError(null);
    const result = await updateAvailability(false, offlineReasonCode(choice));
    if (!result.ok) {
      setError(result.error.message);
    } else {
      setAvailability(result.data);
    }
    setToggling(false);
  };

  const onToggle = (next: boolean) => {
    if (next) {
      goOnline().catch(() => {});
      return;
    }
    setReasonModalOpen(true);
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
        Tell customers when you are taking calls. Share live location from Home
        if you are a mobile provider.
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
          onValueChange={onToggle}
          trackColor={{false: colors.border, true: colors.brandDeepBlue}}
          thumbColor="#FFFFFF"
        />
      </View>

      {error ? (
        <Text style={{color: colors.danger, marginTop: 16}}>{error}</Text>
      ) : null}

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
  center: {flex: 1, alignItems: 'center', justifyContent: 'center'},
  root: {flex: 1, padding: 24},
  title: {fontWeight: '700', marginBottom: 8},
  row: {flexDirection: 'row', alignItems: 'center', gap: 16},
});
