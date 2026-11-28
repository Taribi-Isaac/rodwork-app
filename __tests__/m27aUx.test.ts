import {
  formatBoostTitle,
  formatPlanDuration,
} from '../src/hooks/usePlans';
import {showError, showSuccess} from '../src/lib/toast';
import type {Plan} from '../src/lib/api';

jest.mock('react-native-toast-message', () => ({
  __esModule: true,
  default: {
    show: jest.fn(),
    hide: jest.fn(),
  },
}));

const Toast = require('react-native-toast-message').default;

function plan(days: number): Plan {
  return {
    id: 1,
    type: 'promotion',
    name: 'Ignored Name',
    price: 50000,
    price_ngn: 500,
    duration_days: days,
    is_active: true,
  };
}

describe('M27a UX helpers', () => {
  beforeEach(() => {
    Toast.show.mockClear();
  });

  test('formatBoostTitle uses duration_days, not plan name', () => {
    expect(formatBoostTitle(plan(7))).toBe('7-Day Boost');
    expect(formatBoostTitle(plan(30))).toBe('30-Day Boost');
    expect(formatBoostTitle(null)).toBe('Profile Boost');
  });

  test('formatPlanDuration stays dynamic', () => {
    expect(formatPlanDuration(plan(1))).toBe('1 day');
    expect(formatPlanDuration(plan(30))).toBe('30 days');
  });

  test('toast helpers auto-dismiss after 3 seconds', () => {
    showSuccess('Profile updated.');
    showError("Couldn't upload your photo right now. Please try again.");
    expect(Toast.show).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        type: 'success',
        text1: 'Profile updated.',
        visibilityTime: 3000,
      }),
    );
    expect(Toast.show).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        type: 'error',
        text1: "Couldn't upload your photo right now. Please try again.",
        visibilityTime: 3000,
      }),
    );
  });
});
