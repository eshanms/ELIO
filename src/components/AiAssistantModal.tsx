import {
  AlertCircle,
  BookOpen,
  FileText,
  Globe,
  Headphones,
  HelpCircle,
  ListChecks,
  ListPlus,
  Pause,
  Play,
  RefreshCw,
  Send,
  Sparkles,
  Square,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useElio, type AiAssistantTarget } from '../context/ElioContext.tsx';
import type {
  AiAssistantAction,
  AiExplainResponse,
  AiLanguage,
  AiLearningLevel,
  AiSummarizeResponse,
} from '../types/elio.ts';
import {
  AI_SUPPORTED_LANGUAGES,
  DEFAULT_AI_LANGUAGE,
  findMatchingTtsVoice,
  getAiLanguageConfig,
} from '../utils/aiLanguages.ts';
import { aiExplainToAudioBriefing, aiSummaryToAudioBriefing } from '../utils/audioAdapter.ts';

const LEVELS: AiLearningLevel[] = ['Beginner', 'Intermediate', 'Advanced'];

const STARTER_AI_TOPICS = [
  'Quantum computing',
  'Spaced repetition',
  'Neural networks',
  'Perovskite solar cells',
] as const;

interface AiAssistantModalProps {
  targetOverride?: AiAssistantTarget | null;
  onCloseOverride?: () => void;
}

