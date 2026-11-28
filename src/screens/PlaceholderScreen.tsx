import React from 'react';
import {StyleSheet, Text, View} from 'react-native';
import {useTheme} from '../theme/ThemeProvider';

type Props = {
  title: string;
  children?: React.ReactNode;
};

export function PlaceholderScreen({title, children}: Props) {
  const {colors} = useTheme();
  return (
    <View
      style={[styles.container, {backgroundColor: colors.surfaceMuted}]}
      testID={`screen-${title}`}>
      <Text style={[styles.title, {color: colors.textPrimary}]}>{title}</Text>
      <Text style={[styles.subtitle, {color: colors.textSecondary}]}>
        Coming soon
      </Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 24,
    justifyContent: 'center',
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    marginBottom: 16,
  },
});
