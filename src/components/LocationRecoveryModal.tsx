import React from 'react';
import {ActivityIndicator, Modal, Pressable, StyleSheet, Text, View} from 'react-native';
import type {LocationErrorCode} from '../lib/location';
import {locationErrorBody} from '../lib/location';
import {useTheme} from '../theme/ThemeProvider';

type Props = {
  visible: boolean;
  errorCode: LocationErrorCode;
  busy?: boolean;
  hasSavedArea: boolean;
  onTryAgain: () => void;
  onUseSavedArea: () => void;
  onCancel: () => void;
  testID?: string;
};

/**
 * Classified GPS failure recovery — Try Again / Use Saved Area / Cancel.
 */
export function LocationRecoveryModal({
  visible,
  errorCode,
  busy = false,
  hasSavedArea,
  onTryAgain,
  onUseSavedArea,
  onCancel,
  testID = 'location-recovery-modal',
}: Props) {
  const {colors, tokens} = useTheme();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onCancel}>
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
            We can&apos;t find your exact location
          </Text>
          <Text
            style={{color: colors.textSecondary, marginBottom: 16, lineHeight: 20}}
            testID={`${testID}-body`}>
            {locationErrorBody(errorCode)}
          </Text>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Try Again"
            testID={`${testID}-try-again`}
            disabled={busy}
            onPress={onTryAgain}
            style={[
              styles.primaryBtn,
              {
                backgroundColor: colors.brandDeepBlue,
                minHeight: tokens.touch.minTouch,
                opacity: busy ? 0.7 : 1,
              },
            ]}>
            {busy ? (
              <ActivityIndicator color={colors.textOnBrand} />
            ) : (
              <Text style={{color: colors.textOnBrand, fontWeight: '800'}}>
                Try Again
              </Text>
            )}
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Use Saved Area"
            accessibilityState={{disabled: !hasSavedArea || busy}}
            testID={`${testID}-use-saved`}
            disabled={!hasSavedArea || busy}
            onPress={onUseSavedArea}
            style={[
              styles.secondaryBtn,
              {
                borderColor: hasSavedArea ? colors.brandDeepBlue : colors.border,
                minHeight: tokens.touch.minTouch,
                marginTop: 10,
                opacity: hasSavedArea ? 1 : 0.5,
              },
            ]}>
            <Text
              style={{
                color: hasSavedArea ? colors.brandDeepBlue : colors.textSecondary,
                fontWeight: '700',
              }}>
              Use Saved Area
            </Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Cancel"
            testID={`${testID}-cancel`}
            disabled={busy}
            onPress={onCancel}
            style={[styles.cancelBtn, {minHeight: tokens.touch.minTouch}]}>
            <Text style={{color: colors.brandDeepBlue, fontWeight: '600'}}>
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
    borderRadius: 16,
    padding: 20,
  },
  primaryBtn: {
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtn: {
    borderRadius: 12,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
});
