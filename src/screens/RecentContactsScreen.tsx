import React from 'react';
import {StyleSheet, Text, View} from 'react-native';
import {useTheme} from '../theme/ThemeProvider';

export function RecentContactsScreen() {
  const {colors, tokens} = useTheme();

  return (
    <View
      style={[styles.root, {backgroundColor: colors.surface}]}
      testID="screen-Recent Contacts">
      <Text
        style={[
          styles.title,
          {color: colors.textPrimary, fontSize: tokens.typography.sizeXl},
        ]}>
        Recent Contacts
      </Text>
      <Text style={{color: colors.textSecondary}}>
        Coming soon — your recent provider contacts will appear here after you
        call.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {flex: 1, padding: 24},
  title: {fontWeight: '700', marginBottom: 8},
});
