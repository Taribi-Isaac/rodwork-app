import React from 'react';
import {Modal, Pressable, StyleSheet, Text, View} from 'react-native';
import {useTheme} from '../theme/ThemeProvider';

export type OfflineReasonChoice = 'break' | 'done' | 'other';

type Props = {
  visible: boolean;
  onCancel: () => void;
  onSelect: (choice: OfflineReasonChoice) => void;
};

const OPTIONS: Array<{choice: OfflineReasonChoice; label: string}> = [
  {choice: 'break', label: 'Taking a break'},
  {choice: 'done', label: 'Done for the day'},
  {choice: 'other', label: 'Other'},
];

export function OfflineReasonModal({visible, onCancel, onSelect}: Props) {
  const {colors, tokens} = useTheme();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onCancel}>
      <View style={styles.backdrop} testID="offline-reason-modal">
        <View
          style={[
            styles.card,
            {backgroundColor: colors.surface, borderColor: colors.border},
          ]}>
          <Text
            style={{
              color: colors.textPrimary,
              fontSize: tokens.typography.sizeLg,
              fontWeight: '800',
              marginBottom: 8,
            }}>
            Why are you going offline?
          </Text>
          <Text style={{color: colors.textSecondary, marginBottom: 16}}>
            Customers will see that you are not taking calls right now.
          </Text>
          {OPTIONS.map(opt => (
            <Pressable
              key={opt.choice}
              accessibilityRole="button"
              accessibilityLabel={opt.label}
              onPress={() => onSelect(opt.choice)}
              style={[
                styles.option,
                {
                  borderColor: colors.border,
                  backgroundColor: colors.surfaceMuted,
                  minHeight: tokens.touch.minTouch,
                },
              ]}>
              <Text style={{color: colors.textPrimary, fontWeight: '700'}}>
                {opt.label}
              </Text>
            </Pressable>
          ))}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Cancel"
            onPress={onCancel}
            style={{marginTop: 8, alignItems: 'center', padding: 12}}>
            <Text style={{color: colors.textSecondary, fontWeight: '600'}}>
              Cancel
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
    borderWidth: 1,
    borderRadius: 16,
    padding: 20,
  },
  option: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    justifyContent: 'center',
    marginBottom: 10,
  },
});
