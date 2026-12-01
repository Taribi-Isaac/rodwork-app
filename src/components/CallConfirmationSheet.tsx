import React from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {useTheme} from '../theme/ThemeProvider';
import {formatDistanceKm} from '../lib/api';

export type CallConfirmationProvider = {
  name: string;
  distance?: number | null;
  availability?: string | null;
};

type Props = {
  visible: boolean;
  provider: CallConfirmationProvider;
  serviceCategoryId?: number | null;
  onConfirm: () => void;
  onCancel: () => void;
  isProcessing?: boolean;
};

/**
 * RN Modal bottom sheet for deliberate Call Now confirmation (UX-D04 / M28.2).
 * Does not install gorhom/reanimated — plain Modal slide + transparent backdrop.
 */
export function CallConfirmationSheet({
  visible,
  provider,
  onConfirm,
  onCancel,
  isProcessing = false,
}: Props) {
  const {colors, tokens} = useTheme();
  const distanceLabel = formatDistanceKm(provider.distance ?? null);
  const availability = provider.availability?.trim() || 'Available';

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onCancel}
      testID="call-confirmation-sheet">
      <View style={styles.root}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Dismiss call confirmation"
          style={styles.backdrop}
          onPress={onCancel}
          testID="call-confirmation-backdrop"
        />
        <View
          style={[
            styles.sheet,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
            },
          ]}
          testID="call-confirmation-content">
          <View style={styles.handleWrap}>
            <View
              style={[styles.handle, {backgroundColor: colors.border}]}
              accessibilityElementsHidden
            />
          </View>

          <Text
            style={{
              color: colors.textPrimary,
              fontSize: tokens.typography.sizeXl,
              fontWeight: '800',
              marginBottom: 6,
            }}
            testID="call-confirmation-name">
            {provider.name}
          </Text>
          <Text
            style={{color: colors.textSecondary, marginBottom: 16}}
            testID="call-confirmation-meta">
            {distanceLabel} · {availability}
          </Text>

          <View style={[styles.divider, {backgroundColor: colors.border}]} />

          <Text style={{color: colors.textPrimary, marginBottom: 8, lineHeight: 22}}>
            You&apos;ll be connected directly to {provider.name}.
          </Text>
          <Text
            style={{
              color: colors.textSecondary,
              marginBottom: 16,
              lineHeight: 22,
            }}>
            Rodwork doesn&apos;t manage bookings or payments.
          </Text>

          <View style={[styles.divider, {backgroundColor: colors.border}]} />

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Call Now"
            accessibilityState={{disabled: isProcessing}}
            disabled={isProcessing}
            onPress={onConfirm}
            testID="call-confirmation-call-now"
            style={[
              styles.primaryBtn,
              {
                backgroundColor: colors.brandDeepBlue,
                minHeight: Math.max(48, tokens.touch.minTouch),
                opacity: isProcessing ? 0.75 : 1,
              },
            ]}>
            {isProcessing ? (
              <ActivityIndicator color={colors.textOnBrand} />
            ) : (
              <Text style={{color: colors.textOnBrand, fontWeight: '800', fontSize: 16}}>
                Call Now
              </Text>
            )}
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Cancel"
            disabled={isProcessing}
            onPress={onCancel}
            testID="call-confirmation-cancel"
            style={[
              styles.secondaryBtn,
              {minHeight: tokens.touch.minTouch},
            ]}>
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
  root: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  sheet: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 24,
    paddingBottom: 28,
    paddingTop: 8,
  },
  handleWrap: {
    alignItems: 'center',
    marginBottom: 12,
  },
  handle: {
    width: 48,
    height: 4,
    borderRadius: 2,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginBottom: 16,
  },
  primaryBtn: {
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  secondaryBtn: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
