/**
 * @format
 */

import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import {ThemeProvider} from '../src/theme/ThemeProvider';
import {ReviewForm} from '../src/components/ReviewModal';
import {ProviderReviewsScreen} from '../src/screens/provider/ProviderReviewsScreen';
import {
  createReview,
  fetchProviderReviews,
  getProviderOnboardingState,
  respondToReview,
} from '../src/lib/api';

jest.mock('../src/lib/api', () => {
  const actual = jest.requireActual('../src/lib/api');
  return {
    ...actual,
    createReview: jest.fn(),
    fetchProviderReviews: jest.fn(),
    getProviderOnboardingState: jest.fn(),
    startProviderOnboarding: jest.fn(),
    respondToReview: jest.fn(),
  };
});

async function flush() {
  await ReactTestRenderer.act(async () => {
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
  });
}

beforeEach(() => {
  jest.clearAllMocks();
  (createReview as jest.Mock).mockResolvedValue({
    ok: true,
    status: 201,
    data: {
      review: {
        id: 1,
        rating: 5,
        text: 'Great',
        provider_response: null,
        created_at: '2026-01-01T00:00:00Z',
        customer_name_masked: 'Customer •••1111',
      },
    },
  });
  (getProviderOnboardingState as jest.Mock).mockResolvedValue({
    ok: true,
    status: 200,
    data: {
      state: 'discoverable',
      next: [],
      profile: {
        id: 7,
        display_name: 'Ada',
        profile_type: 'individual',
        is_mobile: true,
        is_discoverable: true,
      },
    },
  });
  (fetchProviderReviews as jest.Mock).mockResolvedValue({
    ok: true,
    status: 200,
    data: {
      data: [
        {
          id: 11,
          rating: 4,
          text: 'Good work',
          provider_response: null,
          created_at: '2026-01-02T00:00:00Z',
          customer_name_masked: 'Customer •••2222',
        },
      ],
      average_rating: 4,
      total: 1,
      current_page: 1,
      last_page: 1,
      per_page: 20,
    },
  });
});

test('ReviewForm renders stars and submits createReview', async () => {
  jest.useFakeTimers();
  let tree: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(() => {
    tree = ReactTestRenderer.create(
      <ThemeProvider>
        <ReviewForm
          providerId={3}
          providerName="Ada Plumbing"
          contactReferenceId={99}
          onClose={() => {}}
        />
      </ThemeProvider>,
    );
  });
  await flush();

  expect(tree!.root.findByProps({testID: 'review-modal'})).toBeTruthy();
  expect(tree!.root.findByProps({testID: 'review-star-5'})).toBeTruthy();

  await ReactTestRenderer.act(() => {
    tree!.root.findByProps({testID: 'review-star-5'}).props.onPress();
  });
  await ReactTestRenderer.act(() => {
    tree!.root.findByProps({testID: 'review-text'}).props.onChangeText('Great');
  });
  await ReactTestRenderer.act(() => {
    tree!.root.findByProps({testID: 'review-submit'}).props.onPress();
  });
  await flush();
  await flush();

  expect(createReview).toHaveBeenCalledWith({
    provider_id: 3,
    contact_reference_id: 99,
    rating: 5,
    text: 'Great',
  });
  expect(tree!.root.findByProps({testID: 'review-success-toast'})).toBeTruthy();
  jest.useRealTimers();
});

test('ProviderReviewsScreen shows Reply for unanswered review', async () => {
  let tree: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(() => {
    tree = ReactTestRenderer.create(
      <ThemeProvider>
        <ProviderReviewsScreen />
      </ThemeProvider>,
    );
  });
  await flush();
  await flush();
  await flush();

  expect(tree!.root.findByProps({testID: 'provider-review-11'})).toBeTruthy();
  expect(tree!.root.findByProps({testID: 'reply-review-11'})).toBeTruthy();
  expect(respondToReview).not.toHaveBeenCalled();
});

test('createReview API wrapper posts expected body', async () => {
  const actual = jest.requireActual('../src/lib/api') as typeof import('../src/lib/api');
  (global.fetch as jest.Mock) = jest.fn().mockResolvedValue({
    ok: true,
    status: 201,
    json: async () => ({
      review: {
        id: 2,
        rating: 4,
        text: null,
        provider_response: null,
        created_at: '2026-01-01T00:00:00Z',
        customer_name_masked: 'Customer',
      },
    }),
  });

  const result = await actual.createReview({
    provider_id: 1,
    contact_reference_id: 8,
    rating: 4,
  });
  expect(result.ok).toBe(true);
  expect(global.fetch).toHaveBeenCalledWith(
    expect.stringContaining('/api/reviews'),
    expect.objectContaining({method: 'POST'}),
  );
});
