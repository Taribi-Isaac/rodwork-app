import Toast from 'react-native-toast-message';

const VISIBILITY_MS = 3000;

/**
 * Global toast helpers (M27a). Auto-dismiss after 3 seconds.
 */
export function showSuccess(message: string): void {
  Toast.show({
    type: 'success',
    text1: message,
    visibilityTime: VISIBILITY_MS,
    position: 'top',
  });
}

export function showError(message: string): void {
  Toast.show({
    type: 'error',
    text1: message,
    visibilityTime: VISIBILITY_MS,
    position: 'top',
  });
}
