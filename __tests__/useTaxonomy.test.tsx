/**
 * @format
 */

import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import {Text} from 'react-native';
import {useTaxonomy} from '../src/hooks/useTaxonomy';

function Probe() {
  const {categories, isLoading, error} = useTaxonomy();
  return (
    <Text testID="probe">
      {JSON.stringify({
        isLoading,
        error,
        ids: categories.map(c => c.id),
        names: categories.map(c => c.name),
      })}
    </Text>
  );
}

async function flush() {
  await ReactTestRenderer.act(async () => {
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
  });
}

test('useTaxonomy returns categories from mock API', async () => {
  global.fetch = jest.fn().mockResolvedValue({
    ok: true,
    status: 200,
    json: async () => ({
      data: [
        {
          id: 1,
          parent_id: null,
          slug: 'electrician',
          name: 'Electrician',
        },
        {
          id: 2,
          parent_id: null,
          slug: 'plumber',
          name: 'Plumber',
        },
      ],
    }),
  }) as unknown as typeof fetch;

  let tree: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(() => {
    tree = ReactTestRenderer.create(<Probe />);
  });
  await flush();

  const payload = JSON.parse(
    String(tree!.root.findByProps({testID: 'probe'}).props.children),
  );
  expect(payload.isLoading).toBe(false);
  expect(payload.error).toBeNull();
  expect(payload.ids).toEqual([1, 2]);
  expect(payload.names).toEqual(['Electrician', 'Plumber']);
});

test('useTaxonomy sets error when API fails', async () => {
  global.fetch = jest.fn().mockResolvedValue({
    ok: false,
    status: 500,
    json: async () => ({
      status: 'error',
      code: 'server_error',
      message: 'Something went wrong on our side. Please try again.',
    }),
  }) as unknown as typeof fetch;

  let tree: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(() => {
    tree = ReactTestRenderer.create(<Probe />);
  });
  await flush();

  const payload = JSON.parse(
    String(tree!.root.findByProps({testID: 'probe'}).props.children),
  );
  expect(payload.isLoading).toBe(false);
  expect(payload.ids).toEqual([]);
  expect(payload.error).toBeTruthy();
});
