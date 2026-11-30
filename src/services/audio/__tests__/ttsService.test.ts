import { describe, expect, it, vi } from 'vitest';
import {
  splitTextIntoSpeechChunks,
  TtsService,
  type SpeechSynthesisLike,
  type SpeechSynthesisUtteranceLike,
  type SpeechSynthesisVoiceLike,
} from '../ttsService.ts';
import { findMatchingTtsVoice } from '../../../utils/aiLanguages.ts';

class MockUtterance implements SpeechSynthesisUtteranceLike {
  text: string;
  lang = '';
  rate = 1;
  pitch = 1;
  volume = 1;
  voice: SpeechSynthesisVoiceLike | null = null;
  onstart: ((event: unknown) => void) | null = null;
  onend: ((event: unknown) => void) | null = null;
  onerror: ((event: { error?: string }) => void) | null = null;
  onpause: ((event: unknown) => void) | null = null;
  onresume: ((event: unknown) => void) | null = null;
  onboundary: ((event: { charIndex?: number; name?: string }) => void) | null = null;

  constructor(text: string) {
    this.text = text;
  }
}

function createMockSynthesis(initialVoices: SpeechSynthesisVoiceLike[] = []) {
  let voices = [...initialVoices];
  const voicesListeners = new Set<() => void>();
  const spokenUtterances: MockUtterance[] = [];

  const speakMock = vi.fn<(utterance: SpeechSynthesisUtteranceLike) => void>(
    (utterance) => {
      spokenUtterances.push(utterance as MockUtterance);
      synthesis.speaking = true;
      synthesis.paused = false;
    }
  );
  const pauseMock = vi.fn<() => void>(() => {
    synthesis.paused = true;
    synthesis.speaking = false;
  });
  const resumeMock = vi.fn<() => void>(() => {
    synthesis.paused = false;
    synthesis.speaking = true;
  });
  const cancelMock = vi.fn<() => void>(() => {
    synthesis.speaking = false;
    synthesis.pending = false;
    synthesis.paused = false;
  });

  const synthesis: SpeechSynthesisLike & {
    triggerVoicesChanged: (nextVoices: SpeechSynthesisVoiceLike[]) => void;
    spokenUtterances: MockUtterance[];
    speakMock: typeof speakMock;
    pauseMock: typeof pauseMock;
    resumeMock: typeof resumeMock;
    cancelMock: typeof cancelMock;
  } = {
    speaking: false,
    pending: false,
    paused: false,
    onvoiceschanged: null,
    spokenUtterances,
    speakMock,
    pauseMock,
    resumeMock,
    cancelMock,
    getVoices: () => voices,
    speak: (utterance) => speakMock(utterance),
    pause: () => pauseMock(),
    resume: () => resumeMock(),
    cancel: () => cancelMock(),
    addEventListener: (type, listener) => {
      if (type === 'voiceschanged') {
        voicesListeners.add(listener);
      }
    },
    removeEventListener: (type, listener) => {
      if (type === 'voiceschanged') {
        voicesListeners.delete(listener);
      }
    },
    triggerVoicesChanged: (nextVoices: SpeechSynthesisVoiceLike[]) => {
      voices = [...nextVoices];
      for (const listener of voicesListeners) {
        listener();
      }
      synthesis.onvoiceschanged?.();
    },
  };

  return synthesis;
}

const SAMPLE_VOICES: SpeechSynthesisVoiceLike[] = [
  {
    voiceURI: 'voice-en-us',
    name: 'Samantha',
    lang: 'en-US',
    default: true,
    localService: true,
  },
  {
    voiceURI: 'voice-en-gb',
    name: 'Daniel',
    lang: 'en-GB',
    default: false,
    localService: true,
  },
  {
    voiceURI: 'voice-fr-fr',
    name: 'Amelie',
    lang: 'fr-FR',
    default: false,
    localService: false,
  },
];

