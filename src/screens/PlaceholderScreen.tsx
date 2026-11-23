import React from 'react';
import {StyleSheet, Text, View} from 'react-native';

type Props = {
  title: string;
  children?: React.ReactNode;
};

export function PlaceholderScreen({title, children}: Props) {
  return (
    <View style={styles.container} testID={`screen-${title}`}>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.subtitle}>Coming soon</Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 24,
    justifyContent: 'center',
    backgroundColor: '#F7F4EF',
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: '#1A1A1A',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    color: '#5C5C5C',
    marginBottom: 16,
  },
});
