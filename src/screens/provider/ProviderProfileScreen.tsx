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
import {useTaxonomy} from '../../hooks/useTaxonomy';
import {
  deleteProviderPhoto,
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
  requestLocationPermission,
} from '../../lib/location';
import {formatRadiusKmLabel} from '../../lib/providerGps';
import {PremiumBadge} from '../../components/PremiumBadge';
import {ProviderAvatar} from '../../components/ProviderAvatar';
import {useTheme} from '../../theme/ThemeProvider';

const RADIUS_OPTIONS_M = [5000, 10000, 15000, 25000];

export function ProviderProfileScreen() {
  const {colors, tokens} = useTheme();
  const {categories} = useTaxonomy();
  const [profile, setProfile] = useState<ProviderOnboardingProfile | null>(
    null,
  );
  const [coverage, setCoverageState] = useState<ProviderCoverageArea[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [updatingRadius, setUpdatingRadius] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      let state = await getProviderOnboardingState();
      if (!state.ok) {
        state = await startProviderOnboarding();
      }
      if (!state.ok) {
        setError(state.error.message);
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
      setError('Could not load your profile.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load().catch(() => {});
  }, [load]);

  const categoryName = (id: number | null) => {
    if (id == null) {
      return 'All services';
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
    setError(null);
    setToast(null);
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
      setError(picked.errorMessage || 'Could not read the selected photo.');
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
        setError(result.error.message);
        return;
      }
      setToast('Profile photo updated.');
      await load();
    } finally {
      setPhotoBusy(false);
    }
  };

  const removePhoto = async () => {
    setPhotoBusy(true);
    setError(null);
    setToast(null);
    try {
      const result = await deleteProviderPhoto('profile');
      if (!result.ok) {
        setError(result.error.message);
        return;
      }
      setToast('Profile photo removed.');
      await load();
    } finally {
      setPhotoBusy(false);
    }
  };

  const applyRadius = async (radiusMeters: number) => {
    setSaving(true);
    setError(null);
    setToast(null);
    try {
      const permission = await requestLocationPermission();
      if (permission !== 'granted') {
        setError('Allow location access to set where you serve.');
        return;
      }
      const coords = await getCurrentLocation();
      if (!coords) {
        setError('Could not read your location. Try again outdoors.');
        return;
      }
      const result = await setCoverage(radiusMeters, coords.lat, coords.lng);
      if (!result.ok) {
        setError(result.error.message);
        return;
      }
      setToast(`You now serve a ${formatRadiusKmLabel(radiusMeters)} area.`);
      setUpdatingRadius(false);
      await load();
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
        <Text
          style={[
            styles.title,
            {color: colors.textPrimary, fontSize: tokens.typography.sizeXl},
          ]}>
          Profile
        </Text>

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
            {profile?.profile_photo_url ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Remove Photo"
                testID="remove-photo-button"
                disabled={photoBusy}
                onPress={() => {
                  removePhoto().catch(() => {});
                }}>
                <Text style={{color: colors.danger, fontWeight: '700'}}>
                  Remove Photo
                </Text>
              </Pressable>
            ) : null}
          </View>
        </View>

        {error ? (
          <View style={{marginBottom: 16}}>
            <Text style={{color: colors.danger, marginBottom: 8}}>{error}</Text>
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
            No services linked yet. Coverage can cover all services for now.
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

      {toast ? (
        <View
          style={[styles.toast, {backgroundColor: colors.brandDeepBlue}]}
          testID="coverage-success-toast">
          <Text style={{color: colors.textOnBrand, fontWeight: '700'}}>
            {toast}
          </Text>
        </View>
      ) : null}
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
  toast: {
    position: 'absolute',
    left: 24,
    right: 24,
    bottom: 24,
    borderRadius: 12,
    padding: 14,
  },
});
