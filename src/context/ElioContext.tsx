import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  DEMO_AUDIO_BRIEFINGS,
  DEMO_NEWS,
  DEMO_RESOURCES,
  INITIAL_COLLECTIONS,
  INITIAL_SAVED_IDS,
} from '../data/demoData.ts';
import {
  TtsService,
  type TtsRate,
  type TtsState,
} from '../services/audio/ttsService.ts';
import type { VoiceConversationStatus } from '../services/voice/voiceController.ts';
import type {
  AiAssistantAction,
  AiLanguage,
  AiLearningLevel,
  AiResourceContext,
  AudioBriefing,
  HealthResponse,
  LearningResource,
  LibraryCollection,
  ListeningHistoryEntry,
  NewsStory,
  RecentViewEntry,
  VoiceSearchContext,
  VoiceSearchItem,
} from '../types/elio.ts';
import { bookToLearningResource } from '../utils/bookAdapter.ts';
import { videoToLearningResource } from '../utils/videoAdapter.ts';

export interface ToastMessage {
  id: string;
  message: string;
  tone: 'info' | 'success' | 'error';
}

export type ActiveReaderItem =
  | { kind: 'resource'; item: LearningResource }
  | { kind: 'news'; item: NewsStory };

export interface AiAssistantTarget {
  topic: string;
  action?: AiAssistantAction;
  level?: AiLearningLevel;
  language?: AiLanguage;
  question?: string;
  resource?: AiResourceContext;
}

interface ElioContextValue {
  savedIds: string[];
  savedItemsMeta: Record<string, ActiveReaderItem>;
  collections: LibraryCollection[];
  recentViews: RecentViewEntry[];
  listeningHistory: ListeningHistoryEntry[];
  health: HealthResponse | null;
  isLoadingLibrary: boolean;
  toasts: ToastMessage[];
  activeReader: ActiveReaderItem | null;
  activeAiTarget: AiAssistantTarget | null;
  activeAudio: AudioBriefing;
  audioQueue: AudioBriefing[];
  ttsState: TtsState;
  isPlayingAudio: boolean;
  isPausedAudio: boolean;
  playbackRate: TtsRate;
  voiceStatus: VoiceConversationStatus;
  lastVoiceSearch: VoiceSearchContext | null;
  selectedVoiceResult: VoiceSearchItem | null;
  setVoiceStatus: (status: VoiceConversationStatus) => void;
  setLastVoiceSearch: (ctx: VoiceSearchContext | null) => void;
  selectVoiceResult: (item: VoiceSearchItem | null) => void;
  clearVoiceSearch: () => void;
  openVoiceItem: (item: VoiceSearchItem) => void;
  speakVoiceItem: (item: VoiceSearchItem, langCode?: string) => string;
  showToast: (message: string, tone?: ToastMessage['tone']) => void;
  dismissToast: (id: string) => void;
  toggleSave: (resourceId: string, snapshot?: ActiveReaderItem) => Promise<void>;
  isSaved: (resourceId: string) => boolean;
  resolveItemById: (id: string) => ActiveReaderItem | null;
  createCollection: (name: string, description: string) => Promise<LibraryCollection | null>;
  addToCollection: (collectionId: string, resourceId: string) => Promise<void>;
  openReader: (target: ActiveReaderItem) => void;
  closeReader: () => void;
  openAiAssistant: (target: AiAssistantTarget) => void;
  closeAiAssistant: () => void;
  selectAudio: (track: AudioBriefing, autoPlay?: boolean) => void;
  enqueueAudio: (track: AudioBriefing) => void;
  removeFromQueue: (audioId: string) => void;
  clearAudioQueue: () => void;
  playNextInQueue: () => void;
  playAudio: () => void;
  pauseAudio: () => void;
  resumeAudio: () => void;
  toggleAudioPlay: () => void;
  stopAudio: () => void;
  speakText: (text: string, langCode?: string) => void;
  setTtsRate: (rate: TtsRate) => void;
  setTtsVoice: (voiceURI: string | null) => void;
  setTtsLanguage: (lang: string) => void;
}

const ElioContext = createContext<ElioContextValue | undefined>(undefined);

