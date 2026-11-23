import React, {useState} from 'react';
import {ActivityIndicator, Button, StyleSheet, Text, View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import {PlaceholderScreen} from './PlaceholderScreen';
import {getHealth} from '../lib/api';
import type {DiscoverStackParamList} from '../navigation/types';

type Props = NativeStackScreenProps<DiscoverStackParamList, 'DiscoverHome'>;

export function DiscoverHomeScreen({navigation}: Props) {
  const [healthText, setHealthText] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const onTestBackend = async () => {
    setLoading(true);
    setHealthText(null);
    const result = await getHealth();
    setLoading(false);
    if (result.ok) {
      setHealthText(JSON.stringify(result.data, null, 2));
    } else {
      setHealthText(
        `${result.error.code}: ${result.error.message} (HTTP ${result.status})`,
      );
    }
  };

  return (
    <PlaceholderScreen title="DiscoverHome">
      <View style={styles.actions}>
        <Button
          title="Open provider detail"
          onPress={() => navigation.navigate('ProviderDetail')}
        />
        <View style={styles.spacer} />
        <Button title="Test backend" onPress={onTestBackend} />
        {loading ? <ActivityIndicator style={styles.spinner} /> : null}
        {healthText ? (
          <Text style={styles.health} testID="health-response">
            {healthText}
          </Text>
        ) : null}
      </View>
    </PlaceholderScreen>
  );
}

const styles = StyleSheet.create({
  actions: {
    gap: 8,
  },
  spacer: {
    height: 8,
  },
  spinner: {
    marginTop: 12,
  },
  health: {
    marginTop: 12,
    fontFamily: 'Courier',
    fontSize: 12,
    color: '#1A1A1A',
  },
});
