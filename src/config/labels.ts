/**
 * Offline fallbacks copied from backend config/*.php.
 * Prefer labels returned by the API when online.
 */

export const DENY_LABELS: Record<string, string> = {
  paused: 'This provider is not taking calls right now. Try again later.',
  offline: 'This provider is not taking calls right now. Try again later.',
  suspended: 'Provider unavailable',
  reviewing: 'Provider unavailable',
  outside_declared_coverage: 'Provider unavailable',
  account_suspended: 'Provider unavailable',
  account_closed: 'Provider unavailable',
};

export const AVAILABILITY_LABELS: Record<string, string> = {
  available: 'Available',
  paused: 'Unavailable — calls paused',
  offline: 'Unavailable — provider offline',
  suspended: 'Unavailable — account under review',
  reviewing: 'Unavailable — temporarily under review',
};

export const ONBOARDING_LABELS: Record<string, string> = {
  phone_verified: 'Verify your phone number with OTP',
  details_submitted: 'Submit your provider display name and profile type',
  recovery_email_verified: 'Add and verify a recovery email address',
  discoverable: 'Make your profile discoverable',
  suspended: 'Suspend this provider profile',
  closed: 'Close this provider profile',
  reinstate: 'Reinstate this provider profile',
};
