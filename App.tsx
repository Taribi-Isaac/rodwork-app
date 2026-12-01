/**
 * @format
 */

import React, {useCallback, useState} from 'react';
import {StatusBar, StyleSheet, View} from 'react-native';
import {GestureHandlerRootView} from 'react-native-gesture-handler';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {PaystackProvider} from 'react-native-paystack-webview';
import {ThemeProvider, useTheme} from './src/theme/ThemeProvider';
import {ErrorBoundary} from './src/components/ErrorBoundary';
import {PhotoSplash} from './src/components/PhotoSplash';
import {AuthProvider} from './src/contexts/AuthContext';
import {LocationProvider} from './src/contexts/LocationContext';
import {PushBootstrap} from './src/components/PushBootstrap';
import {AppToast} from './src/components/AppToast';
import {PAYSTACK_PUBLIC_KEY} from './src/config/paystack';
import {configurePushAtLaunch} from './src/lib/fcm';
import {RootNavigator} from './src/navigation/RootNavigator';

// Idempotent with index.js — ensures module-scope registration in all entry paths.
configurePushAtLaunch();

function AppStatusBar() {
  const {mode, colors} = useTheme();
  return (
    <StatusBar
      barStyle={mode === 'dark' ? 'light-content' : 'dark-content'}
      backgroundColor={colors.surface}
      translucent={false}
    />
  );
}

function App() {
  const [splashDone, setSplashDone] = useState(false);
  const onSplashReady = useCallback(() => setSplashDone(true), []);

  return (
    <GestureHandlerRootView style={styles.fill}>
      <SafeAreaProvider>
        <ThemeProvider>
          <AuthProvider>
            <LocationProvider>
              <PaystackProvider publicKey={PAYSTACK_PUBLIC_KEY} currency="NGN">
                <ErrorBoundary>
                  <AppStatusBar />
                  <PushBootstrap />
                  <View style={styles.fill}>
                    <RootNavigator />
                    {!splashDone ? (
                      <PhotoSplash onReady={onSplashReady} />
                    ) : null}
                  </View>
                  <AppToast />
                </ErrorBoundary>
              </PaystackProvider>
            </LocationProvider>
          </AuthProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  fill: {flex: 1},
});

export default App;
