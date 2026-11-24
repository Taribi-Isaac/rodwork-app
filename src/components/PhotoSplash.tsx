import React, {useCallback, useEffect, useState} from 'react';
import {
  Image,
  ImageBackground,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import BootSplash from 'react-native-bootsplash';
import {SPLASH_MODE} from '../config/splash';
import {tokens} from '../theme/tokens';

const ARTISAN_SPLASH = require('../assets/splash/artisan-splash.jpg');
const LOGO_ICON = require('../assets/artisans/logo-icon.png');

type Props = {
  onReady: () => void;
};

/**
 * Decision 2A photo splash with blue+logo fallback.
 * Native BootSplash stays blue until this overlay is ready / dismissed.
 */
export function PhotoSplash({onReady}: Props) {
  const [useFallback, setUseFallback] = useState(SPLASH_MODE !== 'photo');
  const [visible, setVisible] = useState(true);

  const finish = useCallback(() => {
    BootSplash.hide({fade: true}).catch(() => {});
    setVisible(false);
    onReady();
  }, [onReady]);

  useEffect(() => {
    if (SPLASH_MODE !== 'photo') {
      finish();
      return;
    }
    // Short in Jest so App tests do not leak timers.
    const ms =
      typeof process !== 'undefined' && process.env.NODE_ENV === 'test'
        ? 0
        : 1600;
    const timer = setTimeout(finish, ms);
    return () => clearTimeout(timer);
  }, [finish]);

  if (!visible) {
    return null;
  }

  if (useFallback || SPLASH_MODE !== 'photo') {
    return (
      <View
        style={[styles.fill, {backgroundColor: tokens.colors.brandDeepBlue}]}
        testID="splash-fallback"
        pointerEvents="none">
        <Image
          source={LOGO_ICON}
          style={styles.logo}
          resizeMode="contain"
          accessibilityIgnoresInvertColors
        />
        <Text style={styles.brand}>Rodwork</Text>
      </View>
    );
  }

  return (
    <ImageBackground
      source={ARTISAN_SPLASH}
      style={styles.fill}
      resizeMode="cover"
      testID="splash-photo"
      onError={() => setUseFallback(true)}
      pointerEvents="none">
      <View style={styles.scrim}>
        <Text style={styles.brand}>Rodwork</Text>
      </View>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  fill: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 100,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrim: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,102,0.35)',
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingBottom: 64,
  },
  logo: {
    width: 96,
    height: 96,
    marginBottom: 16,
  },
  brand: {
    color: tokens.colors.brandWhite,
    fontSize: 28,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
});