describe('TtsService (Real Web Speech API controller)', () => {
  it('detects unsupported browsers cleanly without throwing', () => {
    const service = new TtsService({ synthesis: null, UtteranceCtor: undefined });
    const state = service.getState();

    expect(state.supported).toBe(false);
    expect(state.status).toBe('unsupported');
    expect(state.errorMessage).toContain('does not support');

    service.play('Hello world');
    expect(service.getState().status).toBe('unsupported');
  });

  it('starts real speech playback via speechSynthesis.speak with SpeechSynthesisUtterance', () => {
    const synthesis = createMockSynthesis(SAMPLE_VOICES);
    const service = new TtsService({ synthesis, UtteranceCtor: MockUtterance });

    service.play('Gravity bends spacetime around massive objects.');

    expect(synthesis.cancelMock).toHaveBeenCalledTimes(1);
    expect(synthesis.speakMock).toHaveBeenCalledTimes(1);

    const utterance = synthesis.spokenUtterances[0];
    expect(utterance.text).toBe('Gravity bends spacetime around massive objects.');
    expect(utterance.rate).toBe(1);
    expect(utterance.voice?.voiceURI).toBe('voice-en-us');
    expect(utterance.lang).toBe('en-US');

    utterance.onstart?.({});
    expect(service.getState().status).toBe('speaking');
    expect(service.getState().progress.currentSnippet).toBe(
      'Gravity bends spacetime around massive objects.'
    );
  });

  it('supports pause, resume, and play-while-paused on the same text', () => {
    const synthesis = createMockSynthesis(SAMPLE_VOICES);
    const service = new TtsService({ synthesis, UtteranceCtor: MockUtterance });
    const text = 'Spaced retrieval strengthens memory over time.';

    service.play(text);
    expect(service.getState().status).toBe('speaking');

    service.pause();
    expect(synthesis.pauseMock).toHaveBeenCalledTimes(1);
    expect(service.getState().status).toBe('paused');

    service.resume();
    expect(synthesis.resumeMock).toHaveBeenCalledTimes(1);
    expect(service.getState().status).toBe('speaking');

    // Pause again and call play with the same text -> should resume instead of restarting
    service.pause();
    expect(service.getState().status).toBe('paused');
    service.play(text);
    expect(synthesis.resumeMock).toHaveBeenCalledTimes(2);
    expect(synthesis.speakMock).toHaveBeenCalledTimes(1);
    expect(service.getState().status).toBe('speaking');
  });

  it('stops playback cleanly and resets progress', () => {
    const synthesis = createMockSynthesis(SAMPLE_VOICES);
    const service = new TtsService({ synthesis, UtteranceCtor: MockUtterance });

    service.play('First topic summary.');
    const utterance = synthesis.spokenUtterances[0];
    utterance.onboundary?.({ charIndex: 6 });
    expect(service.getState().progress.percentage).toBeGreaterThan(0);

    service.stop();
    expect(synthesis.cancelMock).toHaveBeenCalledTimes(2);
    expect(service.getState().status).toBe('idle');
    expect(service.getState().progress.charIndex).toBe(0);
    expect(service.getState().progress.percentage).toBeNull();
    expect(service.getState().progress.currentSnippet).toBe('');
  });

  it('cancels previous speech before switching to new content and ignores stale callbacks', () => {
    const synthesis = createMockSynthesis(SAMPLE_VOICES);
    const service = new TtsService({ synthesis, UtteranceCtor: MockUtterance });

    service.play('Old topic explanation.');
    const firstUtterance = synthesis.spokenUtterances[0];

    service.play('New topic explanation.');
    const secondUtterance = synthesis.spokenUtterances[1];

    expect(synthesis.cancelMock).toHaveBeenCalledTimes(2);
    expect(synthesis.speakMock).toHaveBeenCalledTimes(2);
    expect(service.getState().status).toBe('speaking');

    // Stale callbacks from the cancelled first utterance must be ignored
    firstUtterance.onerror?.({ error: 'interrupted' });
    firstUtterance.onerror?.({ error: 'synthesis-failed' });
    firstUtterance.onend?.({});
    expect(service.getState().status).toBe('speaking');

    // Current utterance finishing sets status to ended
    secondUtterance.onend?.({});
    expect(service.getState().status).toBe('ended');
    expect(service.getState().progress.percentage).toBe(100);
  });

  it('rejects empty text without calling speechSynthesis.speak', () => {
    const synthesis = createMockSynthesis(SAMPLE_VOICES);
    const service = new TtsService({ synthesis, UtteranceCtor: MockUtterance });

    service.play('   \n\t  ');
    expect(synthesis.speakMock).not.toHaveBeenCalled();
    expect(service.getState().status).toBe('error');
    expect(service.getState().errorMessage).toContain('No readable text');
  });

  it('handles speech error events while ignoring intentional canceled/interrupted codes', () => {
    const synthesis = createMockSynthesis(SAMPLE_VOICES);
    const service = new TtsService({ synthesis, UtteranceCtor: MockUtterance });

    service.play('Testing error handling.');
    const utterance = synthesis.spokenUtterances[0];

    utterance.onerror?.({ error: 'canceled' });
    expect(service.getState().status).toBe('speaking');

    utterance.onerror?.({ error: 'not-allowed' });
    expect(service.getState().status).toBe('error');
    expect(service.getState().errorMessage).toContain('blocked');
  });

  it('loads voices asynchronously via voiceschanged and clears missing selected voice', () => {
    const synthesis = createMockSynthesis([]);
    const service = new TtsService({ synthesis, UtteranceCtor: MockUtterance });

    expect(service.getState().voices).toEqual([]);
    expect(service.getState().voicesLoaded).toBe(false);

    synthesis.triggerVoicesChanged(SAMPLE_VOICES);
    expect(service.getState().voicesLoaded).toBe(true);
    expect(service.getState().voices).toHaveLength(3);

    service.setVoiceURI('voice-fr-fr');
    expect(service.getState().selectedVoiceURI).toBe('voice-fr-fr');

    // If voice disappears in a subsequent voiceschanged event, reset cleanly to null fallback
    synthesis.triggerVoicesChanged([SAMPLE_VOICES[0]]);
    expect(service.getState().selectedVoiceURI).toBeNull();
  });

  it('updates playback rate and language settings and sets pending note mid-playback', () => {
    const synthesis = createMockSynthesis(SAMPLE_VOICES);
    const service = new TtsService({ synthesis, UtteranceCtor: MockUtterance });

    service.setRate(1.5);
    service.setLanguage('en-GB');
    expect(service.getState().rate).toBe(1.5);
    expect(service.getState().selectedLang).toBe('en-GB');
    expect(service.getState().selectedVoiceURI).toBe('voice-en-gb');
    expect(service.getState().pendingSettingsNote).toBeNull();

    service.play('Testing rate and British English voice.');
    const firstUtterance = synthesis.spokenUtterances[0];
    expect(firstUtterance.rate).toBe(1.5);
    expect(firstUtterance.voice?.voiceURI).toBe('voice-en-gb');

    // Changing rate mid-playback shows non-intrusive pendingSettingsNote without cancelling
    service.setRate(2);
    expect(service.getState().status).toBe('speaking');
    expect(service.getState().pendingSettingsNote).toContain('2x');
  });

  it('tracks honest real progress via onboundary and keeps percentage null when boundary is unsupported', () => {
    const synthesis = createMockSynthesis(SAMPLE_VOICES);
    const service = new TtsService({ synthesis, UtteranceCtor: MockUtterance });

    service.play('Alpha beta gamma delta.');
    expect(service.getState().progress.percentage).toBeNull();
    expect(service.getState().progress.boundarySupported).toBe(false);

    const utterance = synthesis.spokenUtterances[0];
    utterance.onboundary?.({ charIndex: 11 });
    expect(service.getState().progress.boundarySupported).toBe(true);
    expect(service.getState().progress.charIndex).toBe(11);
    expect(service.getState().progress.percentage).toBe(Math.round((11 / 23) * 100));
  });

  it('chunks long text into sequential utterances and advances cleanly on onend', () => {
    const longText = [
      'Sentence one explains how solar panels generate direct current during midday peaks.',
      'Sentence two explains why iron-air batteries provide multi-day backup for regional grids.',
      'Sentence three explains how pumped hydro reservoirs store gravitational potential energy.',
      'Sentence four explains how regional interconnectors balance wind surpluses across valleys.',
    ].join(' ');

    const chunks = splitTextIntoSpeechChunks(longText);
    expect(chunks.length).toBeGreaterThan(1);

    const synthesis = createMockSynthesis(SAMPLE_VOICES);
    const service = new TtsService({ synthesis, UtteranceCtor: MockUtterance });

    service.play(longText);
    expect(synthesis.speakMock).toHaveBeenCalledTimes(1);
    expect(service.getState().progress.totalChunks).toBe(chunks.length);

    for (let i = 0; i < chunks.length; i += 1) {
      const currentUtterance = synthesis.spokenUtterances[i];
      expect(currentUtterance.text).toBe(chunks[i].text);
      currentUtterance.onend?.({});
    }

    expect(synthesis.speakMock).toHaveBeenCalledTimes(chunks.length);
    expect(service.getState().status).toBe('ended');
    expect(service.getState().progress.percentage).toBe(100);
  });

  it('cleans up active speech and voiceschanged listener on destroy', () => {
    const synthesis = createMockSynthesis(SAMPLE_VOICES);
    const service = new TtsService({ synthesis, UtteranceCtor: MockUtterance });

    service.play('Cleanup verification.');
    service.destroy();

    expect(synthesis.cancelMock).toHaveBeenCalledTimes(2);
    // Subsequent play after destroy is ignored safely
    service.play('Should not speak');
    expect(synthesis.speakMock).toHaveBeenCalledTimes(1);
  });

  it('connects multilingual selection to matching browser voice and falls back to default when unavailable', () => {
    const voicesWithMalayalam: SpeechSynthesisVoiceLike[] = [
      ...SAMPLE_VOICES,
      {
        voiceURI: 'voice-ml-in',
        name: 'Sobhana',
        lang: 'ml-IN',
        default: false,
        localService: true,
      },
      {
        voiceURI: 'voice-hi-in',
        name: 'Lekha',
        lang: 'hi-IN',
        default: false,
        localService: true,
      },
    ];

    const synthesis = createMockSynthesis(voicesWithMalayalam);
    const service = new TtsService({ synthesis, UtteranceCtor: MockUtterance });

    // Selecting Malayalam selects matching ml-IN voice
    service.setLanguage('ml-IN');
    expect(service.getState().selectedLang).toBe('ml-IN');
    expect(service.getState().selectedVoiceURI).toBe('voice-ml-in');

    service.play('ക്വാണ്ടം കമ്പ്യൂട്ടിംഗ് ലളിതമായി');
    expect(synthesis.spokenUtterances[0].voice?.voiceURI).toBe('voice-ml-in');
    expect(synthesis.spokenUtterances[0].lang).toBe('ml-IN');

    // Selecting Tamil when no Tamil voice exists resets selectedVoiceURI and falls back to default voice
    service.setLanguage('ta-IN');
    expect(service.getState().selectedLang).toBe('ta-IN');
    expect(service.getState().selectedVoiceURI).toBeNull();

    service.play('தமிழ் விளக்கம்');
    expect(synthesis.spokenUtterances[1].voice?.voiceURI).toBe('voice-en-us');

    // Helper checks across supported languages
    expect(findMatchingTtsVoice(voicesWithMalayalam, 'Malayalam')?.voiceURI).toBe('voice-ml-in');
    expect(findMatchingTtsVoice(voicesWithMalayalam, 'Hindi')?.voiceURI).toBe('voice-hi-in');
    expect(findMatchingTtsVoice(voicesWithMalayalam, 'Tamil')).toBeNull();
  });
});
