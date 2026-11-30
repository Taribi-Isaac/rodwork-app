import React, {useCallback, useEffect, useRef, useState} from 'react';
import {
  ActivityIndicator,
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
  VoicePermissionModal,
  VoiceTranscriptModal,
} from '../components/VoiceTranscriptModal';
import {
  FALLBACK_CATEGORIES,
  initialForCategoryLabel,
  tintForCategoryKey,
} from '../data/fallbackCategories';
import {buildCityLookupMap} from '../data/nigerianCities';
import {useTaxonomy} from '../hooks/useTaxonomy';
import {useVoiceSearch} from '../hooks/useVoiceSearch';
import {useLocationContext} from '../contexts/LocationContext';
import {searchByVoice} from '../lib/api';
import {
  getCurrentLocation,
  isLocationError,
  requestLocationPermission,
  type SearchLocation,
} from '../lib/location';
import type {DiscoverStackParamList} from '../navigation/types';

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
  const {
    location,
    isHydrating,
    setLocation,
  } = useLocationContext();
  const [query, setQuery] = useState('');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [promptOpen, setPromptOpen] = useState(false);
  const [pendingSearch, setPendingSearch] = useState<PendingSearch | null>(
    null,
  );
  const [showTranscript, setShowTranscript] = useState(false);
  const [showMicDenied, setShowMicDenied] = useState(false);
  const [editableTranscript, setEditableTranscript] = useState('');
  const [voiceParsing, setVoiceParsing] = useState(false);
  const [pendingVoiceTranscript, setPendingVoiceTranscript] = useState<
    string | null
  >(null);
  const inputRef = useRef<TextInput>(null);
  const voice = useVoiceSearch();

  // After listening ends with a transcript, open the preview harness.
  useEffect(() => {
    if (
      !voice.isListening &&
      voice.transcript.trim().length > 0 &&
      !voice.error
    ) {
      setEditableTranscript(voice.transcript.trim());
      setShowTranscript(true);
    }
  }, [voice.error, voice.isListening, voice.transcript]);

  useEffect(() => {
    if (voice.error === 'microphone_denied') {
      setShowMicDenied(true);
    }
  }, [voice.error]);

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
    if (isHydrating) {
      setPendingSearch(search);
      return;
    }
    if (location) {
      goToResults(location, search);
      return;
    }
    setPendingSearch(search);
    setPromptOpen(true);
  };

  useEffect(() => {
    if (isHydrating || !pendingSearch) {
      return;
    }
    if (location) {
      goToResults(location, pendingSearch);
      setPendingSearch(null);
      setPromptOpen(false);
    }
  }, [isHydrating, location, pendingSearch, goToResults]);

  const onVoicePress = () => {
    if (voice.isListening) {
      voice.stopListening();
      return;
    }
    setShowTranscript(false);
    voice.startListening();
  };

  const onVoiceEditText = () => {
    setQuery(editableTranscript.trim());
    setShowTranscript(false);
    setPendingVoiceTranscript(null);
    voice.resetTranscript();
    inputRef.current?.focus();
  };

  const runVoiceIntentSearch = async (
    loc: SearchLocation,
    transcript: string,
  ) => {
    setVoiceParsing(true);
    const result = await searchByVoice(
      transcript,
      loc.lat,
      loc.lng,
      buildCityLookupMap(),
      loc.areaLabel,
    );
    setVoiceParsing(false);
    setShowTranscript(false);
    setPendingVoiceTranscript(null);
    voice.resetTranscript();

    if (!result.ok) {
      // Graceful fallback: search with the raw (edited) transcript.
      setQuery(transcript);
      goToResults(loc, {q: transcript});
      return;
    }

    const parsedQ = result.data.parsed_query?.trim() || transcript;
    setQuery(parsedQ);
    setLocation({
      lat: result.data.parsed_lat,
      lng: result.data.parsed_lng,
      source: 'manual',
      areaLabel: result.data.parsed_area_label || loc.areaLabel,
    });
    goToResults(
      {
        lat: result.data.parsed_lat,
        lng: result.data.parsed_lng,
        source: 'manual',
        areaLabel: result.data.parsed_area_label || loc.areaLabel,
      },
      {
        q: parsedQ,
        service_category_id: result.data.service_category_id ?? undefined,
        categoryLabel: parsedQ,
      },
    );
  };

  const onVoiceSearch = () => {
    const transcript = editableTranscript.trim();
    if (!transcript) {
      return;
    }
    if (location) {
      runVoiceIntentSearch(location, transcript);
      return;
    }
    // No GPS/manual area yet — force AreaPicker, then resume voice search.
    setPendingVoiceTranscript(transcript);
    setShowTranscript(false);
    setPickerOpen(true);
  };

  const onVoiceCancel = () => {
    setShowTranscript(false);
    setPendingVoiceTranscript(null);
    setEditableTranscript('');
    voice.resetTranscript();
    voice.clearError();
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
    let coords;
    try {
      coords = await getCurrentLocation();
    } catch (err) {
      if (__DEV__ && isLocationError(err)) {
        // eslint-disable-next-line no-console
        console.log('[discover] location failed', err.code, err.diagnostics);
      }
      setPickerOpen(true);
      return;
    }
    const loc: SearchLocation = {
      lat: coords.lat,
      lng: coords.lng,
      source: 'gps',
      areaLabel: 'your current location',
    };
    await setLocation(loc);
    const saved = loc;
    if (pendingVoiceTranscript) {
      const transcript = pendingVoiceTranscript;
      setPendingVoiceTranscript(null);
      setShowTranscript(true);
      await runVoiceIntentSearch(saved, transcript);
      return;
    }
    if (pendingSearch) {
      goToResults(saved, pendingSearch);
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
    const loc: SearchLocation = {
      lat: selected.lat,
      lng: selected.lng,
      source: 'manual',
      areaLabel: selected.areaLabel,
    };
    await setLocation(loc);
    setPickerOpen(false);
    if (pendingVoiceTranscript) {
      const transcript = pendingVoiceTranscript;
      setPendingVoiceTranscript(null);
      setShowTranscript(true);
      await runVoiceIntentSearch(loc, transcript);
      return;
    }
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
          {/* Voice-first: mic is the top interactive anchor (M8.2 / M10 fix). */}
          <View style={styles.voiceBlock} testID="voice-block">
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                voice.isListening
                  ? 'Stop listening'
                  : 'Voice search. Tap to speak.'
              }
              onPress={onVoicePress}
              testID="voice-mic-button"
              hitSlop={8}
              style={[
                styles.micOuter,
                {
                  borderColor: voice.isListening
                    ? colors.danger
                    : colors.brandCyan,
                  minHeight: 104,
                  minWidth: 104,
                  ...tokens.shadow.elevated,
                },
              ]}>
              <View
                style={[
                  styles.micInner,
                  {
                    backgroundColor: voice.isListening
                      ? colors.danger
                      : tokens.gradients.primaryButton.solid,
                  },
                ]}>
                <Text style={styles.micGlyph} accessible={false}>
                  {voice.isListening ? '⏹' : '🎤'}
                </Text>
              </View>
            </Pressable>
            {voice.isListening ? (
              <View style={styles.listeningRow} testID="voice-listening">
                <Text
                  style={[
                    styles.voiceLabel,
                    {color: colors.danger, fontSize: tokens.typography.sizeMd},
                  ]}>
                  Listening…
                </Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Stop"
                  onPress={() => voice.stopListening()}
                  style={[
                    styles.stopBtn,
                    {
                      borderColor: colors.danger,
                      minHeight: tokens.touch.minTouch,
                    },
                  ]}
                  testID="voice-stop">
                  <Text style={{color: colors.danger, fontWeight: '700'}}>
                    Stop
                  </Text>
                </Pressable>
              </View>
            ) : (
              <>
                <Text
                  style={[
                    styles.voiceLabel,
                    {
                      color: colors.textPrimary,
                      fontSize: tokens.typography.sizeMd,
                      flexWrap: 'wrap',
                    },
                  ]}>
                  Tell us what service you need
                </Text>
                <Text
                  style={[
                    styles.voiceHint,
                    {color: colors.textSecondary, flexWrap: 'wrap'},
                  ]}>
                  Try: &apos;I need an electrician near me&apos;
                </Text>
              </>
            )}
            {voice.error && voice.error !== 'microphone_denied' ? (
              <Text
                style={{color: colors.danger, marginTop: 8, textAlign: 'center'}}
                testID="voice-error">
                {voice.errorMessage}
              </Text>
            ) : null}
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
              placeholderTextColor={colors.textPlaceholder}
              accessibilityLabel="Search for a service"
              accessibilityRole="search"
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
            accessibilityLabel="Search for providers."
            accessibilityState={{disabled: isHydrating}}
            disabled={isHydrating}
            onPress={onSearch}
            testID="discover-search-button"
            style={[
              styles.searchBtn,
              {
                backgroundColor: tokens.gradients.primaryButton.solid,
                minHeight: tokens.touch.minTouch,
                opacity: isHydrating ? 0.7 : 1,
                ...tokens.shadow.soft,
              },
            ]}>
            {isHydrating ? (
              <ActivityIndicator color={colors.textOnBrand} />
            ) : (
              <Text style={[styles.searchBtnText, {color: colors.textOnBrand}]}>
                Search
              </Text>
            )}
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
              {isHydrating ? (
                <Text
                  style={{
                    color: colors.textSecondary,
                    fontSize: 15,
                    flexWrap: 'wrap',
                  }}
                  testID="location-hydrating">
                  Getting your location…
                </Text>
              ) : areaDisplay ? (
                <Text
                  style={{
                    color: colors.textPrimary,
                    fontSize: 15,
                    flexWrap: 'wrap',
                  }}
                  testID="location-searching-near">
                  Searching near: {areaDisplay}
                </Text>
              ) : (
                <>
                  <Text
                    style={{
                      color: colors.textPrimary,
                      fontSize: 15,
                      flexWrap: 'wrap',
                    }}
                    testID="location-set-area">
                    Set your area to see providers
                  </Text>
                  <Text
                    style={{
                      color: colors.textSecondary,
                      fontSize: 13,
                      flexWrap: 'wrap',
                    }}>
                    Tap Search to use your location, or choose an area.
                  </Text>
                </>
              )}
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={areaDisplay ? 'Change area' : 'Set area'}
              onPress={() => setPickerOpen(true)}
              hitSlop={12}
              style={{
                minHeight: tokens.touch.minTouch,
                minWidth: tokens.touch.minTouch,
                justifyContent: 'center',
                alignItems: 'center',
                paddingHorizontal: 8,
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
                      accessibilityLabel={`Browse ${cat.label} providers`}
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
                          minHeight: Math.max(tokens.touch.minTouch + 24, 72),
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
                          flexWrap: 'wrap',
                        }}>
                        {cat.label}
                      </Text>
                    </Pressable>
                  );
                })}
          </View>

          <Text style={[styles.footer, {color: colors.textSecondary}]}>
            Find and call nearby providers. Payment happens between you and
            them.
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

      <VoiceTranscriptModal
        visible={showTranscript}
        transcript={editableTranscript}
        onChangeTranscript={setEditableTranscript}
        onEditText={onVoiceEditText}
        onSearch={onVoiceSearch}
        onCancel={onVoiceCancel}
        isParsing={voiceParsing}
      />

      <VoicePermissionModal
        visible={showMicDenied}
        message={
          voice.errorMessage ??
          'Microphone access is needed for voice search. Please allow it in settings, or use the text search below.'
        }
        onClose={() => {
          setShowMicDenied(false);
          voice.clearError();
          inputRef.current?.focus();
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: {flex: 1},
  flex: {flex: 1},
  scroll: {paddingBottom: 40, paddingTop: 8},
  voiceBlock: {
    alignItems: 'center',
    paddingTop: 16,
    paddingBottom: 24,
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
  listeningRow: {
    marginTop: 12,
    alignItems: 'center',
    gap: 10,
  },
  stopBtn: {
    borderWidth: 1.5,
    borderRadius: 12,
    paddingHorizontal: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  voiceLabel: {
    marginTop: 12,
    fontWeight: '600',
    textAlign: 'center',
    paddingHorizontal: 8,
  },
  voiceHint: {
    marginTop: 4,
    fontSize: 13,
    textAlign: 'center',
    paddingHorizontal: 12,
    lineHeight: 18,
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
    lineHeight: 20,
    textAlign: 'center',
  },
});
