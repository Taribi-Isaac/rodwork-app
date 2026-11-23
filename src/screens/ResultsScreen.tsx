import React, {useCallback, useEffect, useState} from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import {useTheme} from '../theme/ThemeProvider';
import {AreaPickerModal} from '../components/AreaPickerModal';
import {
  discoverProviders,
  formatDistanceKm,
  type DiscoveryProvider,
} from '../lib/api';
import {loadSearchArea, saveSearchArea, type SearchArea} from '../lib/searchArea';
import type {DiscoverStackParamList} from '../navigation/types';

type Props = NativeStackScreenProps<DiscoverStackParamList, 'Results'>;

type LoadState = 'need_area' | 'loading' | 'error' | 'empty' | 'success';

const ROW_HEIGHT = 88;

export function ResultsScreen({navigation, route}: Props) {
  const {colors, tokens} = useTheme();
  const textQuery = route.params.q?.trim() || undefined;
  const categoryLabel = route.params.categoryLabel;
  const [area, setArea] = useState<SearchArea | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [state, setState] = useState<LoadState>('loading');
  const [providers, setProviders] = useState<DiscoveryProvider[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const fetchProviders = useCallback(
    async (searchArea: SearchArea) => {
      setState('loading');
      setErrorMessage(null);
      const result = await discoverProviders({
        lat: searchArea.lat,
        lng: searchArea.lng,
        radius_km: 25,
        limit: 20,
        service_category_id: route.params.service_category_id,
        // Text search from Discover input; category taps may also pass q as label.
        q: textQuery,
      });

      if (!result.ok) {
        if (result.error.code === 'location_required' || result.status === 422) {
          setErrorMessage(result.error.message);
          setState('need_area');
          setPickerOpen(true);
          return;
        }
        setErrorMessage(
          "We couldn't load providers. Check your connection and try again.",
        );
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
      const stored = await loadSearchArea();
      if (cancelled) {
        return;
      }
      if (!stored) {
        setState('need_area');
        return;
      }
      setArea(stored);
      await fetchProviders(stored);
    })();
    return () => {
      cancelled = true;
    };
  }, [fetchProviders]);

  const onAreaSelected = async (selected: SearchArea) => {
    await saveSearchArea(selected);
    setArea(selected);
    setPickerOpen(false);
    await fetchProviders(selected);
  };

  const onRefresh = async () => {
    if (!area) {
      return;
    }
    setRefreshing(true);
    await fetchProviders(area);
    setRefreshing(false);
  };

  const renderRow = ({item}: {item: DiscoveryProvider}) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${item.display_name ?? 'Provider'}, ${formatDistanceKm(
        item.approximate_distance_km,
      )}`}
      onPress={() => navigation.navigate('ProviderDetail', {provider: item})}
      style={[
        styles.row,
        {
          borderColor: colors.border,
          backgroundColor: colors.surface,
          minHeight: tokens.touch.minTouch,
          height: ROW_HEIGHT,
        },
      ]}>
      <View style={styles.rowBody}>
        <Text
          style={{
            color: colors.textPrimary,
            fontSize: tokens.typography.sizeMd,
            fontWeight: '700',
          }}
          numberOfLines={1}>
          {item.display_name ?? 'Provider'}
        </Text>
        <Text style={{color: colors.textSecondary, fontSize: 14}}>
          {formatDistanceKm(item.approximate_distance_km)}
        </Text>
        <View style={styles.metaRow}>
          <Text style={{color: colors.textSecondary, fontSize: 13}} numberOfLines={1}>
            {item.availability_label}
          </Text>
          {item.is_live_nearby ? (
            <View
              style={[styles.livePill, {backgroundColor: colors.brandCyan}]}>
              <Text style={{color: colors.brandDeepBlue, fontWeight: '700', fontSize: 12}}>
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
    <View style={[styles.root, {backgroundColor: colors.surfaceMuted}]}>
      {state === 'need_area' ? (
        <View style={styles.center}>
          <Text style={[styles.message, {color: colors.textPrimary}]}>
            Choose your area to see nearby providers
          </Text>
          {errorMessage ? (
            <Text style={{color: colors.danger, marginBottom: 12}}>
              {errorMessage}
            </Text>
          ) : null}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Set area"
            onPress={() => setPickerOpen(true)}
            style={[
              styles.btn,
              {
                backgroundColor: colors.brandDeepBlue,
                minHeight: tokens.touch.minTouch,
              },
            ]}>
            <Text style={{color: colors.textOnBrand, fontWeight: '600'}}>
              Set area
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
            onPress={() => area && fetchProviders(area)}
            style={[
              styles.btn,
              {
                backgroundColor: colors.brandDeepBlue,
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
        <View style={styles.center}>
          <Text
            style={[styles.message, {color: colors.textPrimary}]}
            testID="results-empty-copy">
            {categoryLabel
              ? `No ${categoryLabel} providers found near ${area?.areaLabel ?? 'your area'}. Try a different area or browse other categories.`
              : `No providers found for '${textQuery ?? 'providers'}' near ${area?.areaLabel ?? 'your area'}. Try a different service or area.`}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Change area"
            onPress={() => setPickerOpen(true)}
            style={[
              styles.btn,
              {
                backgroundColor: colors.brandDeepBlue,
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
          getItemLayout={(_data, index) => ({
            length: ROW_HEIGHT + 8,
            offset: (ROW_HEIGHT + 8) * index,
            index,
          })}
          contentContainerStyle={{padding: 16}}
          ItemSeparatorComponent={() => <View style={{height: 8}} />}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
          }
        />
      ) : null}

      <AreaPickerModal
        visible={pickerOpen}
        onClose={() => setPickerOpen(false)}
        onSelect={onAreaSelected}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {flex: 1},
  center: {
    flex: 1,
    padding: 24,
    justifyContent: 'center',
  },
  message: {
    fontSize: 16,
    marginBottom: 16,
    textAlign: 'center',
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
    borderRadius: 12,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
  },
  rowBody: {flex: 1, paddingVertical: 10, gap: 2},
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 2,
  },
  livePill: {
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
});
