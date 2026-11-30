import React, {useCallback, useEffect, useState} from 'react';
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import {useTheme} from '../theme/ThemeProvider';
import {AreaPickerModal} from '../components/AreaPickerModal';
import {
  discoverProviders,
  formatDistanceKm,
  type DiscoveryProvider,
} from '../lib/api';
import {
  loadCachedSearchLocation,
  setManualLocation,
  type SearchLocation,
} from '../lib/location';
import {PremiumBadge} from '../components/PremiumBadge';
import {ProviderAvatar} from '../components/ProviderAvatar';
import {SponsoredBadge} from '../components/SponsoredBadge';
import type {DiscoverStackParamList} from '../navigation/types';

type Props = NativeStackScreenProps<DiscoverStackParamList, 'Results'>;

type LoadState = 'need_area' | 'loading' | 'error' | 'empty' | 'success';

const ROW_HEIGHT = 96;

export function ResultsScreen({navigation, route}: Props) {
  const {colors, tokens} = useTheme();
  const textQuery = route.params.q?.trim() || undefined;
  const categoryLabel = route.params.categoryLabel;
  const [location, setLocation] = useState<SearchLocation | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [state, setState] = useState<LoadState>('loading');
  const [providers, setProviders] = useState<DiscoveryProvider[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const fetchProviders = useCallback(
    async (searchLoc: SearchLocation) => {
      setState('loading');
      setErrorMessage(null);
      const result = await discoverProviders({
        lat: searchLoc.lat,
        lng: searchLoc.lng,
        radius_km: 25,
        limit: 20,
        service_category_id: route.params.service_category_id,
        q: textQuery,
        location_source: searchLoc.source,
      });

      if (!result.ok) {
        if (result.error.code === 'location_required' || result.status === 422) {
          setErrorMessage(result.error.message);
          setState('need_area');
          setPickerOpen(true);
          return;
        }
        if (
          typeof __DEV__ !== 'undefined' &&
          __DEV__ &&
          (result.error.code === 'network_error' || result.status === 0)
        ) {
          setErrorMessage(
            "Couldn't reach the API. On a physical Android device run `adb reverse tcp:8000 tcp:8000` (or set DEV_API_BASE_URL_OVERRIDE to your Mac LAN IP), and ensure `php artisan serve --host=0.0.0.0 --port=8000` is running.",
          );
        } else {
          setErrorMessage(
            "We couldn't load providers. Check your connection and try again.",
          );
        }
        setState('error');
        return;
      }

      const rows = result.data.data ?? [];
      setProviders(rows);
      setState(rows.length === 0 ? 'empty' : 'success');
    },
    [route.params.service_category_id, textQuery],
  );

  useEffect(() => {
    let cancelled = false;
    (async () => {
      let loc: SearchLocation | null = null;
      if (
        typeof route.params.lat === 'number' &&
        typeof route.params.lng === 'number'
      ) {
        loc = {
          lat: route.params.lat,
          lng: route.params.lng,
          source: 'cached',
          areaLabel: route.params.areaLabel ?? 'your current location',
        };
      } else {
        loc = await loadCachedSearchLocation();
      }
      if (cancelled) {
        return;
      }
      if (!loc) {
        setState('need_area');
        return;
      }
      setLocation(loc);
      await fetchProviders(loc);
    })();
    return () => {
      cancelled = true;
    };
  }, [fetchProviders, route.params.areaLabel, route.params.lat, route.params.lng]);

  const onAreaSelected = async (selected: {
    lat: number;
    lng: number;
    areaLabel: string;
  }) => {
    await setManualLocation(selected);
    const loc: SearchLocation = {
      lat: selected.lat,
      lng: selected.lng,
      source: 'manual',
      areaLabel: selected.areaLabel,
    };
    setLocation(loc);
    setPickerOpen(false);
    await fetchProviders(loc);
  };

  const onRefresh = async () => {
    if (!location) {
      return;
    }
    setRefreshing(true);
    await fetchProviders(location);
    setRefreshing(false);
  };

  const areaLabel =
    location?.areaLabel ?? route.params.areaLabel ?? 'your area';

  const renderRow = ({item}: {item: DiscoveryProvider}) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${item.display_name ?? 'Provider'}, ${formatDistanceKm(
        item.approximate_distance_km,
      )}`}
      onPress={() =>
        navigation.navigate('ProviderDetail', {
          provider: item,
          service_category_id: route.params.service_category_id,
        })
      }
      style={[
        styles.row,
        {
          borderColor: colors.border,
          backgroundColor: colors.surface,
          minHeight: Math.max(tokens.touch.minTouch, ROW_HEIGHT),
          ...tokens.shadow.soft,
        },
      ]}>
      <ProviderAvatar
        name={item.display_name}
        photoUrl={item.profile_photo_url}
        size={48}
        testID={`result-avatar-${item.provider_id}`}
      />
      <View style={styles.rowBody}>
        <View style={styles.nameRow}>
          <Text
            style={{
              color: colors.textPrimary,
              fontSize: tokens.typography.sizeMd,
              fontWeight: '700',
              flexWrap: 'wrap',
              flexShrink: 1,
            }}>
            {item.display_name ?? 'Provider'}
          </Text>
          {item.is_sponsored ? <SponsoredBadge /> : null}
          {item.is_premium ? <PremiumBadge /> : null}
        </View>
        <View style={styles.distanceRow}>
          <Text style={styles.pin} accessible={false}>
            📍
          </Text>
          <Text style={{color: colors.textSecondary, fontSize: 14}}>
            {formatDistanceKm(item.approximate_distance_km)}
          </Text>
        </View>
        <View style={[styles.metaRow, {flexWrap: 'wrap'}]}>
          <Text
            style={{
              color: colors.textSecondary,
              fontSize: 13,
              flexShrink: 1,
              flexWrap: 'wrap',
            }}>
            {item.availability_label}
          </Text>
          {item.is_live_nearby ? (
            <View
              style={[styles.livePill, {backgroundColor: colors.brandCyan}]}
              testID="live-now-badge"
              accessibilityLabel="Live now">
              <Text
                style={{
                  // Deep blue on cyan — WCAG AA (~8:1). White on cyan fails.
                  color: colors.brandDeepBlue,
                  fontWeight: '700',
                  fontSize: 12,
                }}>
                Live now
              </Text>
            </View>
          ) : null}
        </View>
      </View>
      <Text style={{color: colors.textSecondary, fontSize: 22}} accessible={false}>
        ›
      </Text>
    </Pressable>
  );

  return (
    <SafeAreaView
      style={[styles.root, {backgroundColor: colors.surfaceMuted}]}
      edges={['left', 'right', 'bottom']}
      testID="screen-Results">
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {state === 'need_area' ? (
          <View style={styles.center} testID="results-need-area">
            <Text style={[styles.message, {color: colors.textPrimary}]}>
              Please choose an area to see nearby providers
            </Text>
            {errorMessage ? (
              <Text style={{color: colors.danger, marginBottom: 12}}>
                {errorMessage}
              </Text>
            ) : null}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Choose area"
              onPress={() => setPickerOpen(true)}
              style={[
                styles.btn,
                {
                  backgroundColor: tokens.gradients.primaryButton.solid,
                  minHeight: tokens.touch.minTouch,
                },
              ]}>
              <Text style={{color: colors.textOnBrand, fontWeight: '600'}}>
                Choose area
              </Text>
            </Pressable>
          </View>
        ) : null}

        {state === 'loading' ? (
          <View style={styles.center}>
            <ActivityIndicator color={colors.brandDeepBlue} />
            <Text style={[styles.message, {color: colors.textSecondary}]}>
              Finding providers near you…
            </Text>
            {[0, 1, 2].map(i => (
              <View
                key={i}
                style={[
                  styles.skeleton,
                  {backgroundColor: colors.border, height: ROW_HEIGHT},
                ]}
              />
            ))}
          </View>
        ) : null}

        {state === 'error' ? (
          <View style={styles.center}>
            <Text style={[styles.message, {color: colors.textPrimary}]}>
              {errorMessage ??
                "We couldn't load providers. Check your connection and try again."}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Retry"
              onPress={() => location && fetchProviders(location)}
              style={[
                styles.btn,
                {
                  backgroundColor: tokens.gradients.primaryButton.solid,
                  minHeight: tokens.touch.minTouch,
                },
              ]}>
              <Text style={{color: colors.textOnBrand, fontWeight: '600'}}>
                Retry
              </Text>
            </Pressable>
          </View>
        ) : null}

        {state === 'empty' ? (
          <View style={styles.center} testID="results-empty">
            <Text
              style={[styles.message, {color: colors.textPrimary}]}
              testID="results-empty-copy">
              {categoryLabel
                ? `No ${categoryLabel} providers found near ${areaLabel}. Try a different area or browse categories.`
                : `No providers found for '${textQuery ?? 'providers'}' near ${areaLabel}. Try a different area or browse categories.`}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Change area"
              onPress={() => setPickerOpen(true)}
              style={[
                styles.btn,
                {
                  backgroundColor: tokens.gradients.primaryButton.solid,
                  minHeight: tokens.touch.minTouch,
                  marginBottom: 8,
                },
              ]}>
              <Text style={{color: colors.textOnBrand, fontWeight: '600'}}>
                Change area
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Browse categories"
              onPress={() => navigation.navigate('DiscoverHome')}
              style={[
                styles.btnOutline,
                {
                  borderColor: colors.brandDeepBlue,
                  minHeight: tokens.touch.minTouch,
                },
              ]}>
              <Text style={{color: colors.brandDeepBlue, fontWeight: '600'}}>
                Browse categories
              </Text>
            </Pressable>
          </View>
        ) : null}

        {state === 'success' ? (
          <FlatList
            data={providers}
            keyExtractor={item => String(item.provider_id)}
            renderItem={renderRow}
            initialNumToRender={10}
            windowSize={7}
            keyboardDismissMode="on-drag"
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{padding: 16}}
            ItemSeparatorComponent={() => <View style={{height: 10}} />}
            refreshControl={
              <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
            }
          />
        ) : null}
      </KeyboardAvoidingView>

      <AreaPickerModal
        visible={pickerOpen}
        onClose={() => setPickerOpen(false)}
        onSelect={onAreaSelected}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: {flex: 1},
  flex: {flex: 1},
  center: {
    flex: 1,
    padding: 24,
    justifyContent: 'center',
  },
  message: {
    fontSize: 16,
    marginBottom: 16,
    textAlign: 'center',
    lineHeight: 24,
  },
  btn: {
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  btnOutline: {
    borderRadius: 12,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  skeleton: {
    borderRadius: 12,
    marginBottom: 8,
    opacity: 0.5,
  },
  row: {
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  rowBody: {flex: 1, paddingVertical: 12, gap: 2, paddingRight: 8},
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  distanceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  pin: {fontSize: 12},
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 2,
  },
  livePill: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
});
