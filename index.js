/**
 * @format
 */

import 'react-native-gesture-handler';
import {AppRegistry} from 'react-native';
import {configurePushAtLaunch} from './src/lib/fcm';
import App from './App';
import {name as appName} from './app.json';

// Must run at entry (outside React) so background isolate can receive FCM.
configurePushAtLaunch();

AppRegistry.registerComponent(appName, () => App);
