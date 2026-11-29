import { AlertCircle, Mic, MicOff, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

export type VoiceState = 'idle' | 'listening' | 'error';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  0: SpeechRecognitionAlternativeLike;
  isFinal: boolean;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

interface VoiceInputButtonProps {
  onFocusInput: () => void;
  onTranscript: (text: string) => void;
  inputLabel?: string;
}

export function VoiceInputButton({
  onFocusInput,
  onTranscript,
  inputLabel = 'search field',
}: VoiceInputButtonProps) {
  const [voiceState, setVoiceState] = useState<VoiceState>('idle');
  const [showGuide, setShowGuide] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
    };
  }, []);

  const getSpeechRecognitionConstructor = (): (new () => SpeechRecognitionLike) | null => {
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
  };

  const handleVoiceClick = () => {
    setErrorMessage(null);
    onFocusInput();

    if (voiceState === 'listening') {
      recognitionRef.current?.stop();
      setVoiceState('idle');
      return;
    }

    setShowGuide((prev) => !prev);
  };

  const startBrowserPreview = () => {
    setErrorMessage(null);
    onFocusInput();
    const SpeechRec = getSpeechRecognitionConstructor();

    if (!SpeechRec) {
      setVoiceState('error');
      setErrorMessage(
        'Browser speech preview is unavailable here. Focus the input and dictate directly with Wispr Flow.'
      );
      return;
    }

    try {
      const recognition = new SpeechRec();
      recognition.lang = 'en-US';
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;

      recognition.onresult = (event: SpeechRecognitionEventLike) => {
        const lastIndex = event.results.length - 1;
        if (lastIndex >= 0) {
          const transcript = event.results[lastIndex][0].transcript;
          onTranscript(transcript);
        }
      };

      recognition.onerror = (event: { error: string }) => {
        setVoiceState('error');
        setErrorMessage(
          event.error === 'not-allowed'
            ? 'Microphone permission was declined. You can still dictate directly using Wispr Flow.'
            : 'Voice capture interrupted. Try again or dictate with Wispr Flow.'
        );
      };

      recognition.onend = () => {
        setVoiceState((current) => (current === 'error' ? 'error' : 'idle'));
      };

      recognitionRef.current = recognition;
      setVoiceState('listening');
      recognition.start();
    } catch {
      setVoiceState('error');
      setErrorMessage('Could not start browser microphone preview. Use Wispr Flow dictation.');
    }
  };

  const buttonStyles =
    voiceState === 'listening'
      ? 'bg-[#23483C] text-white border-[#23483C] dark:bg-[#A8C9B1] dark:text-[#141916] dark:border-[#A8C9B1]'
      : voiceState === 'error'
        ? 'bg-[#FDF4E7] dark:bg-[#26312A] text-[#9A5B13] dark:text-[#E9B965] border-[#E9B965] dark:border-[#E9B965]/50'
        : 'bg-[#E5EEE7] dark:bg-[#26312A] text-[#23483C] dark:text-[#A8C9B1] border-transparent hover:bg-[#D7E6DB] dark:hover:bg-[#344239]';

  return (
    <div className="relative shrink-0">
      <button
        type="button"
        onClick={handleVoiceClick}
        aria-label={
          voiceState === 'listening'
            ? 'Stop listening for voice input'
            : `Dictate into ${inputLabel} with Wispr Flow or microphone`
        }
        aria-pressed={voiceState === 'listening'}
        aria-expanded={showGuide}
        className={`min-h-[44px] min-w-[44px] px-3 inline-flex items-center justify-center gap-2 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#23483C] dark:focus-visible:outline-[#A8C9B1] ${buttonStyles}`}
      >
        {voiceState === 'error' ? (
          <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
        ) : voiceState === 'listening' ? (
          <MicOff className="w-4 h-4 shrink-0" aria-hidden="true" />
        ) : (
          <Mic className="w-4 h-4 shrink-0" aria-hidden="true" />
        )}
        <span className="hidden sm:inline">
          {voiceState === 'listening'
            ? 'Listening...'
            : voiceState === 'error'
              ? 'Voice retry'
              : 'Voice'}
        </span>
      </button>

      {showGuide && (
        <div
          role="dialog"
          aria-label="Wispr Flow voice dictation guide"
          className="absolute right-0 top-[calc(100%+8px)] z-40 w-72 sm:w-80 bg-white dark:bg-[#1D2520] border border-[#E5E3DA] dark:border-[#344239] rounded-xl shadow-lg p-4 text-left"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-sm font-semibold text-[#23483C] dark:text-[#A8C9B1]">
                Ready for Wispr Flow dictation
              </p>
              <p className="text-xs text-[#777970] dark:text-[#B0B9B1] mt-1 leading-relaxed">
                This {inputLabel} is focused. Hold your Wispr Flow hotkey or tap dictation on
                your device to speak naturally directly into ELIO.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#777970] dark:text-[#B0B9B1] hover:text-[#242822] dark:hover:text-[#F1F3EF] hover:bg-[#FAF8F3] dark:hover:bg-[#26312A]"
              aria-label="Close voice dictation guide"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {errorMessage && (
            <p className="mt-2.5 text-xs text-[#9A5B13] dark:text-[#E9B965] bg-[#FDF4E7] dark:bg-[#26312A] border border-[#E9B965]/60 rounded-lg px-2.5 py-2">
              {errorMessage}
            </p>
          )}

          <div className="mt-3 pt-3 border-t border-[#E5E3DA] dark:border-[#344239] flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={startBrowserPreview}
              className="min-h-[40px] px-3 py-1.5 rounded-lg bg-[#23483C] dark:bg-[#A8C9B1] text-white dark:text-[#141916] text-xs font-medium hover:bg-[#1B382F] dark:hover:bg-[#8EB79A] transition-colors whitespace-nowrap"
            >
              {voiceState === 'listening' ? 'Listening via Browser...' : 'Browser Mic Preview'}
            </button>
            <button
              type="button"
              onClick={() => {
                onFocusInput();
                setShowGuide(false);
              }}
              className="min-h-[40px] px-2.5 py-1.5 rounded-lg text-xs font-medium text-[#547D68] dark:text-[#8EB79A] hover:text-[#23483C] dark:hover:text-[#A8C9B1] hover:bg-[#FAF8F3] dark:hover:bg-[#26312A] transition-colors whitespace-nowrap"
            >
              Type or Dictate
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