export function AiAssistantModal({
  targetOverride,
  onCloseOverride,
}: AiAssistantModalProps = {}) {
  const {
    activeAiTarget,
    closeAiAssistant,
    activeAudio,
    ttsState,
    selectAudio,
    toggleAudioPlay,
    stopAudio,
    enqueueAudio,
    setTtsLanguage,
    setTtsVoice,
  } = useElio();
  const navigate = useNavigate();

  const target = targetOverride !== undefined ? targetOverride : activeAiTarget;
  const handleClose = onCloseOverride ?? closeAiAssistant;

  const [action, setAction] = useState<AiAssistantAction>('explain');
  const [level, setLevel] = useState<AiLearningLevel>('Beginner');
  const [language, setLanguage] = useState<AiLanguage>(DEFAULT_AI_LANGUAGE);
  const [topicInput, setTopicInput] = useState('');
  const [questionInput, setQuestionInput] = useState('');
  const [submittedQuestion, setSubmittedQuestion] = useState<string | undefined>(undefined);

  const [explainData, setExplainData] = useState<AiExplainResponse | null>(null);
  const [summaryData, setSummaryData] = useState<AiSummarizeResponse | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!target) return;
    setAction(target.action ?? 'explain');
    setLevel(target.level ?? 'Beginner');
    setLanguage(target.language ?? DEFAULT_AI_LANGUAGE);
    setTopicInput(target.topic);
    setQuestionInput(target.question ?? '');
    setSubmittedQuestion(target.question);
    setExplainData(null);
    setSummaryData(null);
    setError(null);
  }, [target]);

  useEffect(() => {
    if (!target) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopImmediatePropagation();
        handleClose();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [target, handleClose]);

  const langConfig = useMemo(() => getAiLanguageConfig(language), [language]);
  const matchingTtsVoice = useMemo(
    () => findMatchingTtsVoice(ttsState.voices, language),
    [ttsState.voices, language]
  );

  const syncTtsLanguageAndVoice = useCallback(
    (targetLanguage: AiLanguage) => {
      const cfg = getAiLanguageConfig(targetLanguage);
      const voice = findMatchingTtsVoice(ttsState.voices, targetLanguage);
      setTtsLanguage(cfg.bcp47);
      setTtsVoice(voice ? voice.voiceURI : null);
    },
    [setTtsLanguage, setTtsVoice, ttsState.voices]
  );

  const runRequest = useCallback(
    async (
      nextAction: AiAssistantAction,
      nextLevel: AiLearningLevel,
      nextLanguage: AiLanguage,
      nextTopic: string,
      nextQuestion?: string,
      signal?: AbortSignal
    ) => {
      if (!target) return;
      const cleanTopic = nextTopic.trim();
      const hasResource = Boolean(target.resource);

      if ((nextAction === 'summarize' || nextAction === 'takeaways') && hasResource && target.resource) {
        setIsLoading(true);
        setError(null);
        try {
          const res = await fetch('/api/ai/summarize', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            signal,
            body: JSON.stringify({
              action: nextAction === 'takeaways' ? 'takeaways' : 'summarize',
              language: nextLanguage,
              ...(nextQuestion ? { question: nextQuestion } : {}),
              resource: target.resource,
            }),
          });
          const data = (await res.json()) as AiSummarizeResponse & {
            error?: { message?: string };
          };
          if (signal?.aborted) return;
          if (!res.ok) {
            setError(data.error?.message ?? 'Unable to summarize this resource right now.');
            return;
          }
          setSummaryData(data);
        } catch (err) {
          if (err instanceof DOMException && err.name === 'AbortError') return;
          setError('Unable to reach the AI assistant right now. Please try again.');
        } finally {
          if (!signal?.aborted) setIsLoading(false);
        }
        return;
      }

      if (!cleanTopic) {
        setExplainData(null);
        setSummaryData(null);
        setError(null);
        setIsLoading(false);
        return;
      }

      setIsLoading(true);
      setError(null);
      try {
        const res = await fetch('/api/ai/explain', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal,
          body: JSON.stringify({
            topic: cleanTopic,
            level: nextLevel,
            language: nextLanguage,
            ...(nextQuestion ? { question: nextQuestion } : {}),
            ...(target.resource ? { resource: target.resource } : {}),
          }),
        });
        const data = (await res.json()) as AiExplainResponse & {
          error?: { message?: string };
        };
        if (signal?.aborted) return;
        if (!res.ok) {
          setError(data.error?.message ?? 'Unable to generate an AI explanation right now.');
          return;
        }
        setExplainData(data);
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setError('Unable to reach the AI assistant right now. Please try again.');
      } finally {
        if (!signal?.aborted) setIsLoading(false);
      }
    },
    [target]
  );

  useEffect(() => {
    if (!target) return;
    if (action === 'ask' && !submittedQuestion && !target.topic.trim()) {
      return;
    }
    const controller = new AbortController();
    void runRequest(action, level, language, topicInput, submittedQuestion, controller.signal);
    return () => controller.abort();
  }, [target, action, level, language, submittedQuestion, runRequest, topicInput]);

  const currentBriefing = useMemo(() => {
    if ((action === 'summarize' || action === 'takeaways') && summaryData) {
      return aiSummaryToAudioBriefing(summaryData);
    }
    if (explainData) {
      return aiExplainToAudioBriefing(explainData);
    }
    return null;
  }, [action, explainData, summaryData]);

  if (!target) {
    return null;
  }

  const isResourceAttached = Boolean(target.resource);
  const isSummaryMode = (action === 'summarize' || action === 'takeaways') && isResourceAttached;
  const activeResult = isSummaryMode ? summaryData : explainData;
  const isThisAudioSelected = Boolean(currentBriefing && activeAudio.id === currentBriefing.id);
  const isThisPlaying = isThisAudioSelected && ttsState.status === 'speaking';
  const isThisPaused = isThisAudioSelected && ttsState.status === 'paused';

  const handleActionChange = (nextAction: AiAssistantAction) => {
    setAction(nextAction);
    if (nextAction !== 'ask') {
      setSubmittedQuestion(undefined);
    }
  };

  const handleLanguageChange = (nextLang: AiLanguage) => {
    setLanguage(nextLang);
    syncTtsLanguageAndVoice(nextLang);
  };

  const handleTopicSubmit = (e: FormEvent) => {
    e.preventDefault();
    const clean = topicInput.trim();
    if (!clean) return;
    setAction('explain');
    setSubmittedQuestion(undefined);
    void runRequest('explain', level, language, clean, undefined);
  };

  const handleQuestionSubmit = (e: FormEvent) => {
    e.preventDefault();
    const clean = questionInput.trim();
    if (!clean) return;
    setSubmittedQuestion(clean);
    if (!isSummaryMode && action !== 'ask') {
      setAction('ask');
    }
    void runRequest(
      isSummaryMode ? action : 'ask',
      level,
      language,
      topicInput || target.resource?.title || clean,
      clean
    );
  };

  const handleFollowUpClick = (followUp: string) => {
    setQuestionInput(followUp);
    setSubmittedQuestion(followUp);
    if (!isSummaryMode) {
      setAction('ask');
    }
  };

  const handlePlayBriefing = () => {
    if (!currentBriefing) return;
    syncTtsLanguageAndVoice(language);
    if (isThisAudioSelected) {
      toggleAudioPlay();
    } else {
      selectAudio(currentBriefing, true);
    }
  };

  const handleQueueBriefing = () => {
    if (!currentBriefing) return;
    syncTtsLanguageAndVoice(language);
    enqueueAudio(currentBriefing);
  };

  const handleOpenInListen = () => {
    if (!currentBriefing) return;
    syncTtsLanguageAndVoice(language);
    selectAudio(currentBriefing, true);
    handleClose();
    navigate('/listen');
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-[#242822]/50 dark:bg-black/70 backdrop-blur-[2px] p-0 sm:p-6"
      onClick={handleClose}
      role="dialog"
      aria-modal="true"
      aria-label="AI Learning Assistant"
    >
      <div
        className="w-full sm:max-w-2xl max-h-[90vh] overflow-y-auto bg-[#FAF8F3] dark:bg-[#141916] border border-[#E5E3DA] dark:border-[#344239] rounded-t-2xl sm:rounded-2xl shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="sticky top-0 z-10 bg-[#FAF8F3]/95 dark:bg-[#141916]/95 backdrop-blur-sm border-b border-[#E5E3DA] dark:border-[#344239] px-5 py-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-7 h-7 rounded-lg bg-[#E5EEE7] dark:bg-[#26312A] text-[#23483C] dark:text-[#A8C9B1] flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2 className="font-serif text-base font-semibold text-[#242822] dark:text-[#F1F3EF] truncate">
                AI Learning Assistant
              </h2>
              <p className="text-[11px] text-[#547D68] dark:text-[#8EB79A] truncate">
                {activeResult
                  ? activeResult.label
                  : 'AI-Generated Explanations & Summaries'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClose}
            aria-label="Close AI learning assistant"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-[#777970] dark:text-[#B0B9B1] hover:text-[#242822] dark:hover:text-[#F1F3EF] hover:bg-white dark:hover:bg-[#1D2520] transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-5">
          {/* Attached Resource Context Banner */}
          {target.resource && (
            <div className="bg-white dark:bg-[#1D2520] border border-[#E5E3DA] dark:border-[#344239] rounded-xl p-4 space-y-1">
              <p className="text-[11px] font-semibold text-[#547D68] dark:text-[#8EB79A]">
                Learning Context · {target.resource.source ?? 'ELIO Resource'}
              </p>
              <p className="font-serif text-sm font-semibold text-[#242822] dark:text-[#F1F3EF]">
                {target.resource.title}
              </p>
              {(activeResult?.contentNotice || !target.resource.content) && (
                <p className="text-xs text-[#777970] dark:text-[#B0B9B1] leading-relaxed">
                  {activeResult?.contentNotice ??
                    'Grounded only in available metadata or excerpt from this source.'}
                </p>
              )}
            </div>
          )}

          {/* Action Tabs + Language Selector */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="AI learning mode">
              <button
                type="button"
                role="tab"
                aria-selected={action === 'explain'}
                onClick={() => handleActionChange('explain')}
                className={`min-h-[40px] px-3.5 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${
                  action === 'explain'
                    ? 'bg-[#23483C] dark:bg-[#A8C9B1] text-white dark:text-[#141916]'
                    : 'bg-white dark:bg-[#1D2520] border border-[#E5E3DA] dark:border-[#344239] text-[#242822] dark:text-[#F1F3EF] hover:border-[#547D68] dark:hover:border-[#8EB79A]'
                }`}
              >
                <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Explain</span>
              </button>

              {isResourceAttached && (
                <>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={action === 'summarize'}
                    onClick={() => handleActionChange('summarize')}
                    className={`min-h-[40px] px-3.5 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${
                      action === 'summarize'
                        ? 'bg-[#23483C] dark:bg-[#A8C9B1] text-white dark:text-[#141916]'
                        : 'bg-white dark:bg-[#1D2520] border border-[#E5E3DA] dark:border-[#344239] text-[#242822] dark:text-[#F1F3EF] hover:border-[#547D68] dark:hover:border-[#8EB79A]'
                    }`}
                  >
                    <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Summarize</span>
                  </button>

                  <button
                    type="button"
                    role="tab"
                    aria-selected={action === 'takeaways'}
                    onClick={() => handleActionChange('takeaways')}
                    className={`min-h-[40px] px-3.5 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${
                      action === 'takeaways'
                        ? 'bg-[#23483C] dark:bg-[#A8C9B1] text-white dark:text-[#141916]'
                        : 'bg-white dark:bg-[#1D2520] border border-[#E5E3DA] dark:border-[#344239] text-[#242822] dark:text-[#F1F3EF] hover:border-[#547D68] dark:hover:border-[#8EB79A]'
                    }`}
                  >
                    <ListChecks className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Key takeaways</span>
                  </button>
                </>
              )}

              <button
                type="button"
                role="tab"
                aria-selected={action === 'ask'}
                onClick={() => handleActionChange('ask')}
                className={`min-h-[40px] px-3.5 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${
                  action === 'ask'
                    ? 'bg-[#23483C] dark:bg-[#A8C9B1] text-white dark:text-[#141916]'
                    : 'bg-white dark:bg-[#1D2520] border border-[#E5E3DA] dark:border-[#344239] text-[#242822] dark:text-[#F1F3EF] hover:border-[#547D68] dark:hover:border-[#8EB79A]'
                }`}
              >
                <HelpCircle className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Ask a question</span>
              </button>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <label
                htmlFor="ai-language-select"
                className="text-xs text-[#777970] dark:text-[#B0B9B1] inline-flex items-center gap-1"
              >
                <Globe className="w-3.5 h-3.5 text-[#547D68] dark:text-[#8EB79A]" aria-hidden="true" />
                <span className="sr-only">Response language</span>
              </label>
              <select
                id="ai-language-select"
                aria-label="Response language"
                value={language}
                onChange={(e) => handleLanguageChange(e.target.value as AiLanguage)}
                className="min-h-[40px] px-3 py-1.5 rounded-lg bg-white dark:bg-[#1D2520] border border-[#E5E3DA] dark:border-[#344239] text-xs font-medium text-[#242822] dark:text-[#F1F3EF] focus:outline-none focus:border-[#547D68] dark:focus:border-[#8EB79A]"
              >
                {AI_SUPPORTED_LANGUAGES.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.id === 'English' ? opt.label : `${opt.label} (${opt.nativeName})`}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Standalone Topic Entry when opened without a resource */}
          {!isResourceAttached && (
            <form onSubmit={handleTopicSubmit} className="flex flex-col sm:flex-row gap-2">
              <label htmlFor="ai-topic-input" className="sr-only">
                Topic to explain
              </label>
              <input
                id="ai-topic-input"
                type="text"
                value={topicInput}
                onChange={(e) => setTopicInput(e.target.value)}
                placeholder="Enter a topic or mixed-language question (e.g., Quantum computing)..."
                className="flex-1 min-h-[44px] px-3.5 py-2 rounded-lg bg-white dark:bg-[#1D2520] border border-[#E5E3DA] dark:border-[#344239] text-sm text-[#242822] dark:text-[#F1F3EF] placeholder:text-[#777970] dark:placeholder:text-[#B0B9B1] focus:outline-none focus:border-[#547D68] dark:focus:border-[#8EB79A]"
              />
              <button
                type="submit"
                disabled={!topicInput.trim() || isLoading}
                className="min-h-[44px] px-4 py-2 rounded-lg bg-[#23483C] dark:bg-[#A8C9B1] text-white dark:text-[#141916] text-xs font-medium hover:bg-[#1B382F] dark:hover:bg-[#8EB79A] transition-colors disabled:opacity-50 shrink-0"
              >
                Explain topic
              </button>
            </form>
          )}

          {/* Level Selector for Explain / Ask */}
          {!isSummaryMode && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-[#777970] dark:text-[#B0B9B1]">Depth level:</span>
              {LEVELS.map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setLevel(lvl)}
                  aria-pressed={level === lvl}
                  className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-medium transition-colors ${
                    level === lvl
                      ? 'bg-[#E5EEE7] dark:bg-[#26312A] text-[#23483C] dark:text-[#A8C9B1] border border-[#547D68]/40 dark:border-[#8EB79A]/40'
                      : 'bg-white dark:bg-[#1D2520] border border-[#E5E3DA] dark:border-[#344239] text-[#777970] dark:text-[#B0B9B1] hover:text-[#242822] dark:hover:text-[#F1F3EF]'
                  }`}
                >
                  {lvl}
                </button>
              ))}
            </div>
          )}

          {/* Content Area: Empty / Loading / Error / Result */}
          {!topicInput.trim() && !isResourceAttached && !isLoading && !error ? (
            <div className="bg-white dark:bg-[#1D2520] border border-[#E5E3DA] dark:border-[#344239] rounded-xl p-6 text-center space-y-4">
              <div className="w-10 h-10 rounded-xl bg-[#E5EEE7] dark:bg-[#26312A] text-[#23483C] dark:text-[#A8C9B1] flex items-center justify-center mx-auto">
                <Sparkles className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="space-y-1">
                <p className="font-serif text-lg font-semibold text-[#242822] dark:text-[#F1F3EF]">
                  What would you like to understand?
                </p>
                <p className="text-xs text-[#777970] dark:text-[#B0B9B1] max-w-md mx-auto">
                  Enter any subject above or choose a starter topic below for a Beginner,
                  Intermediate, or Advanced breakdown in {language}.
                </p>
              </div>
              <div className="flex flex-wrap justify-center gap-2">
                {STARTER_AI_TOPICS.map((starter) => (
                  <button
                    key={starter}
                    type="button"
                    onClick={() => {
                      setTopicInput(starter);
                      setAction('explain');
                      setSubmittedQuestion(undefined);
                    }}
                    className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#FAF8F3] dark:bg-[#26312A] border border-[#E5E3DA] dark:border-[#344239] text-xs font-medium text-[#23483C] dark:text-[#A8C9B1] hover:border-[#547D68] dark:hover:border-[#8EB79A] transition-colors"
                  >
                    {starter}
                  </button>
                ))}
              </div>
            </div>
          ) : isLoading ? (
            <div
              role="status"
              aria-label="Generating AI learning response"
              className="bg-white dark:bg-[#1D2520] border border-[#E5E3DA] dark:border-[#344239] rounded-xl p-6 space-y-3 animate-pulse"
            >
              <div className="h-5 w-2/3 bg-[#E5EEE7] dark:bg-[#26312A] rounded" />
              <div className="h-4 w-full bg-[#FAF8F3] dark:bg-[#141916] rounded" />
              <div className="h-4 w-11/12 bg-[#FAF8F3] dark:bg-[#141916] rounded" />
              <div className="h-4 w-3/4 bg-[#FAF8F3] dark:bg-[#141916] rounded" />
              <span className="sr-only">
                {isSummaryMode ? 'Summarizing available content' : 'Generating explanation'}
              </span>
            </div>
          ) : error ? (
            <div className="bg-white dark:bg-[#1D2520] border border-[#E5E3DA] dark:border-[#344239] rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-[#9A5B13] dark:text-[#E9B965] shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <p className="text-sm font-semibold text-[#242822] dark:text-[#F1F3EF]">
                    AI assistant could not complete this request
                  </p>
                  <p className="text-xs text-[#777970] dark:text-[#B0B9B1] mt-0.5">{error}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  void runRequest(action, level, language, topicInput, submittedQuestion)
                }
                className="min-h-[44px] px-4 py-2 rounded-lg bg-[#23483C] dark:bg-[#A8C9B1] text-white dark:text-[#141916] text-xs font-medium hover:bg-[#1B382F] dark:hover:bg-[#8EB79A] inline-flex items-center gap-1.5 shrink-0"
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Retry</span>
              </button>
            </div>
          ) : isSummaryMode && summaryData ? (
            <div
              dir={langConfig.rtl ? 'rtl' : 'ltr'}
              className="bg-white dark:bg-[#1D2520] border border-[#E5E3DA] dark:border-[#344239] rounded-xl p-5 space-y-4"
            >
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-[11px] font-semibold tracking-wide text-[#547D68] dark:text-[#8EB79A]">
                  {summaryData.label}
                </span>
                <span className="text-[11px] text-[#777970] dark:text-[#B0B9B1]">
                  {summaryData.language} · Scope: {summaryData.contentAvailability.replace('_', ' ')}
                </span>
              </div>

              {action === 'summarize' && (
                <div className="space-y-1.5">
                  <h3 className="font-serif text-lg font-semibold text-[#242822] dark:text-[#F1F3EF]">
                    Concise Summary
                  </h3>
                  <p className="text-sm leading-relaxed text-[#242822] dark:text-[#F1F3EF]">
                    {summaryData.summary}
                  </p>
                </div>
              )}

              {summaryData.answer && (
                <div className="rounded-lg bg-[#E5EEE7]/55 dark:bg-[#26312A] border border-[#547D68]/25 dark:border-[#8EB79A]/25 p-3.5 space-y-1">
                  <p className="text-[11px] font-semibold text-[#23483C] dark:text-[#A8C9B1]">
                    Answer from Available Content
                  </p>
                  <p className="text-sm text-[#242822] dark:text-[#F1F3EF] leading-relaxed">
                    {summaryData.answer}
                  </p>
                </div>
              )}

              {summaryData.keyTakeaways.length > 0 && (
                <div className="space-y-2">
                  <h3 className="font-serif text-base font-semibold text-[#23483C] dark:text-[#A8C9B1]">
                    Key Takeaways
                  </h3>
                  <ul className="space-y-2">
                    {summaryData.keyTakeaways.map((point, idx) => (
                      <li
                        key={idx}
                        className="rounded-lg border border-[#E5E3DA] dark:border-[#344239] bg-[#FAF8F3] dark:bg-[#26312A] px-3.5 py-2.5 text-sm text-[#242822] dark:text-[#F1F3EF] flex items-start gap-2.5"
                      >
                        <span className="font-mono text-xs text-[#547D68] dark:text-[#8EB79A] pt-0.5 shrink-0">
                          0{idx + 1}
                        </span>
                        <span>{point}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <p className="text-xs text-[#777970] dark:text-[#B0B9B1] border-t border-[#E5E3DA] dark:border-[#344239] pt-3">
                {summaryData.contentNotice}
              </p>
            </div>
          ) : explainData ? (
            <div
              dir={langConfig.rtl ? 'rtl' : 'ltr'}
              className="bg-white dark:bg-[#1D2520] border border-[#E5E3DA] dark:border-[#344239] rounded-xl p-5 space-y-4"
            >
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-[11px] font-semibold tracking-wide text-[#547D68] dark:text-[#8EB79A]">
                  {explainData.label}
                </span>
                <span className="text-[11px] font-medium text-[#23483C] dark:text-[#A8C9B1]">
                  {explainData.language} · {explainData.level} Level
                </span>
              </div>

              <h3 className="font-serif text-lg sm:text-xl font-semibold text-[#242822] dark:text-[#F1F3EF]">
                {explainData.headline}
              </h3>

              <p className="text-sm sm:text-base leading-relaxed text-[#242822] dark:text-[#F1F3EF]">
                {explainData.explanation}
              </p>

              {explainData.analogy && (
                <div className="rounded-lg bg-[#E5EEE7]/55 dark:bg-[#26312A] border border-[#547D68]/25 dark:border-[#8EB79A]/25 p-3.5 text-sm text-[#23483C] dark:text-[#A8C9B1]">
                  <span className="font-semibold">Intuition: </span>
                  {explainData.analogy}
                </div>
              )}

              {explainData.keyPoints.length > 0 && (
                <div className="space-y-2">
                  <h4 className="font-serif text-sm font-semibold text-[#23483C] dark:text-[#A8C9B1]">
                    Key Concepts
                  </h4>
                  <ul className="space-y-2">
                    {explainData.keyPoints.map((point, idx) => (
                      <li
                        key={idx}
                        className="rounded-lg border border-[#E5E3DA] dark:border-[#344239] bg-[#FAF8F3] dark:bg-[#26312A] px-3.5 py-2.5 text-sm text-[#242822] dark:text-[#F1F3EF] flex items-start gap-2.5"
                      >
                        <span className="font-mono text-xs text-[#547D68] dark:text-[#8EB79A] pt-0.5 shrink-0">
                          0{idx + 1}
                        </span>
                        <span>{point}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {explainData.contentNotice && (
                <p className="text-xs text-[#777970] dark:text-[#B0B9B1] border-t border-[#E5E3DA] dark:border-[#344239] pt-3">
                  {explainData.contentNotice}
                </p>
              )}
            </div>
          ) : null}

          {/* Listen Integration Controls + Voice Language Status */}
          {currentBriefing && !isLoading && !error && (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={handlePlayBriefing}
                  className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-lg bg-[#23483C] dark:bg-[#A8C9B1] text-white dark:text-[#141916] text-xs sm:text-sm font-medium hover:bg-[#1B382F] dark:hover:bg-[#8EB79A] transition-colors whitespace-nowrap"
                >
                  {isThisPlaying ? (
                    <>
                      <Pause className="w-4 h-4" aria-hidden="true" />
                      <span>Pause audio</span>
                    </>
                  ) : isThisPaused ? (
                    <>
                      <Play className="w-4 h-4" aria-hidden="true" />
                      <span>Resume audio</span>
                    </>
                  ) : (
                    <>
                      <Headphones className="w-4 h-4" aria-hidden="true" />
                      <span>Listen aloud</span>
                    </>
                  )}
                </button>

                {(isThisPlaying || isThisPaused) && (
                  <button
                    type="button"
                    onClick={stopAudio}
                    className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-lg border border-[#E5E3DA] dark:border-[#344239] bg-white dark:bg-[#1D2520] text-xs font-medium text-[#242822] dark:text-[#F1F3EF] hover:border-[#547D68] dark:hover:border-[#8EB79A] transition-colors"
                  >
                    <Square className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Stop</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleQueueBriefing}
                  className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-lg border border-[#E5E3DA] dark:border-[#344239] bg-white dark:bg-[#1D2520] text-xs font-medium text-[#242822] dark:text-[#F1F3EF] hover:border-[#547D68] dark:hover:border-[#8EB79A] transition-colors whitespace-nowrap"
                >
                  <ListPlus className="w-4 h-4 text-[#547D68] dark:text-[#8EB79A]" aria-hidden="true" />
                  <span>Add to Listen Queue</span>
                </button>

                <button
                  type="button"
                  onClick={handleOpenInListen}
                  className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-lg bg-[#E5EEE7] dark:bg-[#26312A] text-xs font-medium text-[#23483C] dark:text-[#A8C9B1] hover:bg-[#D7E6DB] dark:hover:bg-[#344239] transition-colors whitespace-nowrap"
                >
                  <span>Open in Listen (Voice &amp; Speed)</span>
                </button>
              </div>

              {ttsState.supported ? (
                <p className="text-[11px] text-[#777970] dark:text-[#B0B9B1]">
                  {matchingTtsVoice
                    ? `Matched browser voice for ${language}: ${matchingTtsVoice.name} (${matchingTtsVoice.lang}).`
                    : `No dedicated ${language} voice was found in this browser; speech playback will fall back to your browser's default voice.`}
                </p>
              ) : (
                <p className="text-[11px] text-[#777970] dark:text-[#B0B9B1]">
                  Browser speech synthesis is unavailable in this environment.
                </p>
              )}
            </div>
          )}

          {/* Follow-up Question Form & Suggestions */}
          {(topicInput.trim() || isResourceAttached) && (
            <div className="border-t border-[#E5E3DA] dark:border-[#344239] pt-4 space-y-3">
              <form onSubmit={handleQuestionSubmit} className="flex flex-col sm:flex-row gap-2">
                <label htmlFor="ai-followup-input" className="sr-only">
                  Ask a follow-up question
                </label>
                <input
                  id="ai-followup-input"
                  type="text"
                  value={questionInput}
                  onChange={(e) => setQuestionInput(e.target.value)}
                  placeholder="Ask a follow-up (English, Malayalam-English, Hindi-English)..."
                  className="flex-1 min-h-[44px] px-3.5 py-2 rounded-lg bg-white dark:bg-[#1D2520] border border-[#E5E3DA] dark:border-[#344239] text-sm text-[#242822] dark:text-[#F1F3EF] placeholder:text-[#777970] dark:placeholder:text-[#B0B9B1] focus:outline-none focus:border-[#547D68] dark:focus:border-[#8EB79A]"
                />
                <button
                  type="submit"
                  disabled={!questionInput.trim() || isLoading}
                  className="min-h-[44px] px-4 py-2 rounded-lg bg-[#23483C] dark:bg-[#A8C9B1] text-white dark:text-[#141916] text-xs font-medium hover:bg-[#1B382F] dark:hover:bg-[#8EB79A] transition-colors inline-flex items-center justify-center gap-1.5 disabled:opacity-50 shrink-0"
                >
                  <Send className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Ask</span>
                </button>
              </form>

              {activeResult && activeResult.suggestedFollowUps.length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] text-[#777970] dark:text-[#B0B9B1]">Follow-ups:</span>
                  {activeResult.suggestedFollowUps.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => handleFollowUpClick(prompt)}
                      className="min-h-[34px] px-2.5 py-1 rounded-lg bg-white dark:bg-[#1D2520] border border-[#E5E3DA] dark:border-[#344239] text-[11px] text-[#23483C] dark:text-[#A8C9B1] hover:border-[#547D68] dark:hover:border-[#8EB79A] transition-colors text-left"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
