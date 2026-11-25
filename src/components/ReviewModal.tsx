import React, {useState} from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {createReview} from '../lib/api';
import {useTheme} from '../theme/ThemeProvider';

type FormProps = {
  providerId: number;
  providerName: string;
  contactReferenceId: number;
  onClose: () => void;
  onSubmitted?: () => void;
};

export function ReviewForm({
  providerId,
  providerName,
  contactReferenceId,
  onClose,
  onSubmitted,
}: FormProps) {
  const {colors, tokens} = useTheme();
  const [rating, setRating] = useState(0);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState(false);

  const reset = () => {
    setRating(0);
    setText('');
    setError(null);
    setBusy(false);
  };

  const close = () => {
    reset();
    setToast(false);
    onClose();
  };

  const onSubmit = async () => {
    if (rating < 1 || rating > 5) {
      setError('Tap a star rating first.');
      return;
    }
    setBusy(true);
    setError(null);
    const result = await createReview({
      provider_id: providerId,
      contact_reference_id: contactReferenceId,
      rating,
      text: text.trim() || null,
    });
    setBusy(false);
    if (!result.ok) {
      setError(result.error.message);
      return;
    }
    setToast(true);
    onSubmitted?.();
    setTimeout(() => {
      close();
    }, 1200);
  };

  return (
    <View
      style={[
        styles.card,
        {backgroundColor: colors.surface, borderColor: colors.border},
      ]}
      testID="review-modal">
      <Text
        style={{
          color: colors.textPrimary,
          fontSize: tokens.typography.sizeLg,
          fontWeight: '800',
        }}>
        How was {providerName}?
      </Text>
      <Text style={{color: colors.textSecondary, marginTop: 6, marginBottom: 16}}>
        Your rating helps other customers choose carefully.
      </Text>

      <View style={styles.stars} testID="review-stars">
        {[1, 2, 3, 4, 5].map(value => (
          <Pressable
            key={value}
            accessibilityRole="button"
            accessibilityLabel={`${value} star${value === 1 ? '' : 's'}`}
            testID={`review-star-${value}`}
            onPress={() => setRating(value)}
            style={styles.starHit}>
            <Text
              style={{
                fontSize: 34,
                color: value <= rating ? colors.brandDeepBlue : colors.border,
              }}>
              ★
            </Text>
          </Pressable>
        ))}
      </View>

      <TextInput
        testID="review-text"
        value={text}
        onChangeText={setText}
        placeholder="Optional comment"
        placeholderTextColor={colors.textSecondary}
        multiline
        style={[
          styles.input,
          {
            borderColor: colors.border,
            color: colors.textPrimary,
            backgroundColor: colors.surfaceMuted,
            minHeight: 88,
          },
        ]}
      />

      {error ? (
        <Text style={{color: colors.danger, marginBottom: 8}}>{error}</Text>
      ) : null}

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Submit review"
        testID="review-submit"
        disabled={busy}
        onPress={() => {
          onSubmit().catch(() => {});
        }}
        style={[
          styles.submit,
          {
            backgroundColor: colors.brandDeepBlue,
            minHeight: tokens.touch.minTouch,
            opacity: busy ? 0.6 : 1,
          },
        ]}>
        {busy ? (
          <ActivityIndicator color={colors.textOnBrand} />
        ) : (
          <Text style={{color: colors.textOnBrand, fontWeight: '800'}}>
            Submit review
          </Text>
        )}
      </Pressable>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Not now"
        onPress={close}
        style={{alignItems: 'center', padding: 12}}>
        <Text style={{color: colors.textSecondary, fontWeight: '600'}}>
          Not now
        </Text>
      </Pressable>

      {toast ? (
        <View
          style={[styles.toast, {backgroundColor: colors.success}]}
          testID="review-success-toast">
          <Text style={{color: '#fff', fontWeight: '700'}}>
            Thanks for your feedback!
          </Text>
        </View>
      ) : null}
    </View>
  );
}

type ModalProps = FormProps & {
  visible: boolean;
};

export function ReviewModal({visible, ...formProps}: ModalProps) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={formProps.onClose}>
      <View style={styles.backdrop}>
        <ReviewForm {...formProps} />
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
  stars: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  starHit: {
    padding: 4,
  },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    textAlignVertical: 'top',
    marginBottom: 12,
  },
  submit: {
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toast: {
    marginTop: 12,
    borderRadius: 10,
    padding: 12,
    alignItems: 'center',
  },
});
