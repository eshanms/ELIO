import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useElio } from '../context/ElioContext.tsx';
import type { TtsRate } from '../services/audio/ttsService.ts';
import { classifyVoiceIntent } from '../services/voice/intentRouter.ts';
import type {
  AcademicResearchPaper,
  AiLanguage,
  AiVoiceResponse,
  BookResource,
  EducationalVideo,
  KnowledgeSearchItem,
  LearningResource,
  NewsStory,
  VoiceAudioBookmark,
  VoiceExplanationStyle,
  VoiceModeIntent,
  VoiceResourceRecommendation,
  VoiceSearchContext,
  VoiceSearchItem,
  VoiceSessionSnapshot,
  VoiceTurn,
} from '../types/elio.ts';
import {
  buildContinuePromptFromSession,
  formatSpeechRecognitionError,
  getEffectiveBcp47,
  getSpeechRecognitionCtor,
  isMicrophoneErrorDenied,
  makeBookmarkFromTurn,
  resolveSelectionFromAiLanguage,
  resolveVoiceLanguageChoice,
  type SpeechRecognitionLike,
  type VoiceConversationStatus,
  type VoiceLanguageSelectionId,
} from '../services/voice/voiceController.ts';

export interface DiscoveredVoiceResources {
  query: string;
  videos: EducationalVideo[];
  books: BookResource[];
}

function newsToVoiceItem(story: NewsStory): VoiceSearchItem {
  return {
    id: story.id,
    kind: 'news',
    title: story.headline,
    source: story.source,
    subtitle: story.category,
    summary: story.briefingText || story.description,
    publishedLabel: story.publishedDate,
    ...(story.author ? { authors: [story.author] } : {}),
    url: story.url,
    newsItem: story,
  };
}

function paperToVoiceItem(paper: AcademicResearchPaper): VoiceSearchItem {
  return {
    id: paper.id,
    kind: 'research',
    title: paper.title,
    source: paper.journal || paper.providerLabel,
    subtitle: paper.providerLabel,
    summary:
      paper.abstract ||
      `${paper.workType || 'Scholarly work'} published via ${paper.providerLabel}.`,
    publishedLabel:
      paper.publishedDate || (paper.publicationYear ? String(paper.publicationYear) : undefined),
    authors: paper.authors,
    url: paper.openAccessUrl || paper.url,
    doi: paper.doi,
    researchPaper: paper,
  };
}

function videoToVoiceItem(video: EducationalVideo): VoiceSearchItem {
  return {
    id: video.id,
    kind: 'video',
    title: video.title,
    source: video.channelTitle || video.sourceLabel,
    subtitle: video.duration ? `${video.resourceType} · ${video.duration}` : video.resourceType,
    summary: video.description,
    publishedLabel: video.publishedAt ? video.publishedAt.slice(0, 10) : undefined,
    url: video.videoUrl,
    videoItem: video,
  };
}

function bookToVoiceItem(book: BookResource): VoiceSearchItem {
  return {
    id: book.id,
    kind: 'book',
    title: book.title,
    source: book.authors[0] ? `${book.authors[0]} · Google Books` : 'Google Books',
    subtitle: book.availabilityLabel,
    summary: book.description,
    publishedLabel: book.publishedDate,
    authors: book.authors,
    url: book.previewLink || book.infoLink,
    bookItem: book,
  };
}

function wikiToVoiceItem(topic: KnowledgeSearchItem): VoiceSearchItem {
  return {
    id: topic.id,
    kind: 'topic',
    title: topic.title,
    source: 'Wikipedia',
    subtitle: topic.description,
    summary: topic.summary || topic.description,
    url: topic.url,
    knowledgeItem: topic,
  };
}

function learningResourceToVoiceItem(res: LearningResource): VoiceSearchItem {
  return {
    id: res.id,
    kind: res.type === 'News' ? 'news' : res.type === 'Research' ? 'research' : 'article',
    title: res.title,
    source: res.source,
    subtitle: res.topic,
    summary: res.summary || res.description,
    publishedLabel: res.publishedLabel,
    ...(res.author ? { authors: [res.author] } : {}),
    url: res.url,
    learningResource: res,
  };
}

