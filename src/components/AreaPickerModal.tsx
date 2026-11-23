import React, {useState} from 'react';
import {
  Modal,
  PermissionsAndroid,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Geolocation from '@react-native-community/geolocation';
import {useTheme} from '../theme/ThemeProvider';
import {lookupNigerianCity} from '../data/nigerianCities';
import type {SearchArea} from '../lib/searchArea';

type Props = {
  visible: boolean;
  onClose: () => void;
  onSelect: (area: SearchArea) => void;
};

async function requestAndroidLocationPermission(): Promise<boolean> {
  const result = await PermissionsAndroid.request(
    PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
    {
      title: 'Location permission',
      message:
        'Rodwork uses your location to show providers near you. You can type an area instead.',
      buttonPositive: 'Allow',
      buttonNegative: 'Not now',
    },
  );
  return result === PermissionsAndroid.RESULTS.GRANTED;
}

export function AreaPickerModal({visible, onClose, onSelect}: Props) {
  const {colors, tokens} = useTheme();
  const [areaText, setAreaText] = useState('');
  const [permissionDenied, setPermissionDenied] = useState(false);
  const [unrecognisedArea, setUnrecognisedArea] = useState(false);
  const [busy, setBusy] = useState(false);

  const onUseTypedArea = () => {
    const label = areaText.trim();
    if (!label) {
      return;
    }
    // City lookup is a temporary bridge until reverse-geocoding (ARCH-D07) closes.
    // Extend the city list as needed; the lookup is client-side only.
    const city = lookupNigerianCity(label);
    if (!city) {
      setUnrecognisedArea(true);
      return;
    }
    onSelect({
      lat: city.lat,
      lng: city.lng,
      areaLabel: city.displayName,
    });
    setAreaText('');
    setPermissionDenied(false);
    setUnrecognisedArea(false);
  };

  const onUseCurrentLocation = async () => {
    setBusy(true);
    setPermissionDenied(false);
    setUnrecognisedArea(false);
    try {
      if (Platform.OS === 'android') {
        const granted = await requestAndroidLocationPermission();
        if (!granted) {
          setPermissionDenied(true);
          setBusy(false);
          return;
        }
      }

      Geolocation.getCurrentPosition(
        position => {
          onSelect({
            lat: position.coords.latitude,
            lng: position.coords.longitude,
            areaLabel: 'Current location',
          });
          setBusy(false);
          setAreaText('');
        },
        () => {
          setPermissionDenied(true);
          setBusy(false);
        },
        {enableHighAccuracy: false, timeout: 15000, maximumAge: 60000},
      );
    } catch {
      setPermissionDenied(true);
      setBusy(false);
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View
          style={[
            styles.sheet,
            {backgroundColor: colors.surface, borderColor: colors.border},
          ]}>
          <Text style={[styles.title, {color: colors.textPrimary}]}>
            Choose your area
          </Text>
          <Text style={[styles.subtitle, {color: colors.textSecondary}]}>
            Type the area or neighbourhood you&apos;re searching from.
          </Text>
          <TextInput
            value={areaText}
            onChangeText={text => {
              setAreaText(text);
              setUnrecognisedArea(false);
            }}
            placeholder="e.g. Lagos, Abuja, Port Harcourt"
            placeholderTextColor={colors.textSecondary}
            accessibilityLabel="Area or neighbourhood name"
            style={[
              styles.input,
              {
                borderColor: colors.border,
                color: colors.textPrimary,
                minHeight: tokens.touch.minTouch,
              },
            ]}
          />
          {permissionDenied ? (
            <Text
              style={[styles.denied, {color: colors.danger}]}
              testID="area-permission-denied">
              Location permission was denied. You can type your area instead.
            </Text>
          ) : null}
          {unrecognisedArea ? (
            <Text
              style={[styles.denied, {color: colors.danger}]}
              testID="area-unrecognised">
              We don&apos;t recognise that area yet. Try &apos;Use my current
              location&apos; or type a major city name (Lagos, Abuja, Port
              Harcourt, ...).
            </Text>
          ) : null}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Use my current location"
            disabled={busy}
            onPress={onUseCurrentLocation}
            style={[
              styles.primaryBtn,
              {
                backgroundColor: colors.brandDeepBlue,
                minHeight: tokens.touch.minTouch,
                opacity: busy ? 0.7 : 1,
              },
            ]}>
            <Text style={[styles.primaryText, {color: colors.textOnBrand}]}>
              Use my current location
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Use this area"
            onPress={onUseTypedArea}
            style={[
              styles.secondaryBtn,
              {
                borderColor: colors.brandDeepBlue,
                minHeight: tokens.touch.minTouch,
              },
            ]}>
            <Text style={[styles.secondaryText, {color: colors.brandDeepBlue}]}>
              Use this area
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Cancel"
            onPress={onClose}
            style={[styles.cancelBtn, {minHeight: tokens.touch.minTouch}]}>
            <Text style={{color: colors.textSecondary, fontSize: 16}}>
              Cancel
            </Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 24,
    borderWidth: StyleSheet.hairlineWidth,
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 14,
    marginBottom: 16,
  },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    fontSize: 16,
    marginBottom: 12,
  },
  denied: {
    fontSize: 14,
    marginBottom: 12,
  },
  primaryBtn: {
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
    paddingHorizontal: 16,
  },
  primaryText: {
    fontSize: 16,
    fontWeight: '600',
  },
  secondaryBtn: {
    borderRadius: 12,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
    paddingHorizontal: 16,
  },
  secondaryText: {
    fontSize: 16,
    fontWeight: '600',
  },
  cancelBtn: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
