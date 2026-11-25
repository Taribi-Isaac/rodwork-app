/**
 * @format
 */

import {
  advanceProviderOnboardingStep,
  getProviderAvailability,
  getProviderOnboardingState,
  listProviderCoverage,
  putProviderAvailability,
  startProviderOnboarding,
} from '../src/lib/api';

describe('provider API wrappers', () => {
  beforeEach(() => {
    (global.fetch as jest.Mock) = jest.fn();
  });

  afterEach(() => {
    jest.resetAllMocks();
  });

  test('startProviderOnboarding posts to onboarding start', async () => {
    (global.fetch as jest.Mock).mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        state: 'registered',
        next: [{step: 'phone_verified', label: 'Verify'}],
        profile: {
          id: 1,
          display_name: null,
          profile_type: null,
          is_mobile: false,
          is_discoverable: false,
        },
      }),
    });

    const result = await startProviderOnboarding();
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.state).toBe('registered');
    }
    expect(global.fetch).toHaveBeenCalledWith(
      expect.stringContaining('/api/provider/onboarding/start'),
      expect.objectContaining({method: 'POST'}),
    );
  });

  test('getProviderOnboardingState hits state endpoint', async () => {
    (global.fetch as jest.Mock).mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        state: 'discoverable',
        next: [],
        profile: {
          id: 2,
          display_name: 'Ada',
          profile_type: 'individual',
          is_mobile: true,
          is_discoverable: true,
        },
      }),
    });

    const result = await getProviderOnboardingState();
    expect(result.ok).toBe(true);
    expect(global.fetch).toHaveBeenCalledWith(
      expect.stringContaining('/api/provider/onboarding/state'),
      expect.any(Object),
    );
  });

  test('advanceProviderOnboardingStep sends step payload', async () => {
    (global.fetch as jest.Mock).mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        state: 'details_submitted',
        next: [{step: 'recovery_email_verified', label: 'Email'}],
      }),
    });

    const result = await advanceProviderOnboardingStep('details_submitted', {
      display_name: 'Ada',
      profile_type: 'individual',
      is_mobile: true,
    });
    expect(result.ok).toBe(true);
    const init = (global.fetch as jest.Mock).mock.calls[0][1];
    expect(JSON.parse(init.body)).toEqual({
      step: 'details_submitted',
      payload: {
        display_name: 'Ada',
        profile_type: 'individual',
        is_mobile: true,
      },
    });
  });

  test('availability get/put and coverage list wrappers', async () => {
    (global.fetch as jest.Mock)
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          is_available: true,
          unavailable_reason: null,
          label: 'Available',
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          is_available: false,
          unavailable_reason: 'paused',
          label: 'Unavailable — calls paused',
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({coverage: []}),
      });

    await expect(getProviderAvailability()).resolves.toMatchObject({
      ok: true,
    });
    await expect(putProviderAvailability(false, 'paused')).resolves.toMatchObject({
      ok: true,
    });
    await expect(listProviderCoverage()).resolves.toMatchObject({ok: true});
  });
});
