/**
 * @format
 */

import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import {ThemeProvider} from '../src/theme/ThemeProvider';
import {ServiceMultiSelect} from '../src/components/ServiceMultiSelect';

jest.mock('../src/hooks/useTaxonomy', () => ({
  useTaxonomy: () => ({
    categories: [
      {id: 1, name: 'Electrician', slug: 'electrician'},
      {id: 2, name: 'Plumber', slug: 'plumber'},
      {id: 3, name: 'Mechanic', slug: 'mechanic'},
      {id: 4, name: 'Cleaner', slug: 'cleaner'},
      {id: 5, name: 'AC Technician', slug: 'ac'},
      {id: 6, name: 'Solar Installer', slug: 'solar'},
    ],
    loading: false,
  }),
}));

function wrap(node: React.ReactElement) {
  return <ThemeProvider>{node}</ThemeProvider>;
}

test('ServiceMultiSelect shows selected count and blocks sixth service', async () => {
  let selected = [1, 2, 3, 4, 5];
  const onChange = jest.fn((ids: number[]) => {
    selected = ids;
  });

  let tree: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(() => {
    tree = ReactTestRenderer.create(
      wrap(
        <ServiceMultiSelect selectedIds={selected} onChange={onChange} />,
      ),
    );
  });

  const countKids = tree!.root.findByProps({
    testID: 'service-multi-select-count',
  }).props.children;
  const countText = Array.isArray(countKids)
    ? countKids.flat().join('')
    : String(countKids);
  expect(countText).toContain('5 services selected');

  await ReactTestRenderer.act(() => {
    tree!.root.findByProps({testID: 'service-multi-select-option-6'}).props.onPress();
  });
  expect(onChange).not.toHaveBeenCalled();
});

test('ServiceMultiSelect blocks deselecting the last service', async () => {
  const onChange = jest.fn();
  let tree: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(() => {
    tree = ReactTestRenderer.create(
      wrap(
        <ServiceMultiSelect selectedIds={[2]} onChange={onChange} />,
      ),
    );
  });

  await ReactTestRenderer.act(() => {
    tree!.root.findByProps({testID: 'service-multi-select-option-2'}).props.onPress();
  });
  expect(onChange).not.toHaveBeenCalled();
});
