/**
 * @format
 */

import React, {useEffect} from 'react';
import {StatusBar} from 'react-native';
import BootSplash from 'react-native-bootsplash';
import {GestureHandlerRootView} from 'react-native-gesture-handler';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {ThemeProvider, useTheme} from './src/theme/ThemeProvider';
import {ErrorBoundary} from './src/components/ErrorBoundary';
import {RootNavigator} from './src/navigation/RootNavigator';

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
  useEffect(() => {
    // Decision 4C: hide splash when JS is ready.
    BootSplash.hide({fade: true}).catch(() => {});
  }, []);

  return (
    <GestureHandlerRootView style={{flex: 1}}>
      <SafeAreaProvider>
        <ThemeProvider>
          <ErrorBoundary>
            <AppStatusBar />
            <RootNavigator />
          </ErrorBoundary>
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

export default App;
