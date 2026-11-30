/**
 * @format
 */

import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import {NavigationContainer} from '@react-navigation/native';
import {ThemeProvider} from '../src/theme/ThemeProvider';
import {AuthProvider} from '../src/contexts/AuthContext';
import {LocationProvider} from '../src/contexts/LocationContext';
import {DiscoverHomeScreen} from '../src/screens/DiscoverHomeScreen';
import {clearToken} from '../src/lib/secureToken';

const mockVoiceState = {
  isListening: false,
  transcript: '',
  error: null as string | null,
  errorMessage: null as string | null,
  isAvailable: true,
  startListening: jest.fn(async () => {}),
  stopListening: jest.fn(async () => {}),
  resetTranscript: jest.fn(),
  clearError: jest.fn(),
};

jest.mock('../src/hooks/useVoiceSearch', () => ({
  useVoiceSearch: () => mockVoiceState,
}));

const nav = {
  navigate: jest.fn(),
  goBack: jest.fn(),
  setOptions: jest.fn(),
  getParent: jest.fn(() => ({
    navigate: jest.fn(),
    getParent: jest.fn(() => ({navigate: jest.fn()})),
  })),
} as never;

function wrap(node: React.ReactElement) {
  return (
    <NavigationContainer>
      <ThemeProvider>
        <AuthProvider>
          <LocationProvider>{node}</LocationProvider>
        </AuthProvider>
      </ThemeProvider>
    </NavigationContainer>
  );
}

beforeEach(async () => {
  await clearToken();
  mockVoiceState.isListening = false;
  mockVoiceState.transcript = '';
  mockVoiceState.error = null;
  mockVoiceState.errorMessage = null;
  mockVoiceState.isAvailable = true;
  mockVoiceState.startListening.mockClear();
  mockVoiceState.stopListening.mockClear();
  mockVoiceState.resetTranscript.mockClear();
  mockVoiceState.clearError.mockClear();
  global.fetch = jest.fn().mockResolvedValue({
    ok: false,
    status: 500,
    json: async () => ({status: 'error'}),
  }) as unknown as typeof fetch;
});

async function renderHome() {
  let tree: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(() => {
    tree = ReactTestRenderer.create(
      wrap(
        <DiscoverHomeScreen
          navigation={nav}
          route={{key: 'd', name: 'DiscoverHome', params: undefined} as never}
        />,
      ),
    );
  });
  await ReactTestRenderer.act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
  return tree!;
}

test('DiscoverHome idle mic starts listening on press', async () => {
  const tree = await renderHome();
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({testID: 'voice-mic-button'}).props.onPress();
  });
  expect(mockVoiceState.startListening).toHaveBeenCalled();
});

test('DiscoverHome listening shows Stop control', async () => {
  mockVoiceState.isListening = true;
  const tree = await renderHome();
  expect(tree.root.findByProps({testID: 'voice-listening'})).toBeTruthy();
  expect(tree.root.findByProps({testID: 'voice-stop'})).toBeTruthy();
  await ReactTestRenderer.act(() => {
    tree.root.findByProps({testID: 'voice-stop'}).props.onPress();
  });
  expect(mockVoiceState.stopListening).toHaveBeenCalled();
});

test('DiscoverHome transcribed shows You said modal', async () => {
  mockVoiceState.isListening = false;
  mockVoiceState.transcript = 'I need a plumber';
  const tree = await renderHome();
  await ReactTestRenderer.act(async () => {
    await Promise.resolve();
  });
  expect(
    tree.root.findByProps({testID: 'voice-transcript-modal'}).props.visible,
  ).toBe(true);
  expect(
    tree.root.findByProps({testID: 'voice-transcript-text'}).props.value,
  ).toBe('I need a plumber');
});

test('DiscoverHome microphone_denied shows permission modal', async () => {
  mockVoiceState.error = 'microphone_denied';
  mockVoiceState.errorMessage =
    'Microphone access is needed for voice search. Please allow it in settings, or use the text search below.';
  const tree = await renderHome();
  await ReactTestRenderer.act(async () => {
    await Promise.resolve();
  });
  expect(
    tree.root.findByProps({testID: 'voice-permission-modal'}).props.visible,
  ).toBe(true);
});

test('DiscoverHome voice error shows inline message', async () => {
  mockVoiceState.error = 'no_speech';
  mockVoiceState.errorMessage = "We didn't hear anything. Try again.";
  const tree = await renderHome();
  expect(tree.root.findByProps({testID: 'voice-error'}).props.children).toBe(
    "We didn't hear anything. Try again.",
  );
});
