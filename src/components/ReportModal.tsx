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
import {
  createReport,
  type ReportReasonCategory,
} from '../lib/api';
import {useTheme} from '../theme/ThemeProvider';

const REASONS: {value: ReportReasonCategory; label: string}[] = [
  {value: 'no_show', label: 'Did not show up'},
  {value: 'unprofessional', label: 'Unprofessional behaviour'},
  {value: 'fraud', label: 'Suspected fraud or scam'},
  {value: 'safety', label: 'Felt unsafe'},
  {value: 'other', label: 'Something else'},
];

type FormProps = {
  providerId: number;
  providerName: string;
  onClose: () => void;
  onSubmitted?: () => void;
};

export function ReportForm({
  providerId,
  providerName,
  onClose,
  onSubmitted,
}: FormProps) {
  const {colors, tokens} = useTheme();
  const [reason, setReason] = useState<ReportReasonCategory | null>(null);
  const [description, setDescription] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState(false);

  const reset = () => {
    setReason(null);
    setDescription('');
    setError(null);
    setBusy(false);
  };

  const close = () => {
    reset();
    setToast(false);
    onClose();
  };

  const onSubmit = async () => {
    if (!reason) {
      setError('Choose a reason for this report.');
      return;
    }
    setBusy(true);
    setError(null);
    const result = await createReport({
      provider_id: providerId,
      reason_category: reason,
      description: description.trim() || null,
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
      testID="report-modal">
      <Text
        style={{
          color: colors.textPrimary,
          fontSize: tokens.typography.sizeLg,
          fontWeight: '800',
        }}>
        Report {providerName}
      </Text>
      <Text style={{color: colors.textSecondary, marginTop: 6, marginBottom: 16}}>
        Tell us what went wrong. Our team will review this privately.
      </Text>

      <View style={styles.reasons} testID="report-reasons">
        {REASONS.map(item => {
          const selected = reason === item.value;
          return (
            <Pressable
              key={item.value}
              accessibilityRole="button"
              accessibilityLabel={item.label}
              testID={`report-reason-${item.value}`}
              onPress={() => setReason(item.value)}
              style={[
                styles.reasonChip,
                {
                  borderColor: selected ? colors.brandDeepBlue : colors.border,
                  backgroundColor: selected
                    ? colors.surfaceMuted
                    : colors.surface,
                  minHeight: tokens.touch.minTouch,
                },
              ]}>
              <Text
                style={{
                  color: selected ? colors.brandDeepBlue : colors.textPrimary,
                  fontWeight: selected ? '800' : '600',
                }}>
                {item.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <TextInput
        testID="report-description"
        value={description}
        onChangeText={setDescription}
        placeholder="Optional details"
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
        accessibilityLabel="Submit report"
        testID="report-submit"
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
            Submit report
          </Text>
        )}
      </Pressable>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Cancel"
        onPress={close}
        style={{alignItems: 'center', padding: 12}}>
        <Text style={{color: colors.textSecondary, fontWeight: '600'}}>
          Cancel
        </Text>
      </Pressable>

      {toast ? (
        <View
          style={[styles.toast, {backgroundColor: colors.success}]}
          testID="report-success-toast">
          <Text style={{color: '#fff', fontWeight: '700'}}>
            Report submitted. Thank you.
          </Text>
        </View>
      ) : null}
    </View>
  );
}

type ModalProps = FormProps & {
  visible: boolean;
};

export function ReportModal({visible, ...formProps}: ModalProps) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={formProps.onClose}>
      <View style={styles.backdrop}>
        <ReportForm {...formProps} />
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
  reasons: {
    gap: 8,
    marginBottom: 12,
  },
  reasonChip: {
    borderWidth: 1.5,
    borderRadius: 12,
    paddingHorizontal: 12,
    justifyContent: 'center',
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
