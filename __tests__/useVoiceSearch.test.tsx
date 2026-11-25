/**
 * @format
 */

import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import {PermissionsAndroid, Platform} from 'react-native';
import Voice from '@dev-amirzubair/react-native-voice';
import {
  mapVoiceError,
  useVoiceSearch,
} from '../src/hooks/useVoiceSearch';

function HookProbe({
  apiRef,
}: {
  apiRef: {current: ReturnType<typeof useVoiceSearch> | null};
}) {
  const api = useVoiceSearch();
  apiRef.current = api;
  return null;
}

async function flush() {
  await ReactTestRenderer.act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
}

beforeEach(() => {
  jest.clearAllMocks();
  (Voice.isAvailable as jest.Mock).mockResolvedValue(1);
  (Voice.start as jest.Mock).mockImplementation(async () => {
    (Voice as unknown as {__handlers: Record<string, Function>}).__handlers
      .onSpeechStart?.({});
  });
});

test('mapVoiceError maps no_speech and permission codes', () => {
  expect(
    mapVoiceError({error: {code: '7', message: 'No speech input'}}).code,
  ).toBe('no_speech');
  expect(
    mapVoiceError({error: {code: 'permission', message: 'denied'}}).code,
  ).toBe('microphone_denied');
  expect(mapVoiceError({error: {code: 'x', message: 'boom'}}).code).toBe(
    'unknown',
  );
});

test('startListening requests permission and starts Voice', async () => {
  const check = jest
    .spyOn(PermissionsAndroid, 'check')
    .mockResolvedValue(true as never);
  const request = jest.spyOn(PermissionsAndroid, 'request');
  Object.defineProperty(Platform, 'OS', {configurable: true, value: 'android'});

  const apiRef: {current: ReturnType<typeof useVoiceSearch> | null} = {
    current: null,
  };
  await ReactTestRenderer.act(() => {
    ReactTestRenderer.create(<HookProbe apiRef={apiRef} />);
  });
  await flush();

  await ReactTestRenderer.act(async () => {
    await apiRef.current!.startListening();
  });
  await flush();

  expect(Voice.start).toHaveBeenCalled();
  expect(apiRef.current!.isListening).toBe(true);
  expect(request).not.toHaveBeenCalled();
  check.mockRestore();
  request.mockRestore();
});

test('startListening sets microphone_denied when permission refused', async () => {
  const check = jest
    .spyOn(PermissionsAndroid, 'check')
    .mockResolvedValue(false as never);
  const request = jest
    .spyOn(PermissionsAndroid, 'request')
    .mockResolvedValue(PermissionsAndroid.RESULTS.DENIED as never);
  Object.defineProperty(Platform, 'OS', {configurable: true, value: 'android'});

  const apiRef: {current: ReturnType<typeof useVoiceSearch> | null} = {
    current: null,
  };
  await ReactTestRenderer.act(() => {
    ReactTestRenderer.create(<HookProbe apiRef={apiRef} />);
  });
  await flush();

  await ReactTestRenderer.act(async () => {
    await apiRef.current!.startListening();
  });
  await flush();

  expect(apiRef.current!.error).toBe('microphone_denied');
  expect(apiRef.current!.isListening).toBe(false);
  expect(Voice.start).not.toHaveBeenCalled();
  check.mockRestore();
  request.mockRestore();
});

test('onSpeechResults updates transcript', async () => {
  Object.defineProperty(Platform, 'OS', {configurable: true, value: 'ios'});
  const apiRef: {current: ReturnType<typeof useVoiceSearch> | null} = {
    current: null,
  };
  await ReactTestRenderer.act(() => {
    ReactTestRenderer.create(<HookProbe apiRef={apiRef} />);
  });
  await flush();

  const handlers = (Voice as unknown as {__handlers: Record<string, Function>})
    .__handlers;
  await ReactTestRenderer.act(() => {
    handlers.onSpeechResults?.({value: ['I need an electrician']});
  });
  await flush();

  expect(apiRef.current!.transcript).toBe('I need an electrician');
});

test('resetTranscript clears text', async () => {
  Object.defineProperty(Platform, 'OS', {configurable: true, value: 'ios'});
  const apiRef: {current: ReturnType<typeof useVoiceSearch> | null} = {
    current: null,
  };
  await ReactTestRenderer.act(() => {
    ReactTestRenderer.create(<HookProbe apiRef={apiRef} />);
  });
  await flush();
  const handlers = (Voice as unknown as {__handlers: Record<string, Function>})
    .__handlers;
  await ReactTestRenderer.act(() => {
    handlers.onSpeechResults?.({value: ['plumber']});
  });
  await ReactTestRenderer.act(() => {
    apiRef.current!.resetTranscript();
  });
  expect(apiRef.current!.transcript).toBe('');
});
