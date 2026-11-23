import {Platform} from 'react-native';

/**
 * Backend base URL.
 *
 * Android emulator: 10.0.2.2 maps to the host machine's localhost.
 * iOS simulator: localhost reaches the host directly.
 * Physical devices: use your machine's LAN IP (see README).
 */
export const API_BASE_URL =
  Platform.OS === 'android'
    ? 'http://10.0.2.2:8000'
    : 'http://localhost:8000';
