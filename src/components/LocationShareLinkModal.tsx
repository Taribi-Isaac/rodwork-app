import React from 'react';
import {
  Clipboard,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {useTheme} from '../theme/ThemeProvider';
import {showSuccess} from '../lib/toast';

type Props = {
  visible: boolean;
  providerName: string;
  shareLink: string;
  onDone: () => void;
  testID?: string;
};

/**
 * Persistent post-share modal: copyable tracking link, no auto-dismiss.
 */
export function LocationShareLinkModal({
  visible,
  providerName,
  shareLink,
  onDone,
  testID = 'location-share-link-modal',
}: Props) {
  const {colors, tokens} = useTheme();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onDone}>
      <View style={styles.backdrop}>
        <View
          style={[styles.card, {backgroundColor: colors.surface}]}
          testID={testID}>
          <Text
            style={{
              color: colors.textPrimary,
              fontWeight: '800',
              fontSize: 18,
              marginBottom: 8,
            }}
            testID={`${testID}-title`}>
            Location shared with {providerName}
          </Text>
          <Text style={{color: colors.textSecondary, marginBottom: 16}}>
            Copy this link to send it to the provider.
          </Text>
          <TextInput
            value={shareLink}
            editable={false}
            selectTextOnFocus
            multiline
            testID={`${testID}-link`}
            style={[
              styles.linkInput,
              {
                color: colors.textPrimary,
                borderColor: colors.border,
                backgroundColor: colors.surfaceMuted,
              },
            ]}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Copy Link"
            testID={`${testID}-copy`}
            onPress={() => {
              Clipboard.setString(shareLink);
              showSuccess('Tracking link copied.');
            }}
            style={[
              styles.primaryBtn,
              {
                backgroundColor: colors.brandDeepBlue,
                minHeight: tokens.touch.minTouch,
                marginTop: 12,
              },
            ]}>
            <Text style={{color: colors.textOnBrand, fontWeight: '800'}}>
              Copy Link
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Done"
            testID={`${testID}-done`}
            onPress={onDone}
            style={[styles.doneBtn, {minHeight: tokens.touch.minTouch}]}>
            <Text style={{color: colors.brandDeepBlue, fontWeight: '700'}}>
              Done
            </Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    padding: 24,
  },
  card: {
    borderRadius: 16,
    padding: 20,
  },
  linkInput: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    minHeight: 56,
  },
  primaryBtn: {
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  doneBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
});
