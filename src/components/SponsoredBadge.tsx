import React from 'react';
import {StyleSheet, Text, View} from 'react-native';

type Props = {
  testID?: string;
};

/** Orange sponsored badge — distinct from gold Premium. */
export function SponsoredBadge({testID = 'sponsored-badge'}: Props) {
  return (
    <View
      style={styles.badge}
      testID={testID}
      accessibilityRole="text"
      accessibilityLabel="Sponsored provider">
      <Text style={styles.text}>Sponsored</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    backgroundColor: '#F97316',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  text: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 12,
  },
});
