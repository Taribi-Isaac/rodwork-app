import React, {useEffect, useRef, useState} from 'react';
import {
  Alert,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import {useTheme} from '../theme/ThemeProvider';
import {AreaPickerModal} from '../components/AreaPickerModal';
import {loadSearchArea, saveSearchArea, type SearchArea} from '../lib/searchArea';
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

// Chosen once per JS runtime / app launch (Task 3a).
const heroImage =
  Math.random() < 0.5
    ? require('../assets/artisans/female-artisan-on-vest.jpg')
    : require('../assets/artisans/male-artisan-on-coverall.jpg');

export function DiscoverHomeScreen({navigation}: Props) {
  const {colors, tokens} = useTheme();
  const [query, setQuery] = useState('');
  const [area, setArea] = useState<SearchArea | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const inputRef = useRef<TextInput>(null);

  useEffect(() => {
    loadSearchArea().then(setArea);
  }, []);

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
    navigation.navigate('Results', {q});
  };

  const onAreaSelected = async (selected: SearchArea) => {
    await saveSearchArea(selected);
    setArea(selected);
    setPickerOpen(false);
  };

  return (
    <View style={[styles.root, {backgroundColor: colors.surface}]}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <Image
            source={require('../assets/artisans/logo-icon.png')}
            style={styles.logo}
            accessibilityLabel="Rodwork logo"
          />
          <Text
            style={[
              styles.wordmark,
              {color: colors.brandDeepBlue, fontSize: tokens.typography.sizeLg},
            ]}>
            Rodwork
          </Text>
        </View>

        <View style={styles.heroWrap}>
          <Image
            source={heroImage}
            style={styles.hero}
            accessibilityLabel="An artisan at work"
          />
          <View style={styles.heroOverlay}>
            <Text
              style={[
                styles.heroHeadline,
                {color: colors.brandWhite, fontSize: tokens.typography.sizeXl},
              ]}>
              Find a trusted artisan near you
            </Text>
          </View>
        </View>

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
              {color: colors.textPrimary, fontSize: tokens.typography.sizeMd},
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

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={
            area
              ? `Searching near ${area.areaLabel}. Change area`
              : 'Choose your area. Set area'
          }
          onPress={() => setPickerOpen(true)}
          style={[
            styles.locationRow,
            {
              borderColor: colors.border,
              backgroundColor: colors.surfaceMuted,
              minHeight: tokens.touch.minTouch,
            },
          ]}>
          <Text style={{fontSize: 18}} accessible={false}>
            📍
          </Text>
          <View style={styles.locationTextWrap}>
            {area ? (
              <Text style={{color: colors.textPrimary, fontSize: 15}}>
                Searching near: {area.areaLabel}
              </Text>
            ) : (
              <Text style={{color: colors.textPrimary, fontSize: 15}}>
                Choose your area
              </Text>
            )}
          </View>
          <Text style={{color: colors.brandDeepBlue, fontWeight: '600'}}>
            {area ? 'Change' : 'Set area'}
          </Text>
        </Pressable>

        <Text
          style={[
            styles.sectionTitle,
            {color: colors.textPrimary, fontSize: tokens.typography.sizeLg},
          ]}>
          Browse by category
        </Text>
        <View style={styles.grid}>
          {CATEGORIES.map(cat => (
            <Pressable
              key={cat.key}
              accessibilityRole="button"
              accessibilityLabel={`${cat.label} category`}
              onPress={() =>
                navigation.navigate('Results', {
                  q: cat.label,
                  categoryLabel: cat.label,
                })
              }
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
  scroll: {paddingBottom: 40},
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 8,
    gap: 8,
  },
  logo: {width: 32, height: 32},
  wordmark: {fontWeight: '700'},
  heroWrap: {
    marginHorizontal: 16,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    overflow: 'hidden',
  },
  hero: {
    width: '100%',
    height: 200,
  },
  heroOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,102,0.35)',
    justifyContent: 'flex-end',
    padding: 16,
  },
  heroHeadline: {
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
