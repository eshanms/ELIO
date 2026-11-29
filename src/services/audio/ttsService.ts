export const TTS_RATES = [0.75, 1, 1.25, 1.5, 1.75, 2] as const;
export type TtsRate = (typeof TTS_RATES)[number];

export type TtsPlaybackStatus =
  | 'idle'
  | 'speaking'
  | 'paused'
  | 'ended'
  | 'error'
  | 'unsupported';

export interface TtsVoiceInfo {
  voiceURI: string;
  name: string;
  lang: string;
  default: boolean;
  localService: boolean;
}

export interface TtsProgress {
  charIndex: number;
  charLength: number;
  percentage: number | null;
  boundarySupported: boolean;
  currentSnippet: string;
  chunkIndex: number;
  totalChunks: number;
}

export interface TtsState {
  supported: boolean;
  status: TtsPlaybackStatus;
  voices: TtsVoiceInfo[];
  voicesLoaded: boolean;
  selectedVoiceURI: string | null;
  selectedLang: string;
  rate: TtsRate;
  progress: TtsProgress;
  errorMessage: string | null;
  pendingSettingsNote: string | null;
}

export interface SpeechSynthesisVoiceLike {
  voiceURI: string;
  name: string;
  lang: string;
  default: boolean;
  localService: boolean;
}

export interface SpeechSynthesisBoundaryEventLike {
  charIndex?: number;
  name?: string;
}

export interface SpeechSynthesisErrorEventLike {
  error?: string;
}

export interface SpeechSynthesisUtteranceLike {
  text: string;
  lang: string;
  rate: number;
  pitch: number;
  volume: number;
  voice: SpeechSynthesisVoiceLike | null;
  onstart: ((event: unknown) => void) | null;
  onend: ((event: unknown) => void) | null;
  onerror: ((event: SpeechSynthesisErrorEventLike) => void) | null;
  onpause: ((event: unknown) => void) | null;
  onresume: ((event: unknown) => void) | null;
  onboundary: ((event: SpeechSynthesisBoundaryEventLike) => void) | null;
}

export interface SpeechSynthesisLike {
  speaking: boolean;
  pending: boolean;
  paused: boolean;
  onvoiceschanged?: (() => void) | null;
  getVoices: () => SpeechSynthesisVoiceLike[];
  speak: (utterance: SpeechSynthesisUtteranceLike) => void;
  pause: () => void;
  resume: () => void;
  cancel: () => void;
  addEventListener?: (type: 'voiceschanged', listener: () => void) => void;
  removeEventListener?: (type: 'voiceschanged', listener: () => void) => void;
}

export interface TtsServiceOptions {
  synthesis?: SpeechSynthesisLike | null;
  UtteranceCtor?: new (text: string) => SpeechSynthesisUtteranceLike;
}

export interface TextChunk {
  text: string;
  startOffset: number;
}

const MAX_CHUNK_CHARS = 260;

export function splitTextIntoSpeechChunks(rawText: string): TextChunk[] {
  const cleaned = rawText.replace(/\s+/g, ' ').trim();
  if (!cleaned) return [];

  // Split by sentence endings while preserving readable sentence chunks
  const sentences = cleaned.match(/[^.!?]+(?:[.!?]+|$)/g) ?? [cleaned];
  const chunks: TextChunk[] = [];
  let cursor = 0;

  for (const rawSentence of sentences) {
    const sentence = rawSentence.trim();
    if (!sentence) continue;

    if (sentence.length <= MAX_CHUNK_CHARS) {
      const idx = cleaned.indexOf(sentence, cursor);
      const startOffset = idx >= 0 ? idx : cursor;
      chunks.push({ text: sentence, startOffset });
      cursor = startOffset + sentence.length;
      continue;
    }

    // Break extra-long sentences cleanly on whitespace
    let remaining = sentence;
    let localBase = cleaned.indexOf(sentence, cursor);
    if (localBase < 0) localBase = cursor;

    while (remaining.length > MAX_CHUNK_CHARS) {
      let splitAt = remaining.lastIndexOf(' ', MAX_CHUNK_CHARS);
      if (splitAt < MAX_CHUNK_CHARS * 0.4) {
        splitAt = MAX_CHUNK_CHARS;
      }
      const part = remaining.slice(0, splitAt).trim();
      if (part) {
        chunks.push({ text: part, startOffset: localBase });
      }
      remaining = remaining.slice(splitAt).trim();
      localBase += splitAt + 1;
    }
    if (remaining) {
      chunks.push({ text: remaining, startOffset: localBase });
    }
    cursor = localBase + remaining.length;
  }

  return chunks;
}

