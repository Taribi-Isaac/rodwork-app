import React from 'react';
import {StyleSheet, Text, View} from 'react-native';

type Props = {
  testID?: string;
};

/** Gold visual badge only — does not affect discovery ranking (PRD-M02). */
export function PremiumBadge({testID = 'premium-badge'}: Props) {
  return (
    <View
      style={styles.badge}
      testID={testID}
      accessibilityRole="text"
      accessibilityLabel="Premium provider">
      <Text style={styles.text}>Premium</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    backgroundColor: '#F5C518',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  text: {
    color: '#1A1400',
    fontWeight: '800',
    fontSize: 12,
  },
});
