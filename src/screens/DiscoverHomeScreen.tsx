import React, {useCallback, useEffect, useRef, useState} from 'react';
import {
  Alert,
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
  cacheGpsLocation,
  getCurrentLocation,
  loadCachedSearchLocation,
  requestLocationPermission,
  setManualLocation,
  type SearchLocation,
} from '../lib/location';
import type {DiscoverStackParamList} from '../navigation/types';

type Props = NativeStackScreenProps<DiscoverStackParamList, 'DiscoverHome'>;

const CATEGORIES = [
  {key: 'electrician', label: 'Electrician', icon: '⚡'},
  {key: 'plumber', label: 'Plumber', icon: '🔧'},
  {key: 'mechanic', label: 'Mechanic', icon: '🚗'},
  {key: 'cleaner', label: 'Cleaner', icon: '🧹'},
  {key: 'carpenter', label: 'Carpenter', icon: '🪚'},
  {key: 'ac', label: 'AC Technician', icon: '❄️'},
] as const;

export function DiscoverHomeScreen({navigation}: Props) {
  const {colors, tokens} = useTheme();
  const [query, setQuery] = useState('');
  const [location, setLocation] = useState<SearchLocation | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [promptOpen, setPromptOpen] = useState(false);
  const [pendingQuery, setPendingQuery] = useState<string | undefined>();
  const [pendingCategoryLabel, setPendingCategoryLabel] = useState<
    string | undefined
  >();
  const inputRef = useRef<TextInput>(null);

  useEffect(() => {
    loadCachedSearchLocation().then(setLocation);
  }, []);

  const goToResults = useCallback(
    (
      q: string | undefined,
      loc: SearchLocation,
      categoryLabel?: string,
    ) => {
      navigation.navigate('Results', {
        q,
        categoryLabel,
        lat: loc.lat,
        lng: loc.lng,
        areaLabel: loc.areaLabel,
      });
    },
    [navigation],
  );

  const beginSearch = (q: string | undefined, categoryLabel?: string) => {
    if (location) {
      goToResults(q, location, categoryLabel);
      return;
    }
    setPendingQuery(q);
    setPendingCategoryLabel(categoryLabel);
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
    beginSearch(q);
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
    goToResults(pendingQuery, loc, pendingCategoryLabel);
    setPendingQuery(undefined);
    setPendingCategoryLabel(undefined);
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
    if (pendingQuery || pendingCategoryLabel) {
      goToResults(pendingQuery, loc, pendingCategoryLabel);
      setPendingQuery(undefined);
      setPendingCategoryLabel(undefined);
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
          <View style={styles.voiceBlock}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Voice search. Tap to use voice."
              onPress={onVoicePress}
              style={[
                styles.micOuter,
                {
                  borderColor: colors.brandCyan,
                  minHeight: 88,
                  minWidth: 88,
                },
              ]}>
              <View
                style={[
                  styles.micInner,
                  {backgroundColor: colors.brandDeepBlue},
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
                borderColor: colors.border,
                color: colors.textPrimary,
                minHeight: tokens.touch.minTouch,
              },
            ]}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Search"
            onPress={onSearch}
            style={[
              styles.searchBtn,
              {
                backgroundColor: colors.brandDeepBlue,
                minHeight: tokens.touch.minTouch,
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
              style={{minHeight: tokens.touch.minTouch, justifyContent: 'center'}}>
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
          <View style={styles.grid}>
            {CATEGORIES.map(cat => (
              <Pressable
                key={cat.key}
                accessibilityRole="button"
                accessibilityLabel={`${cat.label} category`}
                onPress={() => beginSearch(cat.label, cat.label)}
                style={[
                  styles.gridCell,
                  {
                    borderColor: colors.border,
                    backgroundColor: colors.surfaceMuted,
                    minHeight: tokens.touch.minTouch + 24,
                  },
                ]}>
                <Text style={styles.catIcon} accessible={false}>
                  {cat.icon}
                </Text>
                <Text
                  style={{
                    color: colors.textPrimary,
                    fontSize: tokens.typography.sizeSm,
                    textAlign: 'center',
                  }}>
                  {cat.label}
                </Text>
              </Pressable>
            ))}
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
  scroll: {paddingBottom: 40, paddingTop: 16},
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
  },
  micInner: {
    width: 80,
    height: 80,
    borderRadius: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  micGlyph: {fontSize: 32},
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
  searchInput: {
    marginHorizontal: 16,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    fontSize: 16,
    marginBottom: 8,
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
    borderRadius: 12,
    padding: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  catIcon: {fontSize: 22, marginBottom: 6},
  footer: {
    paddingHorizontal: 16,
    paddingTop: 8,
    fontSize: 13,
    lineHeight: 18,
    textAlign: 'center',
  },
});
