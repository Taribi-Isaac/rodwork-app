import React, {useCallback, useEffect, useRef, useState} from 'react';
import {
  Alert,
  ImageBackground,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import {useTheme} from '../theme/ThemeProvider';
import {AreaPickerModal} from '../components/AreaPickerModal';
import {LocationPermissionPrompt} from '../components/LocationPermissionPrompt';
import {
  FALLBACK_CATEGORIES,
  initialForCategoryLabel,
  tintForCategoryKey,
} from '../data/fallbackCategories';
import {useTaxonomy} from '../hooks/useTaxonomy';
import {
  cacheGpsLocation,
  getCurrentLocation,
  loadCachedSearchLocation,
  requestLocationPermission,
  setManualLocation,
  type SearchLocation,
} from '../lib/location';
import type {DiscoverStackParamList} from '../navigation/types';

const HERO_IMAGE = require('../assets/artisans/female-artisan-on-vest.jpg');

type Props = NativeStackScreenProps<DiscoverStackParamList, 'DiscoverHome'>;

type PendingSearch = {
  q?: string;
  service_category_id?: number;
  categoryLabel?: string;
};

type GridCategory = {
  key: string;
  label: string;
  service_category_id?: number;
};

export function DiscoverHomeScreen({navigation}: Props) {
  const {colors, tokens} = useTheme();
  const {categories: taxonomyCategories, isLoading: taxonomyLoading} =
    useTaxonomy();
  const [query, setQuery] = useState('');
  const [location, setLocation] = useState<SearchLocation | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [promptOpen, setPromptOpen] = useState(false);
  const [heroFailed, setHeroFailed] = useState(false);
  const [pendingSearch, setPendingSearch] = useState<PendingSearch | null>(
    null,
  );
  const inputRef = useRef<TextInput>(null);

  useEffect(() => {
    loadCachedSearchLocation().then(setLocation);
  }, []);

  const gridCategories: GridCategory[] =
    taxonomyCategories.length > 0
      ? taxonomyCategories.map(cat => ({
          key: cat.slug,
          label: cat.name,
          service_category_id: cat.id,
        }))
      : FALLBACK_CATEGORIES.map(cat => ({
          key: cat.key,
          label: cat.label,
        }));

  const goToResults = useCallback(
    (loc: SearchLocation, search: PendingSearch) => {
      navigation.navigate('Results', {
        q: search.q,
        service_category_id: search.service_category_id,
        categoryLabel: search.categoryLabel,
        lat: loc.lat,
        lng: loc.lng,
        areaLabel: loc.areaLabel,
      });
    },
    [navigation],
  );

  const beginSearch = (search: PendingSearch) => {
    if (location) {
      goToResults(location, search);
      return;
    }
    setPendingSearch(search);
    setPromptOpen(true);
  };

  const onVoicePress = () => {
    Alert.alert(
      'Voice search',
      "Voice search is being completed in this release. For now, please type what you need below. Voice will be ready when Rodwork launches.",
      [{text: 'OK', onPress: () => inputRef.current?.focus()}],
    );
  };

  const onSearch = () => {
    const q = query.trim();
    if (!q) {
      inputRef.current?.focus();
      return;
    }
    beginSearch({q});
  };

  const onCategoryPress = (cat: GridCategory) => {
    if (cat.service_category_id != null) {
      beginSearch({
        service_category_id: cat.service_category_id,
        categoryLabel: cat.label,
      });
      return;
    }
    // Fallback grid (taxonomy unavailable): degrade to q + label only.
    beginSearch({q: cat.label, categoryLabel: cat.label});
  };

  const onUseLocationFromPrompt = async () => {
    setPromptOpen(false);
    const permission = await requestLocationPermission();
    if (permission !== 'granted') {
      setPickerOpen(true);
      return;
    }
    const coords = await getCurrentLocation();
    if (!coords) {
      setPickerOpen(true);
      return;
    }
    const loc = await cacheGpsLocation(coords);
    setLocation(loc);
    if (pendingSearch) {
      goToResults(loc, pendingSearch);
      setPendingSearch(null);
    }
  };

  const onChooseAreaFromPrompt = () => {
    setPromptOpen(false);
    setPickerOpen(true);
  };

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
    if (pendingSearch) {
      goToResults(loc, pendingSearch);
      setPendingSearch(null);
    }
  };

  const areaDisplay =
    location?.areaLabel && location.areaLabel !== 'your current location'
      ? location.areaLabel
      : location
        ? 'your current location'
        : null;

  return (
    <SafeAreaView
      style={[styles.root, {backgroundColor: colors.surface}]}
      edges={['top', 'left', 'right']}
      testID="screen-DiscoverHome">
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 8 : 0}>
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag">
          {heroFailed ? (
            <View
              style={[
                styles.hero,
                {backgroundColor: colors.brandDeepBlue},
              ]}
              testID="discover-hero-fallback">
              <Text style={styles.heroBrand}>Rodwork</Text>
            </View>
          ) : (
            <ImageBackground
              source={HERO_IMAGE}
              style={styles.hero}
              imageStyle={styles.heroImage}
              resizeMode="cover"
              onError={() => setHeroFailed(true)}
              testID="discover-hero">
              <View style={styles.heroScrim}>
                <Text style={styles.heroBrand}>Rodwork</Text>
              </View>
            </ImageBackground>
          )}

          <View style={styles.voiceBlock}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Voice search. Tap to use voice."
              onPress={onVoicePress}
              style={[
                styles.micOuter,
                {
                  borderColor: colors.brandCyan,
                  minHeight: 104,
                  minWidth: 104,
                  ...tokens.shadow.elevated,
                },
              ]}>
              <View
                style={[
                  styles.micInner,
                  {backgroundColor: tokens.gradients.primaryButton.solid},
                ]}>
                <Text style={styles.micGlyph} accessible={false}>
                  🎤
                </Text>
              </View>
            </Pressable>
            <Text
              style={[
                styles.voiceLabel,
                {
                  color: colors.textPrimary,
                  fontSize: tokens.typography.sizeMd,
                },
              ]}>
              Tell us what service you need
            </Text>
            <Text style={[styles.voiceHint, {color: colors.textSecondary}]}>
              Try: &apos;I need an electrician near me&apos;
            </Text>
          </View>

          <Text style={[styles.fieldLabel, {color: colors.textSecondary}]}>
            Or type your search
          </Text>
          <View
            style={[
              styles.searchCard,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                ...tokens.shadow.soft,
              },
            ]}>
            <TextInput
              ref={inputRef}
              value={query}
              onChangeText={setQuery}
              placeholder="What service do you need?"
              placeholderTextColor={colors.textSecondary}
              accessibilityLabel="Search for a service"
              returnKeyType="search"
              onSubmitEditing={onSearch}
              style={[
                styles.searchInput,
                {
                  color: colors.textPrimary,
                  minHeight: tokens.touch.minTouch,
                },
              ]}
            />
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Search"
            onPress={onSearch}
            style={[
              styles.searchBtn,
              {
                backgroundColor: tokens.gradients.primaryButton.solid,
                minHeight: tokens.touch.minTouch,
                ...tokens.shadow.soft,
              },
            ]}>
            <Text style={[styles.searchBtnText, {color: colors.textOnBrand}]}>
              Search
            </Text>
          </Pressable>

          <View
            style={[
              styles.locationRow,
              {
                borderColor: colors.border,
                backgroundColor: colors.surfaceMuted,
                minHeight: tokens.touch.minTouch,
              },
            ]}
            testID="location-status-row">
            <Text style={{fontSize: 18}} accessible={false}>
              📍
            </Text>
            <View style={styles.locationTextWrap}>
              {areaDisplay ? (
                <Text style={{color: colors.textPrimary, fontSize: 15}}>
                  Searching near: {areaDisplay}
                </Text>
              ) : (
                <>
                  <Text style={{color: colors.textPrimary, fontSize: 15}}>
                    Set your area
                  </Text>
                  <Text style={{color: colors.textSecondary, fontSize: 13}}>
                    Tap Search to use your location, or choose an area.
                  </Text>
                </>
              )}
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={areaDisplay ? 'Change area' : 'Set area'}
              onPress={() => setPickerOpen(true)}
              hitSlop={8}
              style={{
                minHeight: tokens.touch.minTouch,
                justifyContent: 'center',
              }}>
              <Text style={{color: colors.brandDeepBlue, fontWeight: '600'}}>
                {areaDisplay ? 'Change' : 'Set area'}
              </Text>
            </Pressable>
          </View>

          <Text
            style={[
              styles.sectionTitle,
              {
                color: colors.textPrimary,
                fontSize: tokens.typography.sizeLg,
              },
            ]}>
            Browse by category
          </Text>
          <View style={styles.grid} testID="category-grid">
            {taxonomyLoading && taxonomyCategories.length === 0
              ? null
              : gridCategories.map(cat => {
                  const tint = tintForCategoryKey(cat.key);
                  return (
                    <Pressable
                      key={cat.key}
                      accessibilityRole="button"
                      accessibilityLabel={`${cat.label} category`}
                      testID={
                        cat.service_category_id != null
                          ? `category-${cat.service_category_id}`
                          : `category-fallback-${cat.key}`
                      }
                      onPress={() => onCategoryPress(cat)}
                      style={[
                        styles.gridCell,
                        {
                          borderColor: colors.border,
                          backgroundColor: colors.surface,
                          minHeight: tokens.touch.minTouch + 24,
                          ...tokens.shadow.soft,
                        },
                      ]}>
                      <View
                        style={[
                          styles.catCircle,
                          {backgroundColor: tint},
                        ]}>
                        <Text style={styles.catInitial} accessible={false}>
                          {initialForCategoryLabel(cat.label)}
                        </Text>
                      </View>
                      <Text
                        style={{
                          color: colors.textPrimary,
                          fontSize: tokens.typography.sizeSm,
                          textAlign: 'center',
                          fontWeight: '600',
                        }}>
                        {cat.label}
                      </Text>
                    </Pressable>
                  );
                })}
          </View>

          <Text style={[styles.footer, {color: colors.textSecondary}]}>
            Rodwork helps you find and contact providers directly. We do not
            book, complete, or pay for jobs.
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>

      <LocationPermissionPrompt
        visible={promptOpen}
        onUseLocation={onUseLocationFromPrompt}
        onChooseArea={onChooseAreaFromPrompt}
        onClose={() => setPromptOpen(false)}
      />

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
  scroll: {paddingBottom: 40},
  hero: {
    height: 160,
    marginHorizontal: 0,
    justifyContent: 'flex-end',
  },
  heroImage: {
    borderBottomLeftRadius: 0,
    borderBottomRightRadius: 0,
  },
  heroScrim: {
    backgroundColor: 'rgba(0,0,102,0.45)',
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  heroBrand: {
    color: '#FFFFFF',
    fontSize: 22,
    fontWeight: '700',
  },
  voiceBlock: {
    alignItems: 'center',
    paddingVertical: 24,
    paddingHorizontal: 16,
  },
  micOuter: {
    borderRadius: 999,
    borderWidth: 4,
    padding: 4,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  micInner: {
    width: 92,
    height: 92,
    borderRadius: 46,
    alignItems: 'center',
    justifyContent: 'center',
  },
  micGlyph: {fontSize: 40},
  voiceLabel: {
    marginTop: 12,
    fontWeight: '600',
    textAlign: 'center',
  },
  voiceHint: {
    marginTop: 4,
    fontSize: 13,
    textAlign: 'center',
  },
  fieldLabel: {
    paddingHorizontal: 16,
    marginBottom: 6,
    fontSize: 13,
  },
  searchCard: {
    marginHorizontal: 16,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 8,
    overflow: 'hidden',
  },
  searchInput: {
    paddingHorizontal: 14,
    fontSize: 16,
  },
  searchBtn: {
    marginHorizontal: 16,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  searchBtnText: {
    fontSize: 16,
    fontWeight: '700',
  },
  locationRow: {
    marginHorizontal: 16,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 24,
    paddingVertical: 8,
  },
  locationTextWrap: {flex: 1},
  sectionTitle: {
    paddingHorizontal: 16,
    fontWeight: '700',
    marginBottom: 12,
  },
  grid: {
    paddingHorizontal: 12,
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  gridCell: {
    width: '46%',
    marginHorizontal: '2%',
    marginBottom: 12,
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  catCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  catInitial: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '700',
  },
  footer: {
    paddingHorizontal: 16,
    paddingTop: 8,
    fontSize: 13,
    lineHeight: 18,
    textAlign: 'center',
  },
});
