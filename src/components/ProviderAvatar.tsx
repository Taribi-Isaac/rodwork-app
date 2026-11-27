import React from 'react';
import {Image, StyleSheet, Text, View} from 'react-native';

type Props = {
  name?: string | null;
  photoUrl?: string | null;
  size?: number;
  testID?: string;
};

export function ProviderAvatar({
  name,
  photoUrl,
  size = 48,
  testID = 'provider-avatar',
}: Props) {
  const initial = (name?.trim()?.[0] ?? 'P').toUpperCase();
  const radius = size / 2;

  if (photoUrl) {
    return (
      <Image
        testID={testID}
        accessibilityLabel={`${name ?? 'Provider'} photo`}
        source={{uri: photoUrl}}
        style={{width: size, height: size, borderRadius: radius}}
      />
    );
  }

  return (
    <View
      testID={testID}
      accessibilityLabel={`${name ?? 'Provider'} avatar placeholder`}
      style={[
        styles.placeholder,
        {
          width: size,
          height: size,
          borderRadius: radius,
        },
      ]}>
      <Text style={[styles.initial, {fontSize: Math.max(14, size * 0.4)}]}>
        {initial}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  placeholder: {
    backgroundColor: '#D6E4F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  initial: {
    color: '#0B3A5B',
    fontWeight: '800',
  },
});