function getDefaultSynthesis(): SpeechSynthesisLike | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return null;
  }
  return window.speechSynthesis as unknown as SpeechSynthesisLike;
}

function getDefaultUtteranceCtor():
  | (new (text: string) => SpeechSynthesisUtteranceLike)
  | null {
  if (typeof window === 'undefined' || typeof window.SpeechSynthesisUtterance === 'undefined') {
    return null;
  }
  return window.SpeechSynthesisUtterance as unknown as new (
    text: string
  ) => SpeechSynthesisUtteranceLike;
}

export class TtsService {
  private readonly synthesis: SpeechSynthesisLike | null;
  private readonly UtteranceCtor:
    | (new (text: string) => SpeechSynthesisUtteranceLike)
    | null;

  private rawVoices: SpeechSynthesisVoiceLike[] = [];
  private listeners = new Set<(state: TtsState) => void>();
  private sessionId = 0;
  private activeText = '';
  private chunks: TextChunk[] = [];
  private destroyed = false;

  private state: TtsState;

  private readonly handleVoicesChanged = () => {
    this.refreshVoices();
  };

  constructor(options: TtsServiceOptions = {}) {
    this.synthesis =
      options.synthesis !== undefined ? options.synthesis : getDefaultSynthesis();
    this.UtteranceCtor =
      options.UtteranceCtor !== undefined ? options.UtteranceCtor : getDefaultUtteranceCtor();

    const supported = Boolean(this.synthesis && this.UtteranceCtor);

    this.state = {
      supported,
      status: supported ? 'idle' : 'unsupported',
      voices: [],
      voicesLoaded: false,
      selectedVoiceURI: null,
      selectedLang: 'all',
      rate: 1,
      progress: {
        charIndex: 0,
        charLength: 0,
        percentage: null,
        boundarySupported: false,
        currentSnippet: '',
        chunkIndex: 0,
        totalChunks: 0,
      },
      errorMessage: supported
        ? null
        : 'Your current browser does not support native Web Speech synthesis playback.',
      pendingSettingsNote: null,
    };

    if (supported && this.synthesis) {
      this.refreshVoices();
      if (this.synthesis.addEventListener) {
        this.synthesis.addEventListener('voiceschanged', this.handleVoicesChanged);
      } else {
        this.synthesis.onvoiceschanged = this.handleVoicesChanged;
      }
    }
  }

  getState(): TtsState {
    return this.state;
  }

