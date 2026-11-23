/**
 * @format
 */

import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import {Text} from 'react-native';
import {ErrorBoundary} from '../src/components/ErrorBoundary';

function Boom(): React.ReactElement {
  throw new Error('boom');
}

test('ErrorBoundary catches render error and shows fallback', async () => {
  const spy = jest.spyOn(console, 'error').mockImplementation(() => {});
  let tree: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(() => {
    tree = ReactTestRenderer.create(
      <ErrorBoundary>
        <Boom />
      </ErrorBoundary>,
    );
  });
  expect(
    tree!.root.findByProps({testID: 'error-boundary-fallback'}),
  ).toBeTruthy();
  const texts = tree!.root
    .findAllByType(Text)
    .map(node => node.props.children);
  expect(texts).toContain('Something went wrong. Tap to try again.');
  spy.mockRestore();
});
