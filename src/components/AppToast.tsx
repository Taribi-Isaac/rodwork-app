import React from 'react';
import {StyleSheet, Text, View} from 'react-native';
import Toast, {
  type BaseToastProps,
  type ToastConfig,
} from 'react-native-toast-message';
import {tokens} from '../theme/tokens';

function BrandToast({
  text1,
  backgroundColor,
}: BaseToastProps & {backgroundColor: string}) {
  return (
    <View style={[styles.card, {backgroundColor}]} testID="app-toast">
      <Text style={styles.text} numberOfLines={3}>
        {text1}
      </Text>
    </View>
  );
}

const config: ToastConfig = {
  success: props => (
    <BrandToast {...props} backgroundColor={tokens.colors.brandDeepBlue} />
  ),
  error: props => (
    <BrandToast {...props} backgroundColor={tokens.colors.danger} />
  ),
};

/** Root toast host — mount once near the app root. */
export function AppToast() {
  return <Toast config={config} />;
}

const styles = StyleSheet.create({
  card: {
    marginHorizontal: 16,
    marginTop: 8,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    minHeight: 48,
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 8,
    shadowOffset: {width: 0, height: 2},
    elevation: 3,
  },
  text: {
    color: tokens.colors.brandWhite,
    fontWeight: '700',
    fontSize: 15,
  },
});
