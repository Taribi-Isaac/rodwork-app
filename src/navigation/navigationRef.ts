import {createNavigationContainerRef} from '@react-navigation/native';
import type {RootStackParamList} from './types';

export const navigationRef = createNavigationContainerRef<RootStackParamList>();

function navigateMain(screen: string): void {
  if (!navigationRef.isReady()) {
    return;
  }
  try {
    navigationRef.navigate('Main' as never, {screen} as never);
  } catch {
    // Tab may not exist for current role — ignore.
  }
}

/** Incoming-call taps: prefer Recent Contacts; fall back to provider home. */
export function navigateToIncomingCall(): void {
  if (!navigationRef.isReady()) {
    return;
  }
  try {
    navigationRef.navigate('Main' as never, {
      screen: 'RecentContacts',
    } as never);
  } catch {
    navigateMain('ProviderHome');
  }
}

export function navigateToProviderHome(): void {
  navigateMain('ProviderHome');
}
