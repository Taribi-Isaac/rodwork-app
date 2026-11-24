/**
 * @format
 */

import {AppState} from 'react-native';
import {
  classifyBackgroundDuration,
  detectOutcome,
} from '../src/lib/handoffOutcome';
import {reportHandoffOutcome} from '../src/lib/api';

jest.mock('../src/lib/api', () => {
  const actual = jest.requireActual('../src/lib/api');
  return {
    ...actual,
    reportHandoffOutcome: jest.fn(),
  };
});

test('classifyBackgroundDuration thresholds', () => {
  expect(classifyBackgroundDuration(500)).toBe('user_cancelled');
  expect(classifyBackgroundDuration(1999)).toBe('user_cancelled');
  expect(classifyBackgroundDuration(3000)).toBe('unknown');
  expect(classifyBackgroundDuration(5001)).toBe('user_confirmed_call');
});

test('detectOutcome reports user_cancelled when background <2s', async () => {
  jest.useFakeTimers();
  let listener: ((s: string) => void) | null = null;
  const remove = jest.fn();
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_e, cb) => {
    listener = cb as (s: string) => void;
    return {remove} as never;
  });
  Object.defineProperty(AppState, 'currentState', {
    configurable: true,
    get: () => 'active',
  });

  const done = detectOutcome('ho_cancel');
  listener?.('background');
  jest.advanceTimersByTime(800);
  listener?.('active');
  await done;

  expect(reportHandoffOutcome).toHaveBeenCalledWith(
    'ho_cancel',
    'user_cancelled',
  );
  expect(remove).toHaveBeenCalled();
  jest.useRealTimers();
});

test('detectOutcome reports user_confirmed_call when background >5s', async () => {
  jest.useFakeTimers();
  let listener: ((s: string) => void) | null = null;
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_e, cb) => {
    listener = cb as (s: string) => void;
    return {remove: jest.fn()} as never;
  });
  Object.defineProperty(AppState, 'currentState', {
    configurable: true,
    get: () => 'active',
  });

  const done = detectOutcome('ho_confirm');
  listener?.('background');
  jest.advanceTimersByTime(6000);
  listener?.('active');
  await done;

  expect(reportHandoffOutcome).toHaveBeenCalledWith(
    'ho_confirm',
    'user_confirmed_call',
  );
  jest.useRealTimers();
});
