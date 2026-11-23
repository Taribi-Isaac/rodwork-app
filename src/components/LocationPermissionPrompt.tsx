import React from 'react';
import {Modal, Pressable, StyleSheet, Text, View} from 'react-native';
import {useTheme} from '../theme/ThemeProvider';

type Props = {
  visible: boolean;
  onUseLocation: () => void;
  onChooseArea: () => void;
  onClose?: () => void;
};

/**
 * Pre-permission prompt (Decision 3A). Shown before the OS dialog when
 * Search is tapped and no location is cached (Decision 1C hybrid).
 */
export function LocationPermissionPrompt({
  visible,
  onUseLocation,
  onChooseArea,
  onClose,
}: Props) {
  const {colors, tokens} = useTheme();

  return (
    <Modal
      visible={visible}
      animationType="fade"
      transparent
      onRequestClose={onClose}
      testID="location-permission-prompt">
      <View style={styles.backdrop}>
        <View
          style={[
            styles.card,
            {backgroundColor: colors.surface, borderColor: colors.border},
          ]}>
          <Text
            style={[
              styles.title,
              {color: colors.textPrimary, fontSize: tokens.typography.sizeLg},
            ]}>
            Find artisans near you
          </Text>
          <Text style={[styles.body, {color: colors.textSecondary}]}>
            Rodwork uses your location to find providers close to you. We never
            share your exact location with anyone. You can change this anytime.
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Use my location"
            onPress={onUseLocation}
            style={[
              styles.primaryBtn,
              {
                backgroundColor: colors.brandDeepBlue,
                minHeight: tokens.touch.minTouch,
              },
            ]}>
            <Text style={[styles.primaryText, {color: colors.textOnBrand}]}>
              Use my location
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Choose an area instead"
            onPress={onChooseArea}
            style={[
              styles.secondaryBtn,
              {
                borderColor: colors.brandDeepBlue,
                minHeight: tokens.touch.minTouch,
              },
            ]}>
            <Text style={[styles.secondaryText, {color: colors.brandDeepBlue}]}>
              Choose an area instead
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
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    justifyContent: 'center',
    padding: 24,
  },
  card: {
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 20,
  },
  title: {
    fontWeight: '700',
    marginBottom: 12,
  },
  body: {
    fontSize: 15,
    lineHeight: 22,
    marginBottom: 20,
  },
  primaryBtn: {
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  primaryText: {
    fontSize: 16,
    fontWeight: '700',
  },
  secondaryBtn: {
    borderRadius: 12,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryText: {
    fontSize: 16,
    fontWeight: '600',
  },
});
