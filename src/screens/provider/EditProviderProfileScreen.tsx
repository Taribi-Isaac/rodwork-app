import React, {useCallback, useEffect, useState} from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {launchImageLibrary} from 'react-native-image-picker';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import {ServiceMultiSelect} from '../../components/ServiceMultiSelect';
import {
  deletePortfolioImage,
  getEditableProviderProfile,
  updateProviderProfile,
  uploadPortfolioImage,
  type EditableProviderProfile,
} from '../../lib/api';
import {showError, showSuccess} from '../../lib/toast';
import {useTheme} from '../../theme/ThemeProvider';
import type {ProviderProfileStackParamList} from '../../navigation/types';

type Props = NativeStackScreenProps<
  ProviderProfileStackParamList,
  'EditProviderProfile'
>;

const PORTFOLIO_SLOTS = 4;

export function EditProviderProfileScreen({navigation}: Props) {
  const {colors, tokens} = useTheme();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [portfolioBusy, setPortfolioBusy] = useState(false);
  const [profile, setProfile] = useState<EditableProviderProfile | null>(null);
  const [displayName, setDisplayName] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [recoveryEmail, setRecoveryEmail] = useState('');
  const [bio, setBio] = useState('');
  const [serviceIds, setServiceIds] = useState<number[]>([]);
  const [portfolioUrls, setPortfolioUrls] = useState<string[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const result = await getEditableProviderProfile();
      if (!result.ok) {
        showError(result.error.message);
        return;
      }
      const p = result.data.profile;
      setProfile(p);
      setDisplayName(p.display_name ?? '');
      setBusinessName(p.business_name ?? '');
      setRecoveryEmail(p.recovery_email ?? '');
      setBio(p.bio ?? '');
      setServiceIds(p.service_category_ids ?? []);
      setPortfolioUrls(p.portfolio_image_urls ?? []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load().catch(() => {});
  }, [load]);

  const isBusiness = profile?.profile_type === 'business';

  const onSave = async () => {
    const trimmed = displayName.trim();
    if (!trimmed) {
      showError('Display name is required.');
      return;
    }
    if (trimmed.length > 100) {
      showError('Display name must be 100 characters or fewer.');
      return;
    }
    if (bio.length > 200) {
      showError('Bio must be 200 characters or fewer.');
      return;
    }
    if (isBusiness && !businessName.trim()) {
      showError('Business name is required for business profiles.');
      return;
    }
    if (serviceIds.length < 1) {
      showError('Select at least one service you offer.');
      return;
    }
    if (serviceIds.length > 5) {
      showError('You can offer at most 5 services.');
      return;
    }

    setSaving(true);
    try {
      const payload: {
        display_name: string;
        business_name?: string | null;
        recovery_email?: string | null;
        bio?: string | null;
        service_category_ids: number[];
      } = {
        display_name: trimmed,
        bio: bio.trim() === '' ? null : bio.trim(),
        recovery_email:
          recoveryEmail.trim() === '' ? null : recoveryEmail.trim(),
        service_category_ids: serviceIds,
      };
      if (isBusiness) {
        payload.business_name = businessName.trim();
      }

      const result = await updateProviderProfile(payload);
      if (!result.ok) {
        showError(result.error.message);
        return;
      }

      if (result.data.requires_email_verification) {
        showSuccess('Profile updated — verify your new email.');
        navigation.getParent()?.navigate('Account' as never);
        return;
      }

      showSuccess('Profile updated');
      navigation.goBack();
    } finally {
      setSaving(false);
    }
  };

  const pickAndUpload = async (index?: number) => {
    const picked = await launchImageLibrary({
      mediaType: 'photo',
      selectionLimit: 1,
      quality: 0.85,
    });
    if (picked.didCancel) {
      return;
    }
    const asset = picked.assets?.[0];
    if (!asset?.uri) {
      showError(picked.errorMessage || 'Could not read the selected photo.');
      return;
    }
    setPortfolioBusy(true);
    try {
      const result = await uploadPortfolioImage({
        uri: asset.uri,
        fileName: asset.fileName,
        typeMime: asset.type,
        index,
      });
      if (!result.ok) {
        showError(result.error.message);
        return;
      }
      setPortfolioUrls(result.data.portfolio_image_urls ?? []);
      showSuccess(
        typeof index === 'number' ? 'Photo replaced.' : 'Photo uploaded.',
      );
    } finally {
      setPortfolioBusy(false);
    }
  };

  const onSlotPress = (index: number) => {
    const filled = index < portfolioUrls.length;
    if (!filled) {
      if (portfolioUrls.length >= PORTFOLIO_SLOTS) {
        showError('You can upload at most 4 portfolio photos.');
        return;
      }
      pickAndUpload().catch(() => {});
      return;
    }

    Alert.alert('Portfolio photo', undefined, [
      {
        text: 'Replace',
        onPress: () => {
          pickAndUpload(index).catch(() => {});
        },
      },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          setPortfolioBusy(true);
          deletePortfolioImage(index)
            .then(result => {
              if (!result.ok) {
                showError(result.error.message);
                return;
              }
              setPortfolioUrls(result.data.portfolio_image_urls ?? []);
              showSuccess('Photo deleted.');
            })
            .finally(() => setPortfolioBusy(false));
        },
      },
      {text: 'Cancel', style: 'cancel'},
    ]);
  };

  if (loading) {
    return (
      <SafeAreaView
        style={[styles.center, {backgroundColor: colors.surface}]}
        testID="screen-EditProviderProfile">
        <ActivityIndicator color={colors.brandDeepBlue} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView
      style={{flex: 1, backgroundColor: colors.surface}}
      edges={['left', 'right', 'bottom']}
      testID="screen-EditProviderProfile">
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled">
        <Text style={[styles.label, {color: colors.textSecondary}]}>
          Display Name
        </Text>
        <TextInput
          value={displayName}
          onChangeText={setDisplayName}
          maxLength={100}
          testID="edit-display-name"
          style={[
            styles.input,
            {
              color: colors.textPrimary,
              borderColor: colors.border,
              backgroundColor: colors.surfaceMuted,
            },
          ]}
        />

        {isBusiness ? (
          <>
            <Text style={[styles.label, {color: colors.textSecondary}]}>
              Business Name
            </Text>
            <TextInput
              value={businessName}
              onChangeText={setBusinessName}
              maxLength={255}
              testID="edit-business-name"
              style={[
                styles.input,
                {
                  color: colors.textPrimary,
                  borderColor: colors.border,
                  backgroundColor: colors.surfaceMuted,
                },
              ]}
            />
          </>
        ) : null}

        <Text style={[styles.label, {color: colors.textSecondary}]}>Phone</Text>
        <TextInput
          value={profile?.phone ?? ''}
          editable={false}
          testID="edit-phone-readonly"
          style={[
            styles.input,
            {
              color: colors.textSecondary,
              borderColor: colors.border,
              backgroundColor: colors.surfaceMuted,
              opacity: 0.85,
            },
          ]}
        />
        <Text style={{color: colors.textSecondary, fontSize: 12, marginBottom: 12}}>
          Contact support to change
        </Text>

        <Text style={[styles.label, {color: colors.textSecondary}]}>
          Recovery Email
        </Text>
        <TextInput
          value={recoveryEmail}
          onChangeText={setRecoveryEmail}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          testID="edit-recovery-email"
          style={[
            styles.input,
            {
              color: colors.textPrimary,
              borderColor: colors.border,
              backgroundColor: colors.surfaceMuted,
            },
          ]}
        />

        <Text style={[styles.label, {color: colors.textSecondary}]}>
          Bio ({bio.length}/200)
        </Text>
        <TextInput
          value={bio}
          onChangeText={setBio}
          maxLength={200}
          multiline
          numberOfLines={4}
          testID="edit-bio"
          style={[
            styles.bioInput,
            {
              color: colors.textPrimary,
              borderColor: colors.border,
              backgroundColor: colors.surfaceMuted,
            },
          ]}
        />

        <Text style={[styles.label, {color: colors.textSecondary}]}>
          Services
        </Text>
        <ServiceMultiSelect
          selectedIds={serviceIds}
          onChange={setServiceIds}
          testID="edit-services"
        />

        <Text
          style={[
            styles.sectionTitle,
            {color: colors.textPrimary, marginTop: 8},
          ]}>
          Portfolio
        </Text>
        <Text style={{color: colors.textSecondary, marginBottom: 12}}>
          Up to 4 photos of your work.
        </Text>
        <View style={styles.portfolioRow} testID="edit-portfolio-slots">
          {Array.from({length: PORTFOLIO_SLOTS}).map((_, index) => {
            const url = portfolioUrls[index];
            return (
              <Pressable
                key={`slot-${index}`}
                accessibilityRole="button"
                accessibilityLabel={
                  url ? `Portfolio photo ${index + 1}` : `Add portfolio photo`
                }
                testID={`portfolio-slot-${index}`}
                disabled={portfolioBusy}
                onPress={() => onSlotPress(index)}
                style={[
                  styles.slot,
                  {
                    borderColor: colors.border,
                    backgroundColor: colors.surfaceMuted,
                    opacity: portfolioBusy ? 0.7 : 1,
                  },
                ]}>
                {url ? (
                  <Image source={{uri: url}} style={styles.slotImage} />
                ) : (
                  <Text style={{color: colors.textSecondary, fontSize: 28}}>
                    +
                  </Text>
                )}
              </Pressable>
            );
          })}
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Save Profile"
          testID="edit-profile-save"
          disabled={saving}
          onPress={() => {
            onSave().catch(() => {});
          }}
          style={[
            styles.saveBtn,
            {
              backgroundColor: colors.brandDeepBlue,
              minHeight: Math.max(52, tokens.touch.minTouch),
              opacity: saving ? 0.7 : 1,
            },
          ]}>
          {saving ? (
            <ActivityIndicator color={colors.textOnBrand} />
          ) : (
            <Text style={{color: colors.textOnBrand, fontWeight: '800'}}>
              Save
            </Text>
          )}
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  center: {flex: 1, alignItems: 'center', justifyContent: 'center'},
  content: {padding: 20, paddingBottom: 40},
  label: {fontSize: 13, fontWeight: '600', marginBottom: 6},
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 14,
    fontSize: 16,
  },
  bioInput: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 14,
    fontSize: 16,
    minHeight: 100,
    textAlignVertical: 'top',
  },
  sectionTitle: {fontSize: 18, fontWeight: '800', marginBottom: 4},
  portfolioRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 24,
  },
  slot: {
    width: 72,
    height: 72,
    borderRadius: 12,
    borderWidth: 1,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  slotImage: {width: '100%', height: '100%'},
  saveBtn: {
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