export function useVoiceConversation(initialTopic?: string, onExit?: () => void) {
  const navigate = useNavigate();
  const {
    speakText,
    stopAudio,
    pauseAudio,
    resumeAudio,
    ttsState,
    playbackRate,
    setTtsRate,
    setTtsLanguage,
    setVoiceStatus,
    lastVoiceSearch,
    selectedVoiceResult,
    setLastVoiceSearch,
    selectVoiceResult,
    clearVoiceSearch,
    openVoiceItem,
    speakVoiceItem,
    showToast,
  } = useElio();

  const [status, setStatus] = useState<VoiceConversationStatus>('idle');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [liveTranscript, setLiveTranscript] = useState('');
  const [topic, setTopic] = useState(
    initialTopic?.trim() || lastVoiceSearch?.query || 'Curiosity Explorer'
  );
  const [languageChoice, setLanguageChoice] = useState<VoiceLanguageSelectionId>('English');
  const [style, setStyle] = useState<VoiceExplanationStyle>('beginner');
  const [mode, setMode] = useState<VoiceModeIntent>('conversation');
  const [lessonStep, setLessonStep] = useState(0);
  const [lessonTotalSteps, setLessonTotalSteps] = useState(4);
  const [quizQuestion, setQuizQuestion] = useState<string | undefined>(undefined);
  const [turns, setTurns] = useState<VoiceTurn[]>([]);
  const [suggestedFollowUps, setSuggestedFollowUps] = useState<string[]>([
    'Latest news on AI',
    'Research on climate change',
    'Explain quantum entanglement simply',
    'Find videos on neural networks',
  ]);
  const [isMuted, setIsMuted] = useState(false);
  const [handsFree, setHandsFree] = useState(true);
  const [micPermissionDenied, setMicPermissionDenied] = useState(false);
  const [sttSupported] = useState(() => Boolean(getSpeechRecognitionCtor()));
  const [previousSession, setPreviousSession] = useState<VoiceSessionSnapshot | null>(null);
  const [bookmarks, setBookmarks] = useState<VoiceAudioBookmark[]>([]);
  const [discoveredResources, setDiscoveredResources] = useState<DiscoveredVoiceResources | null>(
    null
  );

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const requestGenRef = useRef(0);
  const statusRef = useRef<VoiceConversationStatus>('idle');
  const handsFreeRef = useRef(true);
  const mutedRef = useRef(false);
  const autoListenTimerRef = useRef<number | null>(null);
  const mountedRef = useRef(true);
  const turnsRef = useRef<VoiceTurn[]>([]);
  const prevTtsStatusRef = useRef(ttsState.status);
  const activeLanguageChoiceRef = useRef<VoiceLanguageSelectionId>('English');
  const lastSearchRef = useRef<VoiceSearchContext | null>(lastVoiceSearch);
  const selectedItemRef = useRef<VoiceSearchItem | null>(selectedVoiceResult);

  useEffect(() => {
    statusRef.current = status;
    setVoiceStatus(status);
  }, [setVoiceStatus, status]);

  useEffect(() => {
    handsFreeRef.current = handsFree;
  }, [handsFree]);

  useEffect(() => {
    mutedRef.current = isMuted;
  }, [isMuted]);

  useEffect(() => {
    turnsRef.current = turns;
  }, [turns]);

  useEffect(() => {
    activeLanguageChoiceRef.current = languageChoice;
  }, [languageChoice]);

  useEffect(() => {
    lastSearchRef.current = lastVoiceSearch;
  }, [lastVoiceSearch]);

  useEffect(() => {
    selectedItemRef.current = selectedVoiceResult;
  }, [selectedVoiceResult]);

  const clearTimersAndRecognition = useCallback(() => {
    if (autoListenTimerRef.current !== null && typeof window !== 'undefined') {
      window.clearTimeout(autoListenTimerRef.current);
      autoListenTimerRef.current = null;
    }
    if (recognitionRef.current) {
      try {
        recognitionRef.current.onresult = null;
        recognitionRef.current.onerror = null;
        recognitionRef.current.onend = null;
        recognitionRef.current.stop();
      } catch {
        // Ignore recognition cleanup errors
      }
      recognitionRef.current = null;
    }
  }, []);

  // Load persisted session + bookmarks on mount
  useEffect(() => {
    mountedRef.current = true;
    const controller = new AbortController();

    fetch('/api/voice/session', { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          data: {
            session?: VoiceSessionSnapshot | null;
            bookmarks?: VoiceAudioBookmark[];
          } | null
        ) => {
          if (!mountedRef.current || !data) return;
          if (data.session) {
            setPreviousSession(data.session);
          }
          if (Array.isArray(data.bookmarks)) {
            setBookmarks(data.bookmarks);
          }
        }
      )
      .catch(() => undefined);

    return () => {
      mountedRef.current = false;
      controller.abort();
      abortControllerRef.current?.abort();
      clearTimersAndRecognition();
      stopAudio();
      setVoiceStatus('idle');
    };
  }, [clearTimersAndRecognition, setVoiceStatus, stopAudio]);

  const persistSessionSnapshot = useCallback(
    (snapshot: {
      topic: string;
      language: AiLanguage;
      style: VoiceExplanationStyle;
      mode: VoiceModeIntent;
      lessonStep: number;
      history: VoiceTurn[];
    }) => {
      void fetch('/api/voice/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId: 'voice-main',
          ...snapshot,
        }),
      }).catch(() => undefined);
    },
    []
  );

  const speakResponse = useCallback(
    (text: string, langBcp47: string) => {
      if (mutedRef.current || !ttsState.supported) {
        setStatus('idle');
        return;
      }
      setStatus('speaking');
      speakText(text, langBcp47);
    },
    [speakText, ttsState.supported]
  );

  const executeLiveKnowledgeFetch = useCallback(
    async (
      category:
        | 'news'
        | 'research'
        | 'resource_discovery'
        | 'video_search'
        | 'book_search'
        | 'knowledge',
      query: string,
      signal: AbortSignal
    ): Promise<{
      items: VoiceSearchItem[];
      recommendations: VoiceResourceRecommendation[];
      unavailableReason?: string;
    }> => {
      const cleanQuery = query.trim();
      const items: VoiceSearchItem[] = [];
      const recommendations: VoiceResourceRecommendation[] = [];
      const errors: string[] = [];

      let videos: EducationalVideo[] = [];
      let books: BookResource[] = [];

      if (category === 'news') {
        const params = new URLSearchParams({ limit: '5' });
        if (cleanQuery) params.set('q', cleanQuery);
        try {
          const res = await fetch(`/api/news/live?${params.toString()}`, { signal });
          if (res.ok) {
            const data = (await res.json()) as {
              mode?: string;
              items?: NewsStory[];
            };
            if (data.mode === 'unavailable') {
              errors.push('Live RSS news feeds are currently unavailable.');
            }
            for (const story of (data.items ?? []).slice(0, 5)) {
              items.push(newsToVoiceItem(story));
            }
          } else {
            errors.push(`Live news service returned status ${res.status}.`);
          }
        } catch {
          if (!signal.aborted) errors.push('Could not reach live news feeds.');
        }
      } else if (category === 'research') {
        const requests: Array<Promise<void>> = [];

        if (cleanQuery) {
          requests.push(
            fetch(`/api/research/search?q=${encodeURIComponent(cleanQuery)}&limit=4`, { signal })
              .then(async (r) => {
                if (!r.ok) {
                  errors.push('Scholarly research search is unavailable.');
                  return;
                }
                const data = (await r.json()) as {
                  mode?: string;
                  items?: AcademicResearchPaper[];
                  message?: string;
                };
                if (data.mode === 'unavailable') {
                  errors.push(data.message || 'Academic research providers are unavailable.');
                  return;
                }
                for (const paper of (data.items ?? []).slice(0, 4)) {
                  items.push(paperToVoiceItem(paper));
                }
              })
              .catch(() => {
                if (!signal.aborted) errors.push('Could not reach OpenAlex or Crossref.');
              })
          );

          requests.push(
            fetch(`/api/knowledge/search?q=${encodeURIComponent(cleanQuery)}&limit=2`, { signal })
              .then(async (r) => {
                if (!r.ok) return;
                const data = (await r.json()) as { items?: KnowledgeSearchItem[] };
                for (const wiki of (data.items ?? []).slice(0, 1)) {
                  items.push(wikiToVoiceItem(wiki));
                }
              })
              .catch(() => undefined)
          );

          requests.push(
            fetch(`/api/news/live?q=${encodeURIComponent(cleanQuery)}&limit=2`, { signal })
              .then(async (r) => {
                if (!r.ok) return;
                const data = (await r.json()) as { items?: NewsStory[] };
                for (const story of (data.items ?? []).slice(0, 2)) {
                  items.push(newsToVoiceItem(story));
                }
              })
              .catch(() => undefined)
          );
        }

        await Promise.all(requests);
      } else if (category === 'video_search') {
        try {
          const url = cleanQuery
            ? `/api/videos/search?q=${encodeURIComponent(cleanQuery)}&limit=4`
            : '/api/videos/featured?limit=4';
          const res = await fetch(url, { signal });
          if (res.ok) {
            const data = (await res.json()) as {
              mode?: string;
              items?: EducationalVideo[];
              message?: string;
            };
            if (data.mode === 'unavailable') {
              errors.push(data.message || 'Video search is currently unavailable.');
            }
            videos = (data.items ?? []).slice(0, 4);
            for (const v of videos) {
              items.push(videoToVoiceItem(v));
              recommendations.push({
                id: v.id,
                title: v.title,
                kind: 'video',
                source: v.channelTitle || v.sourceLabel,
                url: v.videoUrl,
                description: v.description,
              });
            }
          } else {
            errors.push('Educational video search returned an error.');
          }
        } catch {
          if (!signal.aborted) errors.push('Could not reach educational video search.');
        }
      } else if (category === 'book_search') {
        if (cleanQuery) {
          try {
            const res = await fetch(
              `/api/books/search?q=${encodeURIComponent(cleanQuery)}&limit=4`,
              { signal }
            );
            if (res.ok) {
              const data = (await res.json()) as {
                mode?: string;
                items?: BookResource[];
                message?: string;
              };
              if (data.mode === 'unavailable') {
                errors.push(data.message || 'Google Books is currently unavailable.');
              }
              books = (data.items ?? []).slice(0, 4);
              for (const b of books) {
                items.push(bookToVoiceItem(b));
                recommendations.push({
                  id: b.id,
                  title: b.title,
                  kind: 'book',
                  source: b.authors[0] ? `${b.authors[0]} · Google Books` : 'Google Books',
                  url: b.previewLink || b.infoLink,
                  description: b.description,
                });
              }
            } else {
              errors.push('Google Books returned an error.');
            }
          } catch {
            if (!signal.aborted) errors.push('Could not reach Google Books.');
          }
        }
      } else if (category === 'resource_discovery') {
        const requests: Array<Promise<void>> = [];
        const qPart = cleanQuery ? `q=${encodeURIComponent(cleanQuery)}&` : '';

        requests.push(
          fetch(`/api/discover?${qPart}limit=3`, { signal })
            .then(async (r) => {
              if (!r.ok) return;
              const data = (await r.json()) as { items?: LearningResource[] };
              for (const resItem of (data.items ?? []).slice(0, 3)) {
                items.push(learningResourceToVoiceItem(resItem));
              }
            })
            .catch(() => undefined)
        );

        if (cleanQuery) {
          requests.push(
            fetch(`/api/knowledge/search?q=${encodeURIComponent(cleanQuery)}&limit=2`, { signal })
              .then(async (r) => {
                if (!r.ok) return;
                const data = (await r.json()) as { items?: KnowledgeSearchItem[] };
                for (const wiki of (data.items ?? []).slice(0, 2)) {
                  items.push(wikiToVoiceItem(wiki));
                }
              })
              .catch(() => undefined)
          );

          requests.push(
            fetch(`/api/videos/search?q=${encodeURIComponent(cleanQuery)}&limit=2`, { signal })
              .then(async (r) => {
                if (!r.ok) return;
                const data = (await r.json()) as { items?: EducationalVideo[] };
                videos = (data.items ?? []).slice(0, 2);
                for (const v of videos) {
                  items.push(videoToVoiceItem(v));
                  recommendations.push({
                    id: v.id,
                    title: v.title,
                    kind: 'video',
                    source: v.channelTitle || v.sourceLabel,
                    url: v.videoUrl,
                    description: v.description,
                  });
                }
              })
              .catch(() => undefined)
          );

          requests.push(
            fetch(`/api/books/search?q=${encodeURIComponent(cleanQuery)}&limit=2`, { signal })
              .then(async (r) => {
                if (!r.ok) return;
                const data = (await r.json()) as { items?: BookResource[] };
                books = (data.items ?? []).slice(0, 2);
                for (const b of books) {
                  items.push(bookToVoiceItem(b));
                  recommendations.push({
                    id: b.id,
                    title: b.title,
                    kind: 'book',
                    source: b.authors[0] ? `${b.authors[0]} · Google Books` : 'Google Books',
                    url: b.previewLink || b.infoLink,
                    description: b.description,
                  });
                }
              })
              .catch(() => undefined)
          );
        }

        await Promise.all(requests);
      }

      if (!signal.aborted && (videos.length > 0 || books.length > 0)) {
        setDiscoveredResources({ query: cleanQuery || topic, videos, books });
      }

      return {
        items,
        recommendations,
        unavailableReason: items.length === 0 && errors.length > 0 ? errors[0] : undefined,
      };
    },
    [topic]
  );

  const resolveItemFromIndexOrSelection = useCallback(
    (ordinalIndex?: number): VoiceSearchItem | null => {
      const list = lastSearchRef.current?.items ?? [];
      if (ordinalIndex !== undefined && list.length > 0) {
        if (ordinalIndex === -1) {
          return list[list.length - 1] ?? null;
        }
        return list[ordinalIndex] ?? null;
      }
      return selectedItemRef.current ?? list[0] ?? null;
    },
    []
  );

  const submitUtterance = useCallback(
    async (rawUtterance: string) => {
      const utterance = rawUtterance.trim();
      if (!utterance) return;

      // Cancel any ongoing speech & stale requests (barge-in safety)
      clearTimersAndRecognition();
      stopAudio();
      abortControllerRef.current?.abort();
      requestGenRef.current += 1;
      const generation = requestGenRef.current;

      const controller = new AbortController();
      abortControllerRef.current = controller;

      setLiveTranscript('');
      setStatus('processing');
      setStatusMessage(null);

      const activeLangConfig = resolveVoiceLanguageChoice(activeLanguageChoiceRef.current);
      const effectiveBcp47 = getEffectiveBcp47(activeLangConfig);

      // Handle explicit "continue what I was learning" shortcut cleanly if we have persisted session
      if (
        /\b(continue what i was learning|resume last session|continue yesterday|pick up where i left off)\b/i.test(
          utterance
        ) &&
        previousSession
      ) {
        const welcome = buildContinuePromptFromSession(previousSession);
        const userTurn: VoiceTurn = {
          id: `u-${Date.now()}`,
          role: 'user',
          text: utterance,
          timestamp: new Date().toISOString(),
        };
        const elioTurn: VoiceTurn = {
          id: `e-${Date.now() + 1}`,
          role: 'elio',
          text: welcome,
          language: previousSession.language,
          intent: 'conversation',
          timestamp: new Date().toISOString(),
        };
        setTopic(previousSession.topic);
        const restoredChoice = resolveSelectionFromAiLanguage(previousSession.language);
        setLanguageChoice(restoredChoice);
        setTurns([...previousSession.history.slice(-6), userTurn, elioTurn]);
        speakResponse(welcome, getEffectiveBcp47(resolveVoiceLanguageChoice(restoredChoice)));
        return;
      }

      const routed = classifyVoiceIntent(utterance, {
        currentTopic: topic,
        hasResults: Boolean(lastSearchRef.current?.items.length),
        resultCount: lastSearchRef.current?.items.length ?? 0,
        hasSelectedResult: Boolean(selectedItemRef.current),
        activeMode: mode,
        activeStyle: style,
        hasPendingQuiz: Boolean(quizQuestion),
      });

      const userTurn: VoiceTurn = {
        id: `u-${Date.now()}`,
        role: 'user',
        text: utterance,
        language: routed.requestedLanguage ?? activeLangConfig.aiLanguage,
        timestamp: new Date().toISOString(),
      };
      const nextHistory = [...turnsRef.current, userTurn].slice(-14);
      setTurns(nextHistory);

      // 1. Handle immediate Voice Control Commands
      if (routed.category === 'control' && routed.controlAction) {
        const action = routed.controlAction;
        if (action === 'pause') {
          pauseAudio();
          setStatus('paused');
          return;
        }
        if (action === 'continue') {
          if (ttsState.status === 'paused' && !mutedRef.current) {
            resumeAudio();
            setStatus('speaking');
          } else {
            const lastElio = [...turnsRef.current].reverse().find((t) => t.role === 'elio');
            if (lastElio) {
              speakResponse(lastElio.text, effectiveBcp47);
            } else {
              setStatus('idle');
            }
          }
          return;
        }
        if (action === 'stop') {
          stopAudio();
          setStatus('idle');
          return;
        }
        if (action === 'repeat') {
          const lastElio = [...turnsRef.current].reverse().find((t) => t.role === 'elio');
          if (lastElio) {
            speakResponse(lastElio.text, effectiveBcp47);
          } else {
            setStatus('idle');
          }
          return;
        }
        if (action === 'skip') {
          const items = lastSearchRef.current?.items ?? [];
          if (items.length > 0) {
            const currentIdx = selectedItemRef.current
              ? items.findIndex((it) => it.id === selectedItemRef.current?.id)
              : -1;
            const nextItem = items[(currentIdx + 1) % items.length];
            selectVoiceResult(nextItem);
            const spoken = speakVoiceItem(nextItem, effectiveBcp47);
            const elioTurn: VoiceTurn = {
              id: `e-${Date.now()}`,
              role: 'elio',
              text: spoken,
              language: activeLangConfig.aiLanguage,
              intent: 'control',
              timestamp: new Date().toISOString(),
            };
            setTurns([...nextHistory, elioTurn].slice(-14));
            setStatus(mutedRef.current || !ttsState.supported ? 'idle' : 'speaking');
          } else {
            const msg = 'There are no queued search results to skip to yet.';
            const elioTurn: VoiceTurn = {
              id: `e-${Date.now()}`,
              role: 'elio',
              text: msg,
              intent: 'control',
              timestamp: new Date().toISOString(),
            };
            setTurns([...nextHistory, elioTurn].slice(-14));
            speakResponse(msg, effectiveBcp47);
          }
          return;
        }
        if (action === 'back') {
          stopAudio();
          setStatus('idle');
          if (onExit) {
            onExit();
          } else {
            navigate(-1);
          }
          return;
        }
        if (action === 'new_topic') {
          clearVoiceSearch();
          setDiscoveredResources(null);
          setTopic('Curiosity Explorer');
          setLessonStep(0);
          setQuizQuestion(undefined);
          setMode('conversation');
          const msg =
            'Starting a fresh topic. What would you like to explore, learn, or search next?';
          const elioTurn: VoiceTurn = {
            id: `e-${Date.now()}`,
            role: 'elio',
            text: msg,
            language: activeLangConfig.aiLanguage,
            intent: 'control',
            timestamp: new Date().toISOString(),
          };
          setTurns([elioTurn]);
          speakResponse(msg, effectiveBcp47);
          return;
        }
      }

      // 2. Handle Voice Navigation Commands ("Open News", "Go to my library", "Take me to Explore")
      if (routed.category === 'navigation' && routed.navigationTarget) {
        let destination: string = routed.navigationTarget;
        const activeCtx = lastSearchRef.current;
        if (activeCtx?.query) {
          if (destination === '/news') {
            destination = `/news?q=${encodeURIComponent(activeCtx.query)}`;
          } else if (destination === '/explore') {
            const focus =
              activeCtx.category === 'research'
                ? '&focus=research'
                : activeCtx.category === 'video_search'
                  ? '&focus=videos'
                  : activeCtx.category === 'book_search'
                    ? '&focus=books'
                    : '';
            destination = `/explore?q=${encodeURIComponent(activeCtx.query)}${focus}`;
          }
        }
        const confirmation = `Opening ${routed.navigationLabel || 'that section'}.`;
        const elioTurn: VoiceTurn = {
          id: `e-${Date.now()}`,
          role: 'elio',
          text: confirmation,
          language: activeLangConfig.aiLanguage,
          intent: 'control',
          timestamp: new Date().toISOString(),
        };
        setTurns([...nextHistory, elioTurn].slice(-14));
        showToast(confirmation, 'info');
        speakResponse(confirmation, effectiveBcp47);
        navigate(destination);
        return;
      }

      // 3. Handle Read-Aloud Result Commands ("Read the first result", "Read this aloud")
      if (routed.category === 'read_aloud') {
        const target = resolveItemFromIndexOrSelection(routed.ordinalIndex);
        if (target) {
          selectVoiceResult(target);
          const spoken = speakVoiceItem(target, effectiveBcp47);
          const elioTurn: VoiceTurn = {
            id: `e-${Date.now()}`,
            role: 'elio',
            text: spoken,
            language: activeLangConfig.aiLanguage,
            intent: 'summary',
            timestamp: new Date().toISOString(),
          };
          setTurns([...nextHistory, elioTurn].slice(-14));
          setSuggestedFollowUps([
            'Explain this in simple words',
            'Summarize this result',
            'Skip to the next result',
            'Bookmark this',
          ]);
          setStatus(mutedRef.current || !ttsState.supported ? 'idle' : 'speaking');
          return;
        }
        const emptyMsg =
          'No search results are active right now. Ask me for news, research, videos, or books first.';
        const elioTurn: VoiceTurn = {
          id: `e-${Date.now()}`,
          role: 'elio',
          text: emptyMsg,
          intent: 'conversation',
          timestamp: new Date().toISOString(),
        };
        setTurns([...nextHistory, elioTurn].slice(-14));
        speakResponse(emptyMsg, effectiveBcp47);
        return;
      }

      // 4. Live Search Pre-Fetch for News / Research / Resource Discovery / Videos / Books
      let fetchedSearchItems: VoiceSearchItem[] | undefined;
      let fetchedRecommendations: VoiceResourceRecommendation[] | undefined;
      let searchUnavailableReason: string | undefined;
      let selectedItemForRequest: VoiceSearchItem | undefined;

      const isSearchCategory =
        routed.category === 'news' ||
        routed.category === 'research' ||
        routed.category === 'resource_discovery' ||
        routed.category === 'video_search' ||
        routed.category === 'book_search';

      try {
        if (isSearchCategory) {
          const searchTopic =
            routed.query || (topic !== 'Curiosity Explorer' ? topic : '');
          const searchResult = await executeLiveKnowledgeFetch(
            routed.category as VoiceSearchContext['category'],
            searchTopic,
            controller.signal
          );
          if (controller.signal.aborted || generation !== requestGenRef.current) {
            return;
          }
          fetchedSearchItems = searchResult.items;
          fetchedRecommendations = searchResult.recommendations;
          searchUnavailableReason = searchResult.unavailableReason;

          setLastVoiceSearch({
            query: searchTopic || 'Latest highlights',
            category: routed.category as VoiceSearchContext['category'],
            items: searchResult.items,
            unavailableReason: searchResult.unavailableReason,
            fetchedAt: new Date().toISOString(),
          });
          if (searchResult.items.length > 0) {
            selectedItemForRequest = searchResult.items[0];
          }
        } else if (
          routed.referencesActiveItem ||
          routed.ordinalIndex !== undefined ||
          (routed.category === 'summarize' && !/\beverything|so far|conversation\b/i.test(utterance))
        ) {
          const resolved = resolveItemFromIndexOrSelection(routed.ordinalIndex);
          if (resolved) {
            selectVoiceResult(resolved);
            selectedItemForRequest = resolved;
            fetchedSearchItems = lastSearchRef.current?.items;
          }
        }

        const res = await fetch('/api/ai/voice', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            utterance,
            topic: routed.query || topic,
            language: routed.requestedLanguage ?? activeLangConfig.aiLanguage,
            ...(routed.requestedMixed ?? activeLangConfig.mixedPreference
              ? { mixedPreference: routed.requestedMixed ?? activeLangConfig.mixedPreference }
              : {}),
            style: routed.style ?? style,
            mode,
            lessonStep,
            quizPendingQuestion: quizQuestion,
            history: nextHistory.slice(-8).map((t) => ({ role: t.role, text: t.text })),
            intentCategory: routed.category,
            ...(fetchedSearchItems && fetchedSearchItems.length > 0
              ? { searchContext: fetchedSearchItems }
              : {}),
            ...(selectedItemForRequest ? { selectedItem: selectedItemForRequest } : {}),
            ...(searchUnavailableReason ? { searchUnavailableReason } : {}),
            ...(fetchedRecommendations && fetchedRecommendations.length > 0
              ? { discoveredResources: fetchedRecommendations }
              : {}),
          }),
        });

        if (controller.signal.aborted || generation !== requestGenRef.current) {
          return;
        }

        if (!res.ok) {
          const errPayload = (await res.json().catch(() => null)) as {
            error?: { message?: string };
          } | null;
          throw new Error(errPayload?.error?.message || `Voice assistant error (${res.status})`);
        }

        const data = (await res.json()) as AiVoiceResponse;

        if (controller.signal.aborted || generation !== requestGenRef.current) {
          return;
        }

        // Handle voice bookmark persistence cleanly
        if (data.shouldBookmark) {
          const targetTurn = [...turnsRef.current].reverse().find((t) => t.role === 'elio');
          const excerpt = data.bookmarkExcerpt || targetTurn?.text;
          if (excerpt) {
            const bmRes = await fetch('/api/voice/bookmarks', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                topic: data.topic,
                excerpt,
                language: data.language,
              }),
            }).catch(() => null);
            if (bmRes?.ok) {
              const bmData = (await bmRes.json()) as { bookmarks?: VoiceAudioBookmark[] };
              if (bmData.bookmarks) {
                setBookmarks(bmData.bookmarks);
              }
            }
            showToast(`Bookmarked voice note on ${data.topic}`, 'success');
          }
        }

        const updatedChoice = resolveSelectionFromAiLanguage(
          data.language,
          data.detectedMixedStyle
        );
        setLanguageChoice(updatedChoice);
        setTopic(data.topic);
        setStyle(data.style);
        setMode(data.intent);
        if (typeof data.lessonStep === 'number') {
          setLessonStep(data.lessonStep);
        }
        if (typeof data.lessonTotalSteps === 'number') {
          setLessonTotalSteps(data.lessonTotalSteps);
        }
        setQuizQuestion(data.quizQuestion);
        if (data.suggestedFollowUps?.length) {
          setSuggestedFollowUps(data.suggestedFollowUps);
        }

        const elioTurn: VoiceTurn = {
          id: `e-${Date.now()}`,
          role: 'elio',
          text: data.spokenText,
          language: data.language,
          intent: data.intent,
          timestamp: data.generatedAt,
        };
        const fullHistory = [...nextHistory, elioTurn].slice(-14);
        setTurns(fullHistory);

        persistSessionSnapshot({
          topic: data.topic,
          language: data.language,
          style: data.style,
          mode: data.intent,
          lessonStep: data.lessonStep ?? lessonStep,
          history: fullHistory,
        });

        speakResponse(data.spokenText, data.languageCode);
      } catch (err) {
        if (controller.signal.aborted || generation !== requestGenRef.current) {
          return;
        }
        const message =
          err instanceof Error ? err.message : 'Unable to reach ELIO voice service right now.';
        setStatus('error');
        setStatusMessage(message);
      }
    },
    [
      clearTimersAndRecognition,
      clearVoiceSearch,
      executeLiveKnowledgeFetch,
      lessonStep,
      mode,
      navigate,
      onExit,
      pauseAudio,
      persistSessionSnapshot,
      previousSession,
      quizQuestion,
      resolveItemFromIndexOrSelection,
      resumeAudio,
      selectVoiceResult,
      setLastVoiceSearch,
      showToast,
      speakResponse,
      speakVoiceItem,
      stopAudio,
      style,
      topic,
      ttsState.status,
      ttsState.supported,
    ]
  );

  const readResultAloud = useCallback(
    (item: VoiceSearchItem) => {
      clearTimersAndRecognition();
      stopAudio();
      selectVoiceResult(item);
      const activeLangConfig = resolveVoiceLanguageChoice(activeLanguageChoiceRef.current);
      const spoken = speakVoiceItem(item, getEffectiveBcp47(activeLangConfig));
      const elioTurn: VoiceTurn = {
        id: `e-${Date.now()}`,
        role: 'elio',
        text: spoken,
        language: activeLangConfig.aiLanguage,
        intent: 'summary',
        timestamp: new Date().toISOString(),
      };
      setTurns((prev) => [...prev, elioTurn].slice(-14));
      setStatus(mutedRef.current || !ttsState.supported ? 'idle' : 'speaking');
    },
    [clearTimersAndRecognition, selectVoiceResult, speakVoiceItem, stopAudio, ttsState.supported]
  );

  const summarizeResultByVoice = useCallback(
    (item: VoiceSearchItem) => {
      selectVoiceResult(item);
      selectedItemRef.current = item;
      void submitUtterance(`Summarize "${item.title}"`);
    },
    [selectVoiceResult, submitUtterance]
  );

  const explainResultSimply = useCallback(
    (item: VoiceSearchItem) => {
      selectVoiceResult(item);
      selectedItemRef.current = item;
      void submitUtterance(`Explain "${item.title}" in simple words`);
    },
    [selectVoiceResult, submitUtterance]
  );

  const startListening = useCallback(() => {
    clearTimersAndRecognition();
    stopAudio();
    abortControllerRef.current?.abort();
    requestGenRef.current += 1;

    const SpeechRec = getSpeechRecognitionCtor();
    if (!SpeechRec) {
      setStatus('error');
      setStatusMessage(
        'Browser speech recognition is unavailable here. Type below or dictate via Wispr Flow, and ELIO will respond aloud.'
      );
      return;
    }

    try {
      const recognition = new SpeechRec();
      const langChoice = resolveVoiceLanguageChoice(activeLanguageChoiceRef.current);
      recognition.lang = langChoice.speechRecLang;
      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;

      let finalTranscript = '';
      let latestTranscript = '';

      recognition.onstart = () => {
        if (!mountedRef.current) return;
        setMicPermissionDenied(false);
        setStatus('listening');
        setStatusMessage(null);
      };

      recognition.onspeechstart = () => {
        if (!mountedRef.current) return;
        setStatus('user_speaking');
      };

      recognition.onresult = (event) => {
        if (!mountedRef.current) return;
        let interim = '';
        for (let i = event.resultIndex ?? 0; i < event.results.length; i++) {
          const piece = event.results[i][0]?.transcript ?? '';
          if (event.results[i].isFinal) {
            finalTranscript += ` ${piece}`;
          } else {
            interim += ` ${piece}`;
          }
        }
        latestTranscript = `${finalTranscript} ${interim}`.trim();
        setLiveTranscript(latestTranscript);
        if (latestTranscript) {
          setStatus('user_speaking');
        }
        if (finalTranscript.trim()) {
          const captured = finalTranscript.trim();
          finalTranscript = '';
          latestTranscript = '';
          recognitionRef.current = null;
          void submitUtterance(captured);
        }
      };

      recognition.onerror = (event) => {
        if (!mountedRef.current) return;
        if (event.error === 'aborted') {
          return;
        }
        if (isMicrophoneErrorDenied(event.error)) {
          setMicPermissionDenied(true);
        }
        setStatus('error');
        setStatusMessage(formatSpeechRecognitionError(event.error));
      };

      recognition.onend = () => {
        if (!mountedRef.current) return;
        recognitionRef.current = null;
        if (latestTranscript.trim() && statusRef.current === 'user_speaking') {
          const captured = latestTranscript.trim();
          latestTranscript = '';
          void submitUtterance(captured);
          return;
        }
        if (statusRef.current === 'listening' || statusRef.current === 'user_speaking') {
          setStatus('idle');
        }
      };

      recognitionRef.current = recognition;
      setStatus('listening');
      recognition.start();
    } catch {
      setStatus('error');
      setStatusMessage(
        'Could not start microphone capture. Check browser mic access or use the prompt bar below.'
      );
    }
  }, [clearTimersAndRecognition, stopAudio, submitUtterance]);

  // Hands-free loop: when TTS completes naturally in 'speaking' state, auto-start listening cleanly
  useEffect(() => {
    const prev = prevTtsStatusRef.current;
    prevTtsStatusRef.current = ttsState.status;

    if (prev !== 'ended' && ttsState.status === 'ended' && statusRef.current === 'speaking') {
      if (handsFreeRef.current && sttSupported && !micPermissionDenied) {
        setStatus('idle');
        autoListenTimerRef.current = window.setTimeout(() => {
          if (mountedRef.current && statusRef.current === 'idle') {
            startListening();
          }
        }, 380);
      } else {
        setStatus('idle');
      }
    }
  }, [ttsState.status, sttSupported, micPermissionDenied, startListening]);

  const interruptAndListen = useCallback(() => {
    stopAudio();
    abortControllerRef.current?.abort();
    requestGenRef.current += 1;
    startListening();
  }, [startListening, stopAudio]);

  const pauseConversation = useCallback(() => {
    clearTimersAndRecognition();
    if (ttsState.status === 'speaking') {
      pauseAudio();
    } else {
      stopAudio();
    }
    setStatus('paused');
  }, [clearTimersAndRecognition, pauseAudio, stopAudio, ttsState.status]);

  const resumeConversation = useCallback(() => {
    if (ttsState.status === 'paused' && !mutedRef.current) {
      resumeAudio();
      setStatus('speaking');
    } else if (handsFreeRef.current && sttSupported && !micPermissionDenied) {
      startListening();
    } else {
      setStatus('idle');
    }
  }, [micPermissionDenied, resumeAudio, startListening, sttSupported, ttsState.status]);

  const endConversation = useCallback(() => {
    clearTimersAndRecognition();
    abortControllerRef.current?.abort();
    requestGenRef.current += 1;
    stopAudio();
    setLiveTranscript('');
    setStatus('idle');
  }, [clearTimersAndRecognition, stopAudio]);

  const replayLastResponse = useCallback(() => {
    const lastElio = [...turnsRef.current].reverse().find((t) => t.role === 'elio');
    if (!lastElio) return;
    clearTimersAndRecognition();
    const langChoice = resolveVoiceLanguageChoice(activeLanguageChoiceRef.current);
    setStatus('speaking');
    speakText(lastElio.text, getEffectiveBcp47(langChoice));
  }, [clearTimersAndRecognition, speakText]);

  const toggleMute = useCallback(() => {
    setIsMuted((prev) => {
      const next = !prev;
      if (next) {
        stopAudio();
        if (statusRef.current === 'speaking') {
          setStatus('idle');
        }
      }
      return next;
    });
  }, [stopAudio]);

  const changeLanguage = useCallback(
    (nextId: VoiceLanguageSelectionId) => {
      setLanguageChoice(nextId);
      const choice = resolveVoiceLanguageChoice(nextId);
      setTtsLanguage(getEffectiveBcp47(choice));
      showToast(`Voice language set to ${choice.label}`, 'info');
    },
    [setTtsLanguage, showToast]
  );

  const changeSpeechRate = useCallback(
    (rate: TtsRate) => {
      setTtsRate(rate);
    },
    [setTtsRate]
  );

  const bookmarkCurrentInsight = useCallback(async () => {
    const lastElio = [...turnsRef.current].reverse().find((t) => t.role === 'elio');
    const selected = selectedItemRef.current;
    const langChoice = resolveVoiceLanguageChoice(activeLanguageChoiceRef.current);
    const payload = selected
      ? {
          topic: topic || selected.title,
          excerpt: `${selected.title} (${selected.source})${selected.summary ? `: ${selected.summary.slice(0, 260)}` : ''}`,
          language: langChoice.aiLanguage,
        }
      : makeBookmarkFromTurn(topic, lastElio, langChoice.aiLanguage);

    if (!payload) {
      showToast('Have a quick voice exchange first to bookmark an insight.', 'info');
      return;
    }
    try {
      const res = await fetch('/api/voice/bookmarks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        const data = (await res.json()) as { bookmarks?: VoiceAudioBookmark[] };
        if (data.bookmarks) {
          setBookmarks(data.bookmarks);
        }
        showToast('Saved audio bookmark to SQLite Library', 'success');
      }
    } catch {
      showToast('Could not save bookmark right now.', 'error');
    }
  }, [showToast, topic]);

  const removeBookmark = useCallback(async (id: string) => {
    setBookmarks((prev) => prev.filter((b) => b.id !== id));
    await fetch(`/api/voice/bookmarks/${encodeURIComponent(id)}`, { method: 'DELETE' }).catch(
      () => undefined
    );
  }, []);

  const continueLastSession = useCallback(() => {
    if (!previousSession) return;
    const welcome = buildContinuePromptFromSession(previousSession);
    const choiceId = resolveSelectionFromAiLanguage(previousSession.language);
    setLanguageChoice(choiceId);
    setTopic(previousSession.topic);
    setStyle(previousSession.style);
    setMode(previousSession.mode);
    setLessonStep(previousSession.lessonStep);
    const resumeTurn: VoiceTurn = {
      id: `e-resume-${Date.now()}`,
      role: 'elio',
      text: welcome,
      language: previousSession.language,
      timestamp: new Date().toISOString(),
    };
    setTurns([...previousSession.history.slice(-6), resumeTurn]);
    speakResponse(welcome, getEffectiveBcp47(resolveVoiceLanguageChoice(choiceId)));
  }, [previousSession, speakResponse]);

  const lastElioTurn = [...turns].reverse().find((t) => t.role === 'elio') ?? null;
  const lastUserTurn = [...turns].reverse().find((t) => t.role === 'user') ?? null;

  return {
    status,
    statusMessage,
    liveTranscript,
    topic,
    languageChoice,
    style,
    mode,
    lessonStep,
    lessonTotalSteps,
    quizQuestion,
    turns,
    lastElioTurn,
    lastUserTurn,
    suggestedFollowUps,
    isMuted,
    handsFree,
    setHandsFree,
    micPermissionDenied,
    sttSupported,
    ttsSupported: ttsState.supported,
    playbackRate,
    previousSession,
    bookmarks,
    discoveredResources,
    lastVoiceSearch,
    selectedVoiceResult,
    selectVoiceResult,
    openVoiceItem,
    readResultAloud,
    summarizeResultByVoice,
    explainResultSimply,
    startListening,
    submitUtterance,
    interruptAndListen,
    pauseConversation,
    resumeConversation,
    endConversation,
    replayLastResponse,
    toggleMute,
    changeLanguage,
    changeSpeechRate,
    bookmarkCurrentInsight,
    removeBookmark,
    continueLastSession,
  };
}
