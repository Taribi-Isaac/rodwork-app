import React from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import {useTheme} from '../theme/ThemeProvider';

export function AccountScreen() {
  const {colors, tokens, mode, toggleTheme} = useTheme();

  return (
    <View
      style={[styles.root, {backgroundColor: colors.surface}]}
      testID="screen-Account">
      <Text
        style={[
          styles.title,
          {color: colors.textPrimary, fontSize: tokens.typography.sizeXl},
        ]}>
        Account
      </Text>
      <Text style={{color: colors.textSecondary, marginBottom: 24}}>
        Coming soon — phone verification arrives in the next update.
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Switch to ${mode === 'light' ? 'dark' : 'light'} theme`}
        onPress={toggleTheme}
        style={[
          styles.themeBtn,
          {
            borderColor: colors.border,
            backgroundColor: colors.surfaceMuted,
            minHeight: tokens.touch.minTouch,
          },
        ]}>
        <Text style={{color: colors.textPrimary, fontWeight: '600'}}>
          Theme: {mode === 'light' ? 'Light' : 'Dark'} (tap to switch)
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {flex: 1, padding: 24},
  title: {fontWeight: '700', marginBottom: 8},
  themeBtn: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 16,
    justifyContent: 'center',
  },
});
