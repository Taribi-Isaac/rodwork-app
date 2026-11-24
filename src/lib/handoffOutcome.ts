import {AppState, type AppStateStatus, type NativeEventSubscription} from 'react-native';
import {
  reportHandoffOutcome,
  type HandoffOutcome,
} from './api';

/** Infer dialler outcome from how long the app stayed in background. */
export function classifyBackgroundDuration(ms: number): HandoffOutcome {
  if (ms < 2000) {
    return 'user_cancelled';
  }
  if (ms > 5000) {
    return 'user_confirmed_call';
  }
  return 'unknown';
}

/**
 * After dialler handoff, refine the outcome when the user returns to the app.
 * Fire-and-forget — never blocks UI; never logs tokens.
 */
export function detectOutcome(handoffToken: string): Promise<void> {
  return new Promise(resolve => {
    let backgroundAt: number | null = null;
    let subscription: NativeEventSubscription | null = null;
    let settled = false;

    const finish = (outcome: HandoffOutcome) => {
      if (settled) {
        return;
      }
      settled = true;
      subscription?.remove();
      reportHandoffOutcome(handoffToken, outcome);
      resolve();
    };

    const onChange = (next: AppStateStatus) => {
      if (next === 'background' || next === 'inactive') {
        if (backgroundAt == null) {
          backgroundAt = Date.now();
        }
        return;
      }
      if (next === 'active' && backgroundAt != null) {
        const elapsed = Date.now() - backgroundAt;
        finish(classifyBackgroundDuration(elapsed));
      }
    };

    try {
      subscription = AppState.addEventListener('change', onChange);
      // If already backgrounded when dialler opened, stamp now.
      if (AppState.currentState !== 'active') {
        backgroundAt = Date.now();
      }
    } catch {
      // AppState unavailable — leave the immediate 'unknown' report as-is.
      settled = true;
      resolve();
    }
  });
}