  subscribe(listener: (state: TtsState) => void): () => void {
    this.listeners.add(listener);
    listener(this.state);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(partial: Partial<TtsState>): void {
    if (this.destroyed) return;
    this.state = { ...this.state, ...partial };
    for (const listener of this.listeners) {
      listener(this.state);
    }
  }

  private updateProgress(partial: Partial<TtsProgress>): void {
    this.emit({
      progress: {
        ...this.state.progress,
        ...partial,
      },
    });
  }

  refreshVoices(): void {
    if (!this.synthesis) return;
    try {
      const list = this.synthesis.getVoices() ?? [];
      this.rawVoices = list;
      const normalized: TtsVoiceInfo[] = list.map((v) => ({
        voiceURI: v.voiceURI,
        name: v.name,
        lang: v.lang,
        default: Boolean(v.default),
        localService: Boolean(v.localService),
      }));

      let nextVoiceURI = this.state.selectedVoiceURI;
      if (nextVoiceURI && !normalized.some((v) => v.voiceURI === nextVoiceURI)) {
        nextVoiceURI = null;
      }

      this.emit({
        voices: normalized,
        voicesLoaded: normalized.length > 0,
        selectedVoiceURI: nextVoiceURI,
      });
    } catch {
      // Ignore transient browser getVoices errors
    }
  }

  private resolveVoice(): SpeechSynthesisVoiceLike | null {
    if (this.rawVoices.length === 0) {
      this.refreshVoices();
    }
    if (this.state.selectedVoiceURI) {
      const matched = this.rawVoices.find(
        (v) => v.voiceURI === this.state.selectedVoiceURI
      );
      if (matched) return matched;
    }
    if (this.state.selectedLang !== 'all') {
      const langLower = this.state.selectedLang.toLowerCase();
      const byLang =
        this.rawVoices.find(
          (v) => v.lang.toLowerCase() === langLower && v.default
        ) ??
        this.rawVoices.find((v) => v.lang.toLowerCase() === langLower) ??
        this.rawVoices.find((v) =>
          v.lang.toLowerCase().startsWith(langLower.split('-')[0])
        );
      if (byLang) return byLang;
    }
    return this.rawVoices.find((v) => v.default) ?? null;
  }

  play(rawText: string): void {
    if (!this.synthesis || !this.UtteranceCtor) {
      this.emit({
        supported: false,
        status: 'unsupported',
        errorMessage:
          'Your current browser does not support native Web Speech synthesis playback.',
      });
      return;
    }

    const normalized = rawText.replace(/\s+/g, ' ').trim();
    if (!normalized) {
      this.stop();
      this.emit({
        status: 'error',
        errorMessage: 'No readable text is available to speak for this item.',
      });
      return;
    }

    // If paused on the exact same text, Play resumes cleanly
    if (this.state.status === 'paused' && normalized === this.activeText) {
      this.resume();
      return;
    }

    // Cancel any existing speech and start a fresh session
    this.sessionId += 1;
    const currentSession = this.sessionId;
    try {
      this.synthesis.cancel();
    } catch {
      // Ignore cancel errors before starting fresh utterance
    }

    this.activeText = normalized;
    this.chunks = splitTextIntoSpeechChunks(normalized);

    if (this.chunks.length === 0) {
      this.emit({
        status: 'error',
        errorMessage: 'No readable text is available to speak for this item.',
      });
      return;
    }

    this.emit({
      status: 'speaking',
      errorMessage: null,
      pendingSettingsNote: null,
      progress: {
        charIndex: 0,
        charLength: normalized.length,
        percentage: this.state.progress.boundarySupported ? 0 : null,
        boundarySupported: this.state.progress.boundarySupported,
        currentSnippet: this.chunks[0].text,
        chunkIndex: 0,
        totalChunks: this.chunks.length,
      },
    });

    this.speakChunk(0, currentSession);
  }

  private speakChunk(chunkIdx: number, sessionId: number): void {
    if (
      this.destroyed ||
      sessionId !== this.sessionId ||
      !this.synthesis ||
      !this.UtteranceCtor
    ) {
      return;
    }

    const chunk = this.chunks[chunkIdx];
    if (!chunk) {
      this.emit({
        status: 'ended',
        pendingSettingsNote: null,
        progress: {
          ...this.state.progress,
          charIndex: this.activeText.length,
          charLength: this.activeText.length,
          percentage: 100,
          currentSnippet: '',
          chunkIndex: this.chunks.length,
          totalChunks: this.chunks.length,
        },
      });
      return;
    }

    const utterance = new this.UtteranceCtor(chunk.text);
    const chosenVoice = this.resolveVoice();

    utterance.rate = this.state.rate;
    utterance.pitch = 1;
    utterance.volume = 1;
    utterance.voice = chosenVoice;
    if (chosenVoice?.lang) {
      utterance.lang = chosenVoice.lang;
    } else if (this.state.selectedLang !== 'all') {
      utterance.lang = this.state.selectedLang;
    }

    utterance.onstart = () => {
      if (this.destroyed || sessionId !== this.sessionId) return;
      this.emit({
        status: 'speaking',
        errorMessage: null,
      });
      this.updateProgress({
        currentSnippet: chunk.text,
        chunkIndex: chunkIdx,
        totalChunks: this.chunks.length,
      });
    };

    utterance.onpause = () => {
      if (this.destroyed || sessionId !== this.sessionId) return;
      this.emit({ status: 'paused' });
    };

    utterance.onresume = () => {
      if (this.destroyed || sessionId !== this.sessionId) return;
      this.emit({ status: 'speaking' });
    };

    utterance.onboundary = (event: SpeechSynthesisBoundaryEventLike) => {
      if (this.destroyed || sessionId !== this.sessionId) return;
      if (typeof event.charIndex !== 'number' || !Number.isFinite(event.charIndex)) {
        return;
      }
      const totalLen = Math.max(1, this.activeText.length);
      const globalCharIndex = Math.min(totalLen, chunk.startOffset + Math.max(0, event.charIndex));
      const pct = Math.min(100, Math.max(0, Math.round((globalCharIndex / totalLen) * 100)));

      this.updateProgress({
        charIndex: globalCharIndex,
        charLength: totalLen,
        percentage: pct,
        boundarySupported: true,
        currentSnippet: chunk.text,
        chunkIndex: chunkIdx,
        totalChunks: this.chunks.length,
      });
    };

    utterance.onend = () => {
      if (this.destroyed || sessionId !== this.sessionId) return;
      const nextIdx = chunkIdx + 1;
      if (nextIdx < this.chunks.length) {
        this.speakChunk(nextIdx, sessionId);
      } else {
        this.emit({
          status: 'ended',
          pendingSettingsNote: null,
          progress: {
            ...this.state.progress,
            charIndex: this.activeText.length,
            charLength: this.activeText.length,
            percentage: 100,
            currentSnippet: '',
            chunkIndex: this.chunks.length,
            totalChunks: this.chunks.length,
          },
        });
      }
    };

    utterance.onerror = (event: SpeechSynthesisErrorEventLike) => {
      if (this.destroyed || sessionId !== this.sessionId) return;
      const errCode = (event?.error ?? '').toLowerCase();
      if (errCode === 'canceled' || errCode === 'interrupted') {
        return;
      }
      this.emit({
        status: 'error',
        errorMessage:
          errCode === 'not-allowed'
            ? 'Speech playback was blocked by the browser. Click Play again to start audio.'
            : 'Browser speech synthesis encountered an audio playback error.',
      });
    };

    try {
      this.synthesis.speak(utterance);
    } catch {
      if (sessionId !== this.sessionId) return;
      this.emit({
        status: 'error',
        errorMessage: 'Unable to start browser speech synthesis.',
      });
    }
  }

  pause(): void {
    if (!this.synthesis || this.state.status !== 'speaking') return;
    try {
      this.synthesis.pause();
      this.emit({ status: 'paused' });
    } catch {
      this.emit({
        status: 'error',
        errorMessage: 'Unable to pause speech playback in this browser.',
      });
    }
  }

  resume(): void {
    if (!this.synthesis || this.state.status !== 'paused') return;
    try {
      this.synthesis.resume();
      this.emit({ status: 'speaking', errorMessage: null });
    } catch {
      this.emit({
        status: 'error',
        errorMessage: 'Unable to resume speech playback in this browser.',
      });
    }
  }

  stop(): void {
    this.sessionId += 1;
    this.chunks = [];
    this.activeText = '';

    if (this.synthesis) {
      try {
        this.synthesis.cancel();
      } catch {
        // Ignore cancel errors
      }
    }

    if (!this.state.supported) return;

    this.emit({
      status: 'idle',
      errorMessage: null,
      pendingSettingsNote: null,
      progress: {
        charIndex: 0,
        charLength: 0,
        percentage: null,
        boundarySupported: this.state.progress.boundarySupported,
        currentSnippet: '',
        chunkIndex: 0,
        totalChunks: 0,
      },
    });
  }

  setRate(rate: TtsRate): void {
    if (!TTS_RATES.includes(rate)) return;
    const isActive = this.state.status === 'speaking' || this.state.status === 'paused';
    this.emit({
      rate,
      pendingSettingsNote: isActive
        ? `Speed set to ${rate}x — applies to the next sentence or playback.`
        : null,
    });
  }

  setVoiceURI(voiceURI: string | null): void {
    const clean = voiceURI && voiceURI.trim() ? voiceURI.trim() : null;
    const isActive = this.state.status === 'speaking' || this.state.status === 'paused';
    this.emit({
      selectedVoiceURI: clean,
      pendingSettingsNote: isActive
        ? 'Voice changed — applies to the next sentence or playback.'
        : null,
    });
  }

  setLanguage(lang: string): void {
    const cleanLang = lang.trim() || 'all';
    const isActive = this.state.status === 'speaking' || this.state.status === 'paused';
    let nextVoiceURI = this.state.selectedVoiceURI;

    if (cleanLang !== 'all') {
      const cleanLower = cleanLang.toLowerCase();
      const baseLang = cleanLower.split(/[-_]/)[0];
      const exactVoices = this.rawVoices.filter(
        (v) => v.lang.toLowerCase() === cleanLower
      );
      const matchingVoices =
        exactVoices.length > 0
          ? exactVoices
          : this.rawVoices.filter(
              (v) => v.lang.toLowerCase().split(/[-_]/)[0] === baseLang
            );

      if (matchingVoices.length === 0) {
        nextVoiceURI = null;
      } else if (
        !nextVoiceURI ||
        !matchingVoices.some((v) => v.voiceURI === nextVoiceURI)
      ) {
        nextVoiceURI =
          matchingVoices.find((v) => v.default)?.voiceURI ?? matchingVoices[0].voiceURI;
      }
    }

    this.emit({
      selectedLang: cleanLang,
      selectedVoiceURI: nextVoiceURI,
      pendingSettingsNote: isActive
        ? 'Language updated — applies to the next sentence or playback.'
        : null,
    });
  }

  destroy(): void {
    this.stop();
    this.destroyed = true;
    if (this.synthesis) {
      if (this.synthesis.removeEventListener) {
        this.synthesis.removeEventListener('voiceschanged', this.handleVoicesChanged);
      } else if (this.synthesis.onvoiceschanged === this.handleVoicesChanged) {
        this.synthesis.onvoiceschanged = null;
      }
    }
    this.listeners.clear();
  }
}