export function ElioProvider({ children }: { children: React.ReactNode }) {
  const [savedIds, setSavedIds] = useState<string[]>(INITIAL_SAVED_IDS);
  const [savedItemsMeta, setSavedItemsMeta] = useState<Record<string, ActiveReaderItem>>({});
  const [collections, setCollections] = useState<LibraryCollection[]>(INITIAL_COLLECTIONS);
  const [recentViews, setRecentViews] = useState<RecentViewEntry[]>([
    {
      itemId: DEMO_RESOURCES[0].id,
      itemType: 'resource',
      title: DEMO_RESOURCES[0].title,
      source: DEMO_RESOURCES[0].source,
      viewedAt: new Date().toISOString(),
    },
  ]);
  const [listeningHistory, setListeningHistory] = useState<ListeningHistoryEntry[]>([
    {
      audioId: DEMO_AUDIO_BRIEFINGS[0].id,
      title: DEMO_AUDIO_BRIEFINGS[0].title,
      kind: DEMO_AUDIO_BRIEFINGS[0].kind,
      playedSeconds: 0,
      playedAt: new Date().toISOString(),
    },
  ]);
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [isLoadingLibrary, setIsLoadingLibrary] = useState(true);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [activeReader, setActiveReader] = useState<ActiveReaderItem | null>(null);
  const [activeAiTarget, setActiveAiTarget] = useState<AiAssistantTarget | null>(null);

  const [activeAudio, setActiveAudio] = useState<AudioBriefing>(DEMO_AUDIO_BRIEFINGS[0]);
  const [audioQueue, setAudioQueue] = useState<AudioBriefing[]>([]);
  const [voiceStatus, setVoiceStatus] = useState<VoiceConversationStatus>('idle');
  const [lastVoiceSearch, setLastVoiceSearchState] = useState<VoiceSearchContext | null>(null);
  const [selectedVoiceResult, setSelectedVoiceResult] = useState<VoiceSearchItem | null>(null);

  const ttsRef = useRef<TtsService | null>(null);
  if (!ttsRef.current) {
    ttsRef.current = new TtsService();
  }
  const [ttsState, setTtsState] = useState<TtsState>(() => ttsRef.current!.getState());
  const prevTtsStatusRef = useRef<TtsState['status']>(ttsState.status);

  useEffect(() => {
    const service = ttsRef.current;
    if (!service) return;
    const unsubscribe = service.subscribe((next) => {
      setTtsState(next);
    });
    return () => {
      unsubscribe();
      service.destroy();
    };
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (message: string, tone: ToastMessage['tone'] = 'info') => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-2), { id, message, tone }]);
      window.setTimeout(() => {
        dismissToast(id);
      }, 3600);
    },
    [dismissToast]
  );

  useEffect(() => {
    let cancelled = false;

    async function loadInitialState() {
      try {
        const [healthRes, libRes, listenRes] = await Promise.all([
          fetch('/api/health'),
          fetch('/api/library'),
          fetch('/api/listen'),
        ]);

        if (!cancelled && healthRes.ok) {
          const healthData = (await healthRes.json()) as HealthResponse;
          setHealth(healthData);
        }

        if (!cancelled && libRes.ok) {
          const libData = (await libRes.json()) as {
            savedIds: string[];
            savedItemsMeta?: Record<string, ActiveReaderItem>;
            collections: LibraryCollection[];
            recentViews: RecentViewEntry[];
          };
          setSavedIds(libData.savedIds);
          if (libData.savedItemsMeta) {
            setSavedItemsMeta(libData.savedItemsMeta);
          }
          setCollections(libData.collections);
          setRecentViews(libData.recentViews);
        }

        if (!cancelled && listenRes.ok) {
          const listenData = (await listenRes.json()) as {
            history: ListeningHistoryEntry[];
          };
          if (listenData.history.length > 0) {
            setListeningHistory(listenData.history);
          }
        }
      } catch {
        // Fallback to local demo seed state seamlessly if backend is starting up
      } finally {
        if (!cancelled) {
          setIsLoadingLibrary(false);
        }
      }
    }

    void loadInitialState();
    return () => {
      cancelled = true;
    };
  }, []);

  const isSaved = useCallback(
    (resourceId: string) => savedIds.includes(resourceId),
    [savedIds]
  );

  const resolveItemById = useCallback(
    (id: string): ActiveReaderItem | null => {
      if (savedItemsMeta[id]) {
        return savedItemsMeta[id];
      }
      return findDemoItemById(id);
    },
    [savedItemsMeta]
  );

  const toggleSave = useCallback(
    async (resourceId: string, snapshot?: ActiveReaderItem) => {
      const currentlySaved = savedIds.includes(resourceId);
      const nextAction = currentlySaved ? 'unsave' : 'save';

      setSavedIds((prev) =>
        currentlySaved ? prev.filter((id) => id !== resourceId) : [resourceId, ...prev]
      );
      if (!currentlySaved && snapshot) {
        setSavedItemsMeta((prev) => ({ ...prev, [resourceId]: snapshot }));
      } else if (currentlySaved) {
        setSavedItemsMeta((prev) => {
          const copy = { ...prev };
          delete copy[resourceId];
          return copy;
        });
      }

      try {
        const res = await fetch('/api/library/save', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            resourceId,
            action: nextAction,
            ...(snapshot ? { itemSnapshot: snapshot } : {}),
          }),
        });
        if (res.ok) {
          const data = (await res.json()) as {
            saved: boolean;
            savedIds: string[];
            savedItemsMeta?: Record<string, ActiveReaderItem>;
          };
          setSavedIds(data.savedIds);
          if (data.savedItemsMeta) {
            setSavedItemsMeta(data.savedItemsMeta);
          }
          showToast(
            data.saved ? 'Saved to My Library' : 'Removed from My Library',
            'success'
          );
          return;
        }
      } catch {
        // Optimistic update remains usable
      }

      showToast(
        currentlySaved ? 'Removed from My Library' : 'Saved to My Library',
        'success'
      );
    },
    [savedIds, showToast]
  );

  const createCollection = useCallback(
    async (name: string, description: string): Promise<LibraryCollection | null> => {
      const trimmedName = name.trim();
      if (trimmedName.length < 2) {
        showToast('Please enter a collection name (at least 2 characters).', 'error');
        return null;
      }

      try {
        const res = await fetch('/api/library/collections', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: trimmedName, description: description.trim() }),
        });
        if (res.ok) {
          const created = (await res.json()) as LibraryCollection;
          setCollections((prev) => [created, ...prev]);
          showToast(`Created collection "${created.name}"`, 'success');
          return created;
        }
      } catch {
        // Local fallback below
      }

      const fallback: LibraryCollection = {
        id: `col-${Date.now().toString(36)}`,
        name: trimmedName,
        description: description.trim() || 'Personal curiosity collection',
        itemIds: [],
        createdAt: new Date().toISOString(),
      };
      setCollections((prev) => [fallback, ...prev]);
      showToast(`Created collection "${fallback.name}"`, 'success');
      return fallback;
    },
    [showToast]
  );

  const addToCollection = useCallback(
    async (collectionId: string, resourceId: string) => {
      setCollections((prev) =>
        prev.map((col) =>
          col.id === collectionId && !col.itemIds.includes(resourceId)
            ? { ...col, itemIds: [resourceId, ...col.itemIds] }
            : col
        )
      );

      try {
        const res = await fetch(`/api/library/collections/${collectionId}/items`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ resourceId }),
        });
        if (res.ok) {
          const updated = (await res.json()) as LibraryCollection;
          setCollections((prev) =>
            prev.map((col) => (col.id === updated.id ? updated : col))
          );
        }
      } catch {
        // Optimistic update preserved
      }

      showToast('Added to collection', 'success');
    },
    [showToast]
  );

  const openReader = useCallback((target: ActiveReaderItem) => {
    setActiveReader(target);

    const itemId = target.item.id;
    const itemType = target.kind;
    const title = target.kind === 'resource' ? target.item.title : target.item.headline;
    const source = target.item.source;

    setRecentViews((prev) => {
      const next: RecentViewEntry = {
        itemId,
        itemType,
        title,
        source,
        viewedAt: new Date().toISOString(),
      };
      return [next, ...prev.filter((r) => r.itemId !== itemId)].slice(0, 12);
    });

    void fetch('/api/library/recent', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ itemId, itemType, title, source }),
    }).catch(() => undefined);
  }, []);

  const closeReader = useCallback(() => {
    setActiveReader(null);
  }, []);

  const openAiAssistant = useCallback((target: AiAssistantTarget) => {
    setActiveAiTarget(target);
  }, []);

  const closeAiAssistant = useCallback(() => {
    setActiveAiTarget(null);
  }, []);

  const persistAudioHistory = useCallback((track: AudioBriefing, seconds: number) => {
    setListeningHistory((prev) => {
      const next: ListeningHistoryEntry = {
        audioId: track.id,
        title: track.title,
        kind: track.kind,
        playedSeconds: Math.floor(seconds),
        playedAt: new Date().toISOString(),
      };
      return [next, ...prev.filter((h) => h.audioId !== track.id)].slice(0, 10);
    });

    void fetch('/api/listen/history', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        audioId: track.id,
        title: track.title,
        kind: track.kind,
        playedSeconds: Math.floor(seconds),
      }),
    }).catch(() => undefined);
  }, []);

  const selectAudio = useCallback(
    (track: AudioBriefing, autoPlay = false) => {
      const service = ttsRef.current;
      // Always cancel any prior speech when switching tracks
      service?.stop();
      setActiveAudio(track);
      persistAudioHistory(track, 0);

      if (autoPlay && service) {
        service.play(track.transcriptPreview);
      }
    },
    [persistAudioHistory]
  );

  const enqueueAudio = useCallback(
    (track: AudioBriefing) => {
      setAudioQueue((prev) => {
        if (prev.some((entry) => entry.id === track.id)) {
          return prev;
        }
        return [...prev, track];
      });
      showToast(`Added "${track.title}" to Listen queue`, 'success');
    },
    [showToast]
  );

  const removeFromQueue = useCallback((audioId: string) => {
    setAudioQueue((prev) => prev.filter((item) => item.id !== audioId));
  }, []);

  const clearAudioQueue = useCallback(() => {
    setAudioQueue([]);
  }, []);

  const playNextInQueue = useCallback(() => {
    setAudioQueue((prev) => {
      if (prev.length === 0) return prev;
      const [nextTrack, ...rest] = prev;
      selectAudio(nextTrack, true);
      return rest;
    });
  }, [selectAudio]);

  useEffect(() => {
    const prevStatus = prevTtsStatusRef.current;
    prevTtsStatusRef.current = ttsState.status;
    if (prevStatus !== 'ended' && ttsState.status === 'ended' && audioQueue.length > 0) {
      playNextInQueue();
    }
  }, [ttsState.status, audioQueue.length, playNextInQueue]);

  const playAudio = useCallback(() => {
    const service = ttsRef.current;
    if (!service) return;
    service.play(activeAudio.transcriptPreview);
    persistAudioHistory(activeAudio, 0);
  }, [activeAudio, persistAudioHistory]);

  const pauseAudio = useCallback(() => {
    ttsRef.current?.pause();
  }, []);

  const resumeAudio = useCallback(() => {
    ttsRef.current?.resume();
  }, []);

  const toggleAudioPlay = useCallback(() => {
    const service = ttsRef.current;
    if (!service) return;
    const status = service.getState().status;
    if (status === 'speaking') {
      service.pause();
    } else if (status === 'paused') {
      service.resume();
    } else {
      service.play(activeAudio.transcriptPreview);
      persistAudioHistory(activeAudio, 0);
    }
  }, [activeAudio, persistAudioHistory]);

  const stopAudio = useCallback(() => {
    ttsRef.current?.stop();
  }, []);

  const speakText = useCallback((text: string, langCode?: string) => {
    const service = ttsRef.current;
    if (!service) return;
    if (langCode) {
      service.setLanguage(langCode);
    }
    service.play(text);
  }, []);

  const setTtsRate = useCallback((rate: TtsRate) => {
    ttsRef.current?.setRate(rate);
  }, []);

  const setTtsVoice = useCallback((voiceURI: string | null) => {
    ttsRef.current?.setVoiceURI(voiceURI);
  }, []);

  const setTtsLanguage = useCallback((lang: string) => {
    ttsRef.current?.setLanguage(lang);
  }, []);

  const setLastVoiceSearch = useCallback((ctx: VoiceSearchContext | null) => {
    setLastVoiceSearchState(ctx);
    if (ctx && ctx.items.length > 0) {
      setSelectedVoiceResult(ctx.items[0]);
    } else if (!ctx) {
      setSelectedVoiceResult(null);
    }
  }, []);

  const clearVoiceSearch = useCallback(() => {
    setLastVoiceSearchState(null);
    setSelectedVoiceResult(null);
  }, []);

  const openVoiceItem = useCallback(
    (item: VoiceSearchItem) => {
      setSelectedVoiceResult(item);
      if (item.newsItem) {
        openReader({ kind: 'news', item: item.newsItem });
        return;
      }
      if (item.learningResource) {
        openReader({ kind: 'resource', item: item.learningResource });
        return;
      }
      if (item.videoItem) {
        openReader({ kind: 'resource', item: videoToLearningResource(item.videoItem) });
        return;
      }
      if (item.bookItem) {
        openReader({ kind: 'resource', item: bookToLearningResource(item.bookItem) });
        return;
      }
      if (item.researchPaper) {
        const paper = item.researchPaper;
        openReader({
          kind: 'resource',
          item: {
            id: paper.id,
            title: paper.title,
            description: paper.abstract || `${paper.journal ?? paper.providerLabel} scholarly paper`,
            summary:
              paper.abstract ||
              `Bibliographic metadata from ${paper.providerLabel}. No abstract provided.`,
            keyTakeaways: paper.topics.slice(0, 4),
            source: paper.journal || paper.providerLabel,
            author: paper.authors.join(', ') || paper.providerLabel,
            type: 'Research',
            topic: paper.topics[0] || 'Research',
            publishedLabel: paper.publishedDate || (paper.publicationYear ? String(paper.publicationYear) : 'Scholarly'),
            url: paper.openAccessUrl || paper.url,
            isDemo: false,
            isLive: true,
            visualMotif: 'orbit',
            researchMeta: paper,
          },
        });
        return;
      }
      openReader({
        kind: 'resource',
        item: {
          id: item.id,
          title: item.title,
          description: item.subtitle || item.summary || `Knowledge entry from ${item.source}`,
          summary: item.summary || item.subtitle || `Metadata entry from ${item.source}.`,
          keyTakeaways: [],
          source: item.source,
          author: item.authors?.join(', ') || item.source,
          type: 'Article',
          topic: item.subtitle || item.title,
          publishedLabel: item.publishedLabel || 'Live source',
          url: item.url,
          isDemo: false,
          isLive: true,
          visualMotif: 'botanical',
        },
      });
    },
    [openReader]
  );

  const speakVoiceItem = useCallback(
    (item: VoiceSearchItem, langCode?: string): string => {
      setSelectedVoiceResult(item);
      const excerpt = item.summary?.trim()
        ? item.summary.trim()
        : `Only title and source metadata are available for ${item.title} from ${item.source}.`;
      const spoken = `${item.title}, from ${item.source}${item.publishedLabel ? `, ${item.publishedLabel}` : ''}. ${excerpt}`;
      speakText(spoken, langCode);
      return spoken;
    },
    [speakText]
  );

  return (
    <ElioContext.Provider
      value={{
        savedIds,
        savedItemsMeta,
        collections,
        recentViews,
        listeningHistory,
        health,
        isLoadingLibrary,
        toasts,
        activeReader,
        activeAiTarget,
        activeAudio,
        audioQueue,
        ttsState,
        isPlayingAudio: ttsState.status === 'speaking',
        isPausedAudio: ttsState.status === 'paused',
        playbackRate: ttsState.rate,
        voiceStatus,
        lastVoiceSearch,
        selectedVoiceResult,
        setVoiceStatus,
        setLastVoiceSearch,
        selectVoiceResult: setSelectedVoiceResult,
        clearVoiceSearch,
        openVoiceItem,
        speakVoiceItem,
        showToast,
        dismissToast,
        toggleSave,
        isSaved,
        resolveItemById,
        createCollection,
        addToCollection,
        openReader,
        closeReader,
        openAiAssistant,
        closeAiAssistant,
        selectAudio,
        enqueueAudio,
        removeFromQueue,
        clearAudioQueue,
        playNextInQueue,
        playAudio,
        pauseAudio,
        resumeAudio,
        toggleAudioPlay,
        stopAudio,
        speakText,
        setTtsRate,
        setTtsVoice,
        setTtsLanguage,
      }}
    >
      {children}
    </ElioContext.Provider>
  );
}

export function useElio(): ElioContextValue {
  const ctx = useContext(ElioContext);
  if (!ctx) {
    throw new Error('useElio must be used inside ElioProvider');
  }
  return ctx;
}

export function findDemoItemById(id: string): ActiveReaderItem | null {
  const res = DEMO_RESOURCES.find((r) => r.id === id);
  if (res) return { kind: 'resource', item: res };
  const news = DEMO_NEWS.find((n) => n.id === id);
  if (news) return { kind: 'news', item: news };
  return null;
}
