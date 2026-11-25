import React, {useCallback, useState} from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useFocusEffect} from '@react-navigation/native';
import {useTaxonomy} from '../../hooks/useTaxonomy';
import {
  getProviderOnboardingState,
  listProviderCoverage,
  startProviderOnboarding,
  type ProviderCoverageArea,
  type ProviderOnboardingProfile,
} from '../../lib/api';
import {useTheme} from '../../theme/ThemeProvider';

export function ProviderProfileScreen() {
  const {colors, tokens} = useTheme();
  const {categories} = useTaxonomy();
  const [profile, setProfile] = useState<ProviderOnboardingProfile | null>(
    null,
  );
  const [coverage, setCoverage] = useState<ProviderCoverageArea[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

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
        setCoverage(areas.data.coverage ?? []);
      } else {
        setCoverage([]);
      }
    } catch {
      setError('Could not load your profile.');
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load().catch(() => {});
    }, [load]),
  );

  const categoryName = (id: number | null) => {
    if (id == null) {
      return 'All services';
    }
    return categories.find(c => c.id === id)?.name ?? `Service #${id}`;
  };

  const serviceIds = Array.from(
    new Set(
      coverage
        .map(c => c.service_category_id)
        .filter((id): id is number => typeof id === 'number'),
    ),
  );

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
            {profile?.is_mobile ? (
              <View
                style={[
                  styles.badge,
                  {backgroundColor: colors.brandDeepBlue},
                ]}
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
          <Text style={{color: colors.textSecondary, marginTop: 8}}>
            Editing services and coverage arrives in the next update.
          </Text>
        </View>

        <Text style={[styles.section, {color: colors.textPrimary}]}>
          Services
        </Text>
        {serviceIds.length === 0 ? (
          <Text style={{color: colors.textSecondary}}>
            No services linked yet. Add coverage to choose services.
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
        {coverage.length === 0 ? (
          <Text style={{color: colors.textSecondary}}>
            No coverage areas yet.
          </Text>
        ) : (
          coverage.map(area => (
            <View
              key={area.id}
              style={[
                styles.area,
                {
                  borderColor: colors.border,
                  backgroundColor: colors.surfaceMuted,
                },
              ]}>
              <Text style={{color: colors.textPrimary, fontWeight: '700'}}>
                {area.named_area || area.area_type}
                {!area.is_active ? ' (inactive)' : ''}
              </Text>
              <Text style={{color: colors.textSecondary, marginTop: 4}}>
                {categoryName(area.service_category_id)}
                {area.radius_meters
                  ? ` · ${area.radius_meters}m radius`
                  : ''}
              </Text>
            </View>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  center: {flex: 1, alignItems: 'center', justifyContent: 'center'},
  content: {padding: 24, paddingBottom: 40},
  title: {fontWeight: '700', marginBottom: 16},
  card: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 16,
    marginBottom: 24,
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
  area: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
  },
});
