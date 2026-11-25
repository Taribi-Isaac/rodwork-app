import React from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {useTheme} from '../theme/ThemeProvider';

type Props = {
  visible: boolean;
  transcript: string;
  onChangeTranscript: (text: string) => void;
  onEditText: () => void;
  onSearch: () => void;
  onCancel: () => void;
  isParsing?: boolean;
};

/**
 * Preview + edit STT transcript before search.
 * Does not send audio to the backend — only the edited text on Search.
 */
export function VoiceTranscriptModal({
  visible,
  transcript,
  onChangeTranscript,
  onEditText,
  onSearch,
  onCancel,
  isParsing = false,
}: Props) {
  const {colors, tokens} = useTheme();

  return (
    <Modal
      visible={visible}
      animationType="fade"
      transparent
      onRequestClose={onCancel}
      testID="voice-transcript-modal">
      <View style={styles.backdrop}>
        <View
          style={[
            styles.card,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              ...tokens.shadow.elevated,
            },
          ]}>
          <Text
            style={[
              styles.title,
              {color: colors.textPrimary, fontSize: tokens.typography.sizeLg},
            ]}>
            You said
          </Text>
          <TextInput
            value={transcript}
            onChangeText={onChangeTranscript}
            editable={!isParsing}
            multiline
            accessibilityLabel="Edit voice transcript"
            testID="voice-transcript-text"
            style={[
              styles.transcriptInput,
              {
                color: colors.textPrimary,
                borderColor: colors.border,
                backgroundColor: colors.surfaceMuted,
                minHeight: tokens.touch.minTouch,
              },
            ]}
          />
          {isParsing ? (
            <View style={styles.parsingRow} testID="voice-parsing">
              <ActivityIndicator color={colors.brandDeepBlue} />
              <Text style={{color: colors.textSecondary, marginLeft: 8}}>
                Understanding your request…
              </Text>
            </View>
          ) : (
            <>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Edit Text"
                onPress={onEditText}
                style={[
                  styles.secondaryBtn,
                  {
                    borderColor: colors.brandDeepBlue,
                    minHeight: tokens.touch.minTouch,
                  },
                ]}>
                <Text style={{color: colors.brandDeepBlue, fontWeight: '600'}}>
                  Edit Text
                </Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Search with voice result"
                onPress={onSearch}
                style={[
                  styles.primaryBtn,
                  {
                    backgroundColor: tokens.gradients.primaryButton.solid,
                    minHeight: tokens.touch.minTouch,
                  },
                ]}>
                <Text style={{color: colors.textOnBrand, fontWeight: '700'}}>
                  Search
                </Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Cancel voice result"
                onPress={onCancel}
                style={[styles.cancelBtn, {minHeight: tokens.touch.minTouch}]}>
                <Text style={{color: colors.textSecondary}}>Cancel</Text>
              </Pressable>
            </>
          )}
        </View>
      </View>
    </Modal>
  );
}

type DeniedProps = {
  visible: boolean;
  message: string;
  onClose: () => void;
};

export function VoicePermissionModal({visible, message, onClose}: DeniedProps) {
  const {colors, tokens} = useTheme();
  return (
    <Modal
      visible={visible}
      animationType="fade"
      transparent
      onRequestClose={onClose}
      testID="voice-permission-modal">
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
            Microphone access needed
          </Text>
          <Text style={[styles.transcript, {color: colors.textSecondary}]}>
            {message}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Use text search instead"
            onPress={onClose}
            style={[
              styles.primaryBtn,
              {
                backgroundColor: tokens.gradients.primaryButton.solid,
                minHeight: tokens.touch.minTouch,
              },
            ]}>
            <Text style={{color: colors.textOnBrand, fontWeight: '700'}}>
              Use text search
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
    borderWidth: 1,
    padding: 20,
    gap: 10,
  },
  title: {fontWeight: '700', marginBottom: 4},
  transcript: {
    fontSize: 16,
    lineHeight: 22,
    marginBottom: 8,
  },
  transcriptInput: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    lineHeight: 22,
    textAlignVertical: 'top',
  },
  parsingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
  },
  primaryBtn: {
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtn: {
    borderRadius: 12,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelBtn: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
