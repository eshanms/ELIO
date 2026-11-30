import type { AiLanguage, VoiceAudioBookmark, VoiceTurn } from '../../types/elio.ts';
import { getAiLanguageConfig } from '../../utils/aiLanguages.ts';

export type VoiceConversationStatus =
  | 'idle'
  | 'listening'
  | 'user_speaking'
  | 'processing'
  | 'speaking'
  | 'paused'
  | 'error';

export type VoiceLanguageSelectionId =
  | 'English'
  | 'Malayalam'
  | 'Hindi'
  | 'Malayalam-English'
  | 'Hindi-English';

export interface VoiceLanguageChoice {
  id: VoiceLanguageSelectionId;
  label: string;
  aiLanguage: AiLanguage;
  mixedPreference?: 'malayalam-english' | 'hindi-english';
  speechRecLang: string;
  ttsLang: string;
}

export const VOICE_LANGUAGE_CHOICES: readonly VoiceLanguageChoice[] = [
  {
    id: 'English',
    label: 'English',
    aiLanguage: 'English',
    speechRecLang: 'en-US',
    ttsLang: 'en-US',
  },
  {
    id: 'Malayalam',
    label: 'Malayalam (മലയാളം)',
    aiLanguage: 'Malayalam',
    speechRecLang: 'ml-IN',
    ttsLang: 'ml-IN',
  },
  {
    id: 'Hindi',
    label: 'Hindi (हिन्दी)',
    aiLanguage: 'Hindi',
    speechRecLang: 'hi-IN',
    ttsLang: 'hi-IN',
  },
  {
    id: 'Malayalam-English',
    label: 'Malayalam-English',
    aiLanguage: 'Malayalam',
    mixedPreference: 'malayalam-english',
    speechRecLang: 'en-IN',
    ttsLang: 'en-IN',
  },
  {
    id: 'Hindi-English',
    label: 'Hindi-English',
    aiLanguage: 'Hindi',
    mixedPreference: 'hindi-english',
    speechRecLang: 'en-IN',
    ttsLang: 'hi-IN',
  },
] as const;

export function resolveVoiceLanguageChoice(id: VoiceLanguageSelectionId): VoiceLanguageChoice {
  return VOICE_LANGUAGE_CHOICES.find((item) => item.id === id) ?? VOICE_LANGUAGE_CHOICES[0];
}

export function resolveSelectionFromAiLanguage(
  language: AiLanguage,
  mixed?: 'malayalam-english' | 'hindi-english' | null
): VoiceLanguageSelectionId {
  if (mixed === 'malayalam-english') return 'Malayalam-English';
  if (mixed === 'hindi-english') return 'Hindi-English';
  if (language === 'Malayalam') return 'Malayalam';
  if (language === 'Hindi') return 'Hindi';
  return 'English';
}

export interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence?: number;
}

export interface SpeechRecognitionResultLike {
  0: SpeechRecognitionAlternativeLike;
  isFinal: boolean;
  length: number;
}

export interface SpeechRecognitionEventLike {
  resultIndex?: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

export interface SpeechRecognitionErrorEventLike {
  error: string;
  message?: string;
}

export interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onspeechstart: (() => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort?: () => void;
}

export function getSpeechRecognitionCtor(): (new () => SpeechRecognitionLike) | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

export function isMicrophoneErrorDenied(errorCode: string): boolean {
  const normalized = errorCode.toLowerCase();
  return normalized === 'not-allowed' || normalized === 'service-not-allowed' || normalized === 'audio-capture';
}

export function formatSpeechRecognitionError(errorCode: string): string {
  switch (errorCode.toLowerCase()) {
    case 'not-allowed':
    case 'service-not-allowed':
      return 'Microphone permission was blocked. Allow microphone access in your browser site settings, or type/use Wispr Flow below.';
    case 'audio-capture':
      return 'No microphone was detected on this device. Connect a mic or use the text prompt below.';
    case 'no-speech':
      return 'Did not hear anything yet. Tap the orb or speak clearly to continue.';
    case 'network':
      return 'Speech recognition network error. Check your connection or use text input below.';
    default:
      return 'Voice listening paused unexpectedly. Tap the microphone to try again.';
  }
}

export function getVoiceStatusLabel(status: VoiceConversationStatus): string {
  switch (status) {
    case 'idle':
      return 'Ready to talk';
    case 'listening':
      return 'Listening...';
    case 'user_speaking':
      return 'Hearing you...';
    case 'processing':
      return 'Thinking...';
    case 'speaking':
      return 'ELIO speaking';
    case 'paused':
      return 'Paused';
    case 'error':
      return 'Attention needed';
  }
}

export function buildContinuePromptFromSession(session: {
  topic: string;
  history: VoiceTurn[];
  summary?: string;
}): string {
  const lastElio = [...session.history].reverse().find((t) => t.role === 'elio');
  if (session.summary) {
    return `Welcome back! Last time you were exploring ${session.topic}. ${session.summary} Would you like to continue with an example, go deeper, or take a quick voice quiz?`;
  }
  if (lastElio) {
    const firstSentence = lastElio.text.split(/(?<=[.!?])\s+/)[0] || lastElio.text;
    return `Welcome back to ${session.topic}. Last time we discussed: ${firstSentence} What would you like to explore next?`;
  }
  return `Welcome back to ${session.topic}. Ask me anything to pick up where you left off.`;
}

export function getEffectiveBcp47(choice: VoiceLanguageChoice): string {
  if (choice.ttsLang) return choice.ttsLang;
  return getAiLanguageConfig(choice.aiLanguage).bcp47;
}

export function makeBookmarkFromTurn(
  topic: string,
  turn: VoiceTurn | undefined,
  language: AiLanguage
): Omit<VoiceAudioBookmark, 'id' | 'createdAt'> | null {
  if (!turn || !turn.text.trim()) return null;
  return {
    topic: topic || 'Voice Insight',
    excerpt: turn.text.trim().slice(0, 600),
    language,
  };
}
