import React, {useCallback, useEffect, useState} from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {launchImageLibrary} from 'react-native-image-picker';
import {useNavigation} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {useTaxonomy} from '../../hooks/useTaxonomy';
import {
  getProviderOnboardingState,
  listProviderCoverage,
  setCoverage,
  startProviderOnboarding,
  uploadProviderPhoto,
  type ProviderCoverageArea,
  type ProviderOnboardingProfile,
} from '../../lib/api';
import {
  getCurrentLocation,
  isLocationError,
  loadCachedSearchLocation,
  requestLocationPermission,
  type LocationErrorCode,
} from '../../lib/location';
import {formatRadiusKmLabel} from '../../lib/providerGps';
import {showError, showSuccess} from '../../lib/toast';
import {LocationRecoveryModal} from '../../components/LocationRecoveryModal';
import {PremiumBadge} from '../../components/PremiumBadge';
import {ProviderAvatar} from '../../components/ProviderAvatar';
import {useTheme} from '../../theme/ThemeProvider';
import type {ProviderProfileStackParamList} from '../../navigation/types';

const RADIUS_OPTIONS_M = [5000, 10000, 15000, 25000];

export function ProviderProfileScreen() {
  const {colors, tokens} = useTheme();
  const navigation =
    useNavigation<
      NativeStackNavigationProp<ProviderProfileStackParamList>
    >();
  const {categories} = useTaxonomy();
  const [profile, setProfile] = useState<ProviderOnboardingProfile | null>(
    null,
  );
  const [coverage, setCoverageState] = useState<ProviderCoverageArea[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [updatingRadius, setUpdatingRadius] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [pendingRadius, setPendingRadius] = useState<number | null>(null);
  const [locationModal, setLocationModal] = useState<{
    code: LocationErrorCode;
    hasSavedArea: boolean;
  } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadFailed(false);
    try {
      let state = await getProviderOnboardingState();
      if (!state.ok) {
        state = await startProviderOnboarding();
      }
      if (!state.ok) {
        showError(state.error.message);
        setLoadFailed(true);
        return;
      }
      setProfile(state.data.profile ?? null);

      const areas = await listProviderCoverage();
      if (areas.ok) {
        setCoverageState(areas.data.coverage ?? []);
      } else {
        setCoverageState([]);
      }
    } catch {
      showError('Could not load your profile.');
      setLoadFailed(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load().catch(() => {});
  }, [load]);

  const categoryName = (id: number | null) => {
    if (id == null) {
      return 'Service unset';
    }
    return categories.find(c => c.id === id)?.name ?? `Service #${id}`;
  };

  const activeRadius = coverage.find(
    area => area.is_active && area.area_type === 'radius' && area.radius_meters,
  );
  const hasCoverage = coverage.some(area => area.is_active);

  const serviceIds = Array.from(
    new Set(
      coverage
        .map(c => c.service_category_id)
        .filter((id): id is number => typeof id === 'number'),
    ),
  );

  const uploadPhoto = async () => {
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
    setPhotoBusy(true);
    try {
      const result = await uploadProviderPhoto({
        type: 'profile',
        uri: asset.uri,
        fileName: asset.fileName,
        typeMime: asset.type,
      });
      if (!result.ok) {
        const raw = result.error.message;
        showError(
          raw === 'The server returned an unexpected response.'
            ? "Couldn't upload your photo right now. Please try again."
            : raw,
        );
        return;
      }
      showSuccess('Profile updated.');
      await load();
    } finally {
      setPhotoBusy(false);
    }
  };

  const saveCoverageAt = async (
    radiusMeters: number,
    lat: number,
    lng: number,
  ) => {
    if (__DEV__) {
      // eslint-disable-next-line no-console
      console.log('[coverage] applyRadius before API', {
        radiusMeters,
        lat,
        lng,
      });
    }
    const result = await setCoverage(radiusMeters, lat, lng);
    if (__DEV__) {
      // eslint-disable-next-line no-console
      console.log('[coverage] applyRadius after API', result);
    }
    if (!result.ok) {
      showError(result.error.message);
      return;
    }
    showSuccess('Coverage area saved.');
    setUpdatingRadius(false);
    setLocationModal(null);
    setPendingRadius(null);
    await load();
  };

  const applyRadius = async (radiusMeters: number) => {
    setSaving(true);
    setPendingRadius(radiusMeters);
    try {
      const permission = await requestLocationPermission();
      if (permission !== 'granted') {
        const cached = await loadCachedSearchLocation();
        setLocationModal({
          code: 'permission_denied',
          hasSavedArea: cached != null,
        });
        return;
      }
      try {
        const coords = await getCurrentLocation();
        await saveCoverageAt(radiusMeters, coords.lat, coords.lng);
      } catch (err) {
        const cached = await loadCachedSearchLocation();
        const code: LocationErrorCode = isLocationError(err)
          ? err.code
          : 'unavailable';
        if (__DEV__ && isLocationError(err)) {
          // eslint-disable-next-line no-console
          console.log('[coverage] location failed', {
            code: err.code,
            diagnostics: err.diagnostics,
          });
        }
        setLocationModal({
          code,
          hasSavedArea: cached != null,
        });
      }
    } finally {
      setSaving(false);
    }
  };

  const onUseSavedAreaForCoverage = async () => {
    if (pendingRadius == null) {
      return;
    }
    setSaving(true);
    try {
      const cached = await loadCachedSearchLocation();
      if (!cached) {
        showError('No saved area found. Try again or choose another option.');
        return;
      }
      await saveCoverageAt(pendingRadius, cached.lat, cached.lng);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <SafeAreaView
        style={[styles.center, {backgroundColor: colors.surface}]}
        testID="screen-ProviderProfile">
        <ActivityIndicator color={colors.brandDeepBlue} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView
      style={{flex: 1, backgroundColor: colors.surface}}
      testID="screen-ProviderProfile">
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.avatarRow} testID="profile-avatar-section">
          <ProviderAvatar
            name={profile?.display_name}
            photoUrl={profile?.profile_photo_url}
            size={72}
            testID="profile-avatar"
          />
          <View style={{flex: 1, gap: 8}}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Upload Photo"
              testID="upload-photo-button"
              disabled={photoBusy}
              onPress={() => {
                uploadPhoto().catch(() => {});
              }}
              style={[
                styles.photoBtn,
                {
                  backgroundColor: colors.brandDeepBlue,
                  minHeight: tokens.touch.minTouch,
                  opacity: photoBusy ? 0.7 : 1,
                },
              ]}>
              {photoBusy ? (
                <ActivityIndicator color={colors.textOnBrand} />
              ) : (
                <Text style={{color: colors.textOnBrand, fontWeight: '700'}}>
                  Upload Photo
                </Text>
              )}
            </Pressable>
          </View>
        </View>

        {loadFailed ? (
          <View style={{marginBottom: 16}}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Retry"
              onPress={() => {
                load().catch(() => {});
              }}>
              <Text style={{color: colors.brandDeepBlue, fontWeight: '700'}}>
                Retry
              </Text>
            </Pressable>
          </View>
        ) : null}

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Edit Profile"
          testID="edit-profile-button"
          onPress={() => navigation.navigate('EditProviderProfile')}
          style={[
            styles.photoBtn,
            {
              backgroundColor: colors.brandDeepBlue,
              minHeight: tokens.touch.minTouch,
              marginBottom: 16,
            },
          ]}>
          <Text style={{color: colors.textOnBrand, fontWeight: '700'}}>
            Edit Profile
          </Text>
        </Pressable>

        <View
          style={[
            styles.card,
            {backgroundColor: colors.surfaceMuted, borderColor: colors.border},
          ]}>
          <Text
            style={{
              color: colors.textPrimary,
              fontSize: 20,
              fontWeight: '800',
            }}>
            {profile?.display_name || 'Your provider profile'}
          </Text>
          {profile?.bio ? (
            <Text style={{color: colors.textSecondary, marginTop: 6}}>
              {profile.bio}
            </Text>
          ) : null}
          <View style={styles.badgeRow}>
            {profile?.is_premium ? <PremiumBadge /> : null}
            {profile?.is_mobile ? (
              <View
                style={[styles.badge, {backgroundColor: colors.brandDeepBlue}]}
                testID="mobile-provider-badge">
                <Text style={{color: colors.textOnBrand, fontWeight: '700'}}>
                  Mobile Provider
                </Text>
              </View>
            ) : (
              <View
                style={[styles.badge, {backgroundColor: colors.border}]}
                testID="workshop-provider-badge">
                <Text style={{color: colors.textPrimary, fontWeight: '700'}}>
                  Workshop
                </Text>
              </View>
            )}
            {profile?.profile_type ? (
              <Text style={{color: colors.textSecondary}}>
                {profile.profile_type === 'business'
                  ? 'Business'
                  : 'Individual'}
              </Text>
            ) : null}
          </View>
        </View>

        <Text style={[styles.section, {color: colors.textPrimary}]}>
          Services
        </Text>
        {serviceIds.length === 0 ? (
          <Text style={{color: colors.textSecondary, marginBottom: 12}}>
            No services linked yet. Edit your profile to choose 1–5 services.
          </Text>
        ) : (
          serviceIds.map(id => (
            <Text
              key={id}
              style={{color: colors.textPrimary, marginBottom: 6}}>
              • {categoryName(id)}
            </Text>
          ))
        )}

        <Text style={[styles.section, {color: colors.textPrimary}]}>
          Coverage
        </Text>

        {!hasCoverage || updatingRadius ? (
          <View
            style={[
              styles.card,
              {
                backgroundColor: colors.surfaceMuted,
                borderColor: colors.border,
              },
            ]}
            testID="coverage-setup-card">
            <Text
              style={{
                color: colors.textPrimary,
                fontWeight: '800',
                fontSize: 18,
                marginBottom: 8,
              }}>
              Where do you serve?
            </Text>
            <Text style={{color: colors.textSecondary, marginBottom: 14}}>
              We use your current location as the centre of your service area.
            </Text>
            <View style={styles.radiusRow}>
              {RADIUS_OPTIONS_M.map(meters => {
                const label = formatRadiusKmLabel(meters);
                return (
                  <Pressable
                    key={meters}
                    testID={`coverage-radius-${meters}`}
                    accessibilityRole="button"
                    accessibilityLabel={label}
                    disabled={saving}
                    onPress={() => {
                      applyRadius(meters).catch(() => {});
                    }}
                    style={[
                      styles.radiusBtn,
                      {
                        borderColor: colors.brandDeepBlue,
                        backgroundColor: colors.surface,
                        minHeight: tokens.touch.minTouch,
                        opacity: saving ? 0.6 : 1,
                      },
                    ]}>
                    <Text
                      style={{color: colors.brandDeepBlue, fontWeight: '800'}}>
                      {label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            {updatingRadius ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Cancel"
                onPress={() => setUpdatingRadius(false)}
                style={{marginTop: 8, alignItems: 'center', padding: 8}}>
                <Text style={{color: colors.textSecondary}}>Cancel</Text>
              </Pressable>
            ) : null}
          </View>
        ) : (
          <View
            style={[
              styles.card,
              {
                backgroundColor: colors.surfaceMuted,
                borderColor: colors.border,
              },
            ]}
            testID="coverage-summary-card">
            <Text style={{color: colors.textPrimary, fontWeight: '700'}}>
              {activeRadius?.radius_meters
                ? `Serving a ${formatRadiusKmLabel(activeRadius.radius_meters)} radius around your current location`
                : 'You have an active coverage area.'}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Update Radius"
              onPress={() => setUpdatingRadius(true)}
              style={[
                styles.updateBtn,
                {
                  backgroundColor: colors.brandDeepBlue,
                  minHeight: tokens.touch.minTouch,
                },
              ]}>
              <Text style={{color: colors.textOnBrand, fontWeight: '700'}}>
                Update Radius
              </Text>
            </Pressable>
          </View>
        )}

        {coverage.length > 0 ? (
          <View style={{marginTop: 12}}>
            {coverage.map(area => (
              <View
                key={area.id}
                style={[
                  styles.area,
                  {
                    borderColor: colors.border,
                    backgroundColor: colors.surface,
                  },
                ]}>
                <Text style={{color: colors.textPrimary, fontWeight: '700'}}>
                  {area.named_area || area.area_type}
                  {!area.is_active ? ' (inactive)' : ''}
                </Text>
                <Text style={{color: colors.textSecondary, marginTop: 4}}>
                  {categoryName(area.service_category_id)}
                  {area.radius_meters
                    ? ` · ${formatRadiusKmLabel(area.radius_meters)}`
                    : ''}
                </Text>
              </View>
            ))}
          </View>
        ) : null}
      </ScrollView>

      <LocationRecoveryModal
        visible={locationModal != null}
        errorCode={locationModal?.code ?? 'unavailable'}
        busy={saving}
        hasSavedArea={locationModal?.hasSavedArea ?? false}
        testID="coverage-location-recovery"
        onTryAgain={() => {
          const radius = pendingRadius;
          setLocationModal(null);
          if (radius != null) {
            applyRadius(radius).catch(() => {});
          }
        }}
        onUseSavedArea={() => {
          onUseSavedAreaForCoverage().catch(() => {});
        }}
        onCancel={() => {
          setLocationModal(null);
          setPendingRadius(null);
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  center: {flex: 1, alignItems: 'center', justifyContent: 'center'},
  content: {padding: 24, paddingBottom: 80},
  title: {fontWeight: '700', marginBottom: 16},
  avatarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    marginBottom: 20,
  },
  photoBtn: {
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  card: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 12,
  },
  badge: {
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  section: {
    fontWeight: '700',
    fontSize: 16,
    marginBottom: 8,
    marginTop: 8,
  },
  radiusRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  radiusBtn: {
    borderWidth: 2,
    borderRadius: 12,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 72,
  },
  updateBtn: {
    marginTop: 14,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  area: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
  },
});
