import {useCallback, useEffect, useRef, useState} from 'react';
import {PermissionsAndroid, Platform} from 'react-native';
import Voice, {
  type SpeechErrorEvent,
  type SpeechResultsEvent,
} from '@dev-amirzubair/react-native-voice';

export type VoiceErrorCode =
  | 'microphone_denied'
  | 'no_speech'
  | 'unavailable'
  | 'unknown';

export type VoiceSearchState = {
  isListening: boolean;
  transcript: string;
  error: VoiceErrorCode | null;
  errorMessage: string | null;
  isAvailable: boolean;
};

export type UseVoiceSearch = VoiceSearchState & {
  startListening: () => Promise<void>;
  stopListening: () => Promise<void>;
  resetTranscript: () => void;
  clearError: () => void;
};

const PLAIN_MESSAGES: Record<VoiceErrorCode, string> = {
  microphone_denied:
    'Microphone access is needed for voice search. Please allow it in settings, or use the text search below.',
  no_speech: "We didn't hear anything. Try again.",
  unavailable: 'Voice search is not available on this device.',
  unknown: 'Something went wrong with voice search. Try again, or type below.',
};

/** Map native Voice error codes / messages to plain Rodwork copy. */
export function mapVoiceError(event: SpeechErrorEvent | null | undefined): {
  code: VoiceErrorCode;
  message: string;
} {
  const raw = `${event?.error?.code ?? ''} ${event?.error?.message ?? ''}`.toLowerCase();
  if (
    raw.includes('permission') ||
    raw.includes('denied') ||
    raw.includes('not-allowed')
  ) {
    return {
      code: 'microphone_denied',
      message: PLAIN_MESSAGES.microphone_denied,
    };
  }
  if (
    raw.includes('no-speech') ||
    raw.includes('no speech') ||
    raw.includes('7/') || // Android ERROR_NO_MATCH / no speech variants
    raw.includes('speech timeout') ||
    raw.includes('6/')
  ) {
    return {code: 'no_speech', message: PLAIN_MESSAGES.no_speech};
  }
  if (
    raw.includes('recognizer') ||
    raw.includes('not available') ||
    raw.includes('unavailable')
  ) {
    return {code: 'unavailable', message: PLAIN_MESSAGES.unavailable};
  }
  return {code: 'unknown', message: PLAIN_MESSAGES.unknown};
}

async function ensureMicPermission(): Promise<boolean> {
  if (Platform.OS !== 'android') {
    // iOS prompts via Info.plist when Voice.start runs.
    return true;
  }
  const current = await PermissionsAndroid.check(
    PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
  );
  if (current) {
    return true;
  }
  const result = await PermissionsAndroid.request(
    PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
    {
      title: 'Microphone access',
      message:
        'Rodwork uses your microphone to help you search for services using your voice.',
      buttonPositive: 'Allow',
      buttonNegative: 'Not now',
    },
  );
  return result === PermissionsAndroid.RESULTS.GRANTED;
}

export function useVoiceSearch(): UseVoiceSearch {
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [error, setError] = useState<VoiceErrorCode | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isAvailable, setIsAvailable] = useState(true);
  const mounted = useRef(true);

  const setErr = useCallback((code: VoiceErrorCode) => {
    if (!mounted.current) {
      return;
    }
    setError(code);
    setErrorMessage(PLAIN_MESSAGES[code]);
  }, []);

  useEffect(() => {
    mounted.current = true;

    Voice.isAvailable()
      .then(v => {
        if (mounted.current) {
          setIsAvailable(Number(v) === 1);
        }
      })
      .catch(() => {
        if (mounted.current) {
          setIsAvailable(false);
        }
      });

    Voice.onSpeechStart = () => {
      if (mounted.current) {
        setIsListening(true);
      }
    };
    Voice.onSpeechEnd = () => {
      if (mounted.current) {
        setIsListening(false);
      }
    };
    Voice.onSpeechResults = (e: SpeechResultsEvent) => {
      const first = e.value?.[0]?.trim() ?? '';
      if (mounted.current && first) {
        setTranscript(first);
        if (typeof __DEV__ !== 'undefined' && __DEV__) {
          console.log('[voice] transcript length', first.length);
        }
      }
    };
    Voice.onSpeechPartialResults = (e: SpeechResultsEvent) => {
      const first = e.value?.[0]?.trim() ?? '';
      if (mounted.current && first) {
        setTranscript(first);
      }
    };
    Voice.onSpeechError = (e: SpeechErrorEvent) => {
      const mapped = mapVoiceError(e);
      if (mounted.current) {
        setIsListening(false);
        setError(mapped.code);
        setErrorMessage(mapped.message);
      }
    };

    return () => {
      mounted.current = false;
      Voice.destroy().then(Voice.removeAllListeners).catch(() => {});
    };
  }, []);

  const startListening = useCallback(async () => {
    setError(null);
    setErrorMessage(null);
    setTranscript('');

    if (!isAvailable) {
      setErr('unavailable');
      return;
    }

    const allowed = await ensureMicPermission();
    if (!allowed) {
      setErr('microphone_denied');
      return;
    }

    try {
      await Voice.start('en-NG');
      if (mounted.current) {
        setIsListening(true);
      }
    } catch {
      // Fallback locale if en-NG is unsupported on device.
      try {
        await Voice.start('en-US');
        if (mounted.current) {
          setIsListening(true);
        }
      } catch {
        setErr('unavailable');
        if (mounted.current) {
          setIsListening(false);
        }
      }
    }
  }, [isAvailable, setErr]);

  const stopListening = useCallback(async () => {
    try {
      await Voice.stop();
    } catch {
      // ignore
    }
    if (mounted.current) {
      setIsListening(false);
    }
  }, []);

  const resetTranscript = useCallback(() => {
    setTranscript('');
  }, []);

  const clearError = useCallback(() => {
    setError(null);
    setErrorMessage(null);
  }, []);

  return {
    isListening,
    transcript,
    error,
    errorMessage,
    isAvailable,
    startListening,
    stopListening,
    resetTranscript,
    clearError,
  };
}
