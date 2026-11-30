import {
  ArrowLeft,
  BookOpen,
  Bookmark,
  Compass,
  ExternalLink,
  FileText,
  GraduationCap,
  History,
  ListMusic,
  MessageSquareText,
  Mic,
  MicOff,
  Newspaper,
  Pause,
  Play,
  RotateCcw,
  Send,
  Sparkles,
  Square,
  Trash2,
  Video,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useElio } from '../context/ElioContext.tsx';
import { useVoiceConversation } from '../hooks/useVoiceConversation.ts';
import { TTS_RATES, type TtsRate } from '../services/audio/ttsService.ts';
import {
  VOICE_LANGUAGE_CHOICES,
  getVoiceStatusLabel,
  type VoiceLanguageSelectionId,
} from '../services/voice/voiceController.ts';
import { bookToLearningResource } from '../utils/bookAdapter.ts';
import { videoToLearningResource } from '../utils/videoAdapter.ts';

interface VoiceModeProps {
  initialTopic?: string;
  onExit?: () => void;
}

export function VoiceMode({ initialTopic, onExit }: VoiceModeProps) {
  const navigate = useNavigate();
  const { toggleSave, isSaved } = useElio();
  const {
    status,
    statusMessage,
    liveTranscript,
    topic,
    languageChoice,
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
    sttSupported,
    ttsSupported,
    playbackRate,
    previousSession,
    bookmarks,
    discoveredResources,
    lastVoiceSearch,
    selectedVoiceResult,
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
  } = useVoiceConversation(initialTopic, onExit);

  const [typedInput, setTypedInput] = useState('');
  const [activeDrawer, setActiveDrawer] = useState<'none' | 'transcript' | 'bookmarks' | 'resources'>(
    'none'
  );

  const handleExit = () => {
    endConversation();
    if (onExit) {
      onExit();
    } else {
      navigate('/');
    }
  };

  const handlePrimaryOrbAction = () => {
    if (status === 'speaking') {
      interruptAndListen();
    } else if (status === 'paused') {
      resumeConversation();
    } else if (status === 'listening' || status === 'user_speaking') {
      pauseConversation();
    } else {
      startListening();
    }
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = typedInput.trim();
    if (!cleaned) return;
    setTypedInput('');
    void submitUtterance(cleaned);
  };

  const isOrbActive =
    status === 'listening' ||
    status === 'user_speaking' ||
    status === 'speaking' ||
    status === 'processing';

  const orbColors =
    status === 'speaking'
      ? 'from-[#8EB79A] via-[#547D68] to-[#23483C] shadow-[0_0_64px_rgba(142,183,154,0.35)]'
      : status === 'user_speaking'
        ? 'from-[#E9B965] via-[#C69342] to-[#547D68] shadow-[0_0_64px_rgba(233,185,101,0.38)]'
        : status === 'listening'
          ? 'from-[#547D68] via-[#345C4B] to-[#1D352B] shadow-[0_0_52px_rgba(84,125,104,0.34)]'
          : status === 'processing'
            ? 'from-[#E9B965]/80 via-[#547D68] to-[#1E2B25] shadow-[0_0_48px_rgba(233,185,101,0.22)]'
            : status === 'error'
              ? 'from-[#9A5B13] via-[#5A3916] to-[#261D14]'
              : 'from-[#2D3E36] via-[#1C2822] to-[#121917]';

  return (
    <div
      className="h-[100dvh] w-full bg-[#0D1216] text-[#F1F3EF] flex flex-col justify-between overflow-hidden select-none"
      role="region"
      aria-label="ELIO Voice Mode"
    >
      {/* Top Control Header */}
      <header className="shrink-0 border-b border-white/10 bg-[#0D1216]/95 backdrop-blur-md px-3 sm:px-6 py-2.5 flex items-center justify-between gap-2 z-20">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={handleExit}
            aria-label="Exit Voice Mode"
            className="min-h-[44px] min-w-[44px] px-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-medium text-[#F1F3EF] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">Exit Voice</span>
          </button>

          <div className="min-w-0 pl-1">
            <p className="text-[11px] uppercase tracking-wider text-[#8EB79A] font-medium truncate">
              {mode === 'lesson'
                ? `Guided Lesson · Step ${Math.max(1, lessonStep)}/${lessonTotalSteps}`
                : mode === 'quiz'
                  ? 'Voice Quiz Active'
                  : 'ELIO Voice Companion'}
            </p>
            <h1 className="text-sm font-serif font-semibold text-[#F1F3EF] truncate">{topic}</h1>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <select
            aria-label="Voice conversation language"
            value={languageChoice}
            onChange={(e) => changeLanguage(e.target.value as VoiceLanguageSelectionId)}
            className="min-h-[44px] rounded-xl bg-white/5 border border-white/10 px-2.5 text-xs text-[#F1F3EF] focus:outline-none focus:border-[#8EB79A]"
          >
            {VOICE_LANGUAGE_CHOICES.map((opt) => (
              <option key={opt.id} value={opt.id} className="bg-[#141916] text-[#F1F3EF]">
                {opt.label}
              </option>
            ))}
          </select>

          <select
            aria-label="Voice speech rate"
            value={playbackRate}
            onChange={(e) => changeSpeechRate(Number(e.target.value) as TtsRate)}
            className="hidden sm:block min-h-[44px] rounded-xl bg-white/5 border border-white/10 px-2.5 text-xs font-mono text-[#F1F3EF] focus:outline-none focus:border-[#8EB79A]"
          >
            {TTS_RATES.map((rate) => (
              <option key={rate} value={rate} className="bg-[#141916] text-[#F1F3EF]">
                {rate}x
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() =>
              setActiveDrawer((prev) => (prev === 'transcript' ? 'none' : 'transcript'))
            }
            aria-label="Toggle conversation transcript"
            aria-pressed={activeDrawer === 'transcript'}
            className={`min-h-[44px] min-w-[44px] px-2.5 rounded-xl border text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
              activeDrawer === 'transcript'
                ? 'bg-[#8EB79A]/20 border-[#8EB79A] text-[#A8C9B1]'
                : 'bg-white/5 border-white/10 text-[#B0B9B1] hover:text-[#F1F3EF]'
            }`}
          >
            <MessageSquareText className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="hidden md:inline">Transcript</span>
          </button>

          <button
            type="button"
            onClick={() =>
              setActiveDrawer((prev) => (prev === 'bookmarks' ? 'none' : 'bookmarks'))
            }
            aria-label="Toggle audio bookmarks"
            aria-pressed={activeDrawer === 'bookmarks'}
            className={`min-h-[44px] min-w-[44px] px-2.5 rounded-xl border text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
              activeDrawer === 'bookmarks'
                ? 'bg-[#E9B965]/20 border-[#E9B965] text-[#E9B965]'
                : 'bg-white/5 border-white/10 text-[#B0B9B1] hover:text-[#F1F3EF]'
            }`}
          >
            <Bookmark className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="hidden md:inline">Bookmarks ({bookmarks.length})</span>
          </button>
        </div>
      </header>

      {/* Center Ambient Voice Stage */}
      <main className="relative flex-1 min-h-0 flex flex-col items-center justify-center px-4 sm:px-8 py-4 overflow-y-auto">
        <div className="w-full max-w-2xl mx-auto flex flex-col items-center text-center space-y-5">
          {/* Continue yesterday banner if persisted session exists and conversation not yet active */}
          {previousSession && turns.length === 0 && (
            <button
              type="button"
              onClick={continueLastSession}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-[#8EB79A]/30 text-xs sm:text-sm text-[#A8C9B1] inline-flex items-center gap-2 transition-colors"
            >
              <History className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Continue learning &ldquo;{previousSession.topic}&rdquo;</span>
            </button>
          )}

          {/* Reactive Ambient Voice Orb */}
          <div className="relative flex items-center justify-center py-2">
            {isOrbActive && (
              <>
                <span
                  aria-hidden="true"
                  className={`absolute w-44 h-44 sm:w-52 sm:h-52 rounded-full border border-[#8EB79A]/25 ${
                    status === 'speaking' || status === 'user_speaking'
                      ? 'animate-ping'
                      : 'animate-pulse'
                  }`}
                  style={{ animationDuration: status === 'speaking' ? '2.2s' : '2.8s' }}
                />
                <span
                  aria-hidden="true"
                  className="absolute w-36 h-36 sm:w-44 sm:h-44 rounded-full border border-[#E9B965]/20 animate-pulse"
                />
              </>
            )}

            <button
              type="button"
              onClick={handlePrimaryOrbAction}
              aria-label={
                status === 'speaking'
                  ? 'Interrupt ELIO and speak'
                  : status === 'listening'
                    ? 'Pause microphone listening'
                    : 'Start talking to ELIO'
              }
              className={`relative w-32 h-32 sm:w-40 sm:h-40 rounded-full bg-gradient-to-br ${orbColors} border border-white/20 flex flex-col items-center justify-center gap-1.5 transition-all duration-300 hover:scale-[1.03] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#8EB79A]`}
            >
              {status === 'processing' ? (
                <Sparkles className="w-8 h-8 text-[#E9B965] animate-spin" aria-hidden="true" />
              ) : status === 'speaking' ? (
                <Volume2 className="w-8 h-8 text-white" aria-hidden="true" />
              ) : status === 'paused' ? (
                <Play className="w-8 h-8 text-white ml-0.5" aria-hidden="true" />
              ) : status === 'error' ? (
                <MicOff className="w-8 h-8 text-[#E9B965]" aria-hidden="true" />
              ) : (
                <Mic className="w-8 h-8 text-white" aria-hidden="true" />
              )}

              <span className="text-[11px] font-medium tracking-wide text-white/90">
                {status === 'speaking'
                  ? 'Tap to interrupt'
                  : status === 'listening'
                    ? 'Listening'
                    : status === 'paused'
                      ? 'Resume'
                      : status === 'processing'
                        ? 'Thinking'
                        : 'Tap to speak'}
              </span>
            </button>
          </div>

          {/* Voice Equalizer Bars (calm visual rhythm during listening/speaking) */}
          <div className="h-5 flex items-center justify-center gap-1" aria-hidden="true">
            {[0.4, 0.85, 0.6, 1, 0.7, 0.9, 0.45].map((heightRatio, idx) => (
              <span
                key={idx}
                className={`w-1 rounded-full transition-all duration-300 ${
                  status === 'speaking'
                    ? 'bg-[#8EB79A]'
                    : status === 'user_speaking'
                      ? 'bg-[#E9B965]'
                      : status === 'listening'
                        ? 'bg-[#547D68]'
                        : 'bg-white/15'
                }`}
                style={{
                  height:
                    status === 'speaking' || status === 'user_speaking'
                      ? `${Math.round(heightRatio * 20)}px`
                      : status === 'listening'
                        ? `${Math.round(heightRatio * 12)}px`
                        : '4px',
                }}
              />
            ))}
          </div>

          {/* Current Voice State & Spoken Captions */}
          <div className="space-y-2.5 max-w-xl w-full select-text">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#8EB79A]">
              {getVoiceStatusLabel(status)}
            </p>

            {statusMessage && (
              <div
                role="alert"
                className="rounded-xl bg-[#261D14] border border-[#E9B965]/40 px-4 py-2.5 text-xs text-[#F7D79C]"
              >
                {statusMessage}
              </div>
            )}

            {(liveTranscript || lastUserTurn) && (
              <p className="text-xs sm:text-sm text-[#B0B9B1] italic line-clamp-2">
                &ldquo;{liveTranscript || lastUserTurn?.text}&rdquo;
              </p>
            )}

            <div className="rounded-2xl bg-white/[0.04] border border-white/10 px-5 py-4 text-left space-y-2">
              {lastElioTurn ? (
                <p className="text-sm sm:text-base text-[#F1F3EF] leading-relaxed">
                  {lastElioTurn.text}
                </p>
              ) : (
                <p className="text-sm sm:text-base text-[#B0B9B1] leading-relaxed">
                  Ask anything by voice or type below. Try &ldquo;Explain quantum entanglement
                  simply&rdquo;, &ldquo;Teach me spaced repetition step by step&rdquo;, or
                  &ldquo;Quiz me on black holes&rdquo;.
                </p>
              )}

              {quizQuestion && (
                <p className="text-xs text-[#E9B965] pt-1 border-t border-white/10">
                  Quiz check: {quizQuestion}
                </p>
              )}
            </div>

            {(!sttSupported || !ttsSupported) && (
              <p className="text-[11px] text-[#B0B9B1]">
                {!sttSupported
                  ? 'Microphone speech recognition is unavailable in this browser; type or use Wispr Flow below.'
                  : 'Browser audio synthesis is unavailable; responses are shown as captions.'}
              </p>
            )}
          </div>

          {/* Contextual Grounded Search Results (News, Research, Books, Videos, Knowledge) */}
          {lastVoiceSearch && (
            <section
              aria-label="Voice search results"
              className="w-full max-w-2xl text-left space-y-3 rounded-2xl bg-white/[0.04] border border-white/10 p-4 select-text"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2.5">
                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[#8EB79A]">
                    {lastVoiceSearch.category === 'news'
                      ? 'Live News Results'
                      : lastVoiceSearch.category === 'research'
                        ? 'Research & Literature Results'
                        : lastVoiceSearch.category === 'video_search'
                          ? 'Educational Videos'
                          : lastVoiceSearch.category === 'book_search'
                            ? 'Books & Monographs'
                            : 'Live Knowledge Results'}
                  </span>
                  <p className="text-xs text-[#F1F3EF] font-medium mt-0.5">
                    Retrieved for &ldquo;{lastVoiceSearch.query}&rdquo; (
                    {lastVoiceSearch.items.length})
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {lastVoiceSearch.category === 'news' ? (
                    <Link
                      to={`/news?q=${encodeURIComponent(lastVoiceSearch.query)}`}
                      className="min-h-[34px] px-3 rounded-lg bg-white/10 hover:bg-white/15 text-[11px] font-semibold text-[#A8C9B1] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                    >
                      <Newspaper className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Open News Desk</span>
                    </Link>
                  ) : (
                    <Link
                      to={`/explore?q=${encodeURIComponent(lastVoiceSearch.query)}${
                        lastVoiceSearch.category === 'research'
                          ? '&focus=research'
                          : lastVoiceSearch.category === 'video_search'
                            ? '&focus=videos'
                            : lastVoiceSearch.category === 'book_search'
                              ? '&focus=books'
                              : ''
                      }`}
                      className="min-h-[34px] px-3 rounded-lg bg-white/10 hover:bg-white/15 text-[11px] font-semibold text-[#A8C9B1] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                    >
                      <Compass className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Open in Explore</span>
                    </Link>
                  )}
                </div>
              </div>

              {lastVoiceSearch.items.length === 0 ? (
                <p className="text-xs text-[#B0B9B1] leading-relaxed">
                  {lastVoiceSearch.unavailableReason ||
                    'No live results were returned for this query. Try broadening your wording or opening Explore/News.'}
                </p>
              ) : (
                <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
                  {lastVoiceSearch.items.map((item, idx) => {
                    const isSelected = selectedVoiceResult?.id === item.id;
                    const KindIcon =
                      item.kind === 'news'
                        ? Newspaper
                        : item.kind === 'research'
                          ? GraduationCap
                          : item.kind === 'video'
                            ? Video
                            : item.kind === 'book'
                              ? BookOpen
                              : FileText;
                    const kindLabel =
                      item.kind === 'news'
                        ? 'News Report'
                        : item.kind === 'research'
                          ? 'Peer-Reviewed Paper'
                          : item.kind === 'video'
                            ? 'Video'
                            : item.kind === 'book'
                              ? 'Book'
                              : item.kind === 'topic'
                                ? 'Wikipedia'
                                : 'Article';

                    return (
                      <div
                        key={item.id}
                        className={`rounded-xl p-3 border transition-colors space-y-2 ${
                          isSelected
                            ? 'bg-[#26312A]/90 border-[#8EB79A]'
                            : 'bg-white/[0.03] border-white/10 hover:border-white/25'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 space-y-0.5">
                            <p className="text-[11px] text-[#8EB79A] inline-flex items-center gap-1.5 flex-wrap">
                              <span className="font-mono font-semibold text-[#E9B965]">
                                #{idx + 1}
                              </span>
                              <KindIcon className="w-3 h-3 shrink-0" aria-hidden="true" />
                              <span>{kindLabel}</span>
                              <span aria-hidden="true">·</span>
                              <span className="truncate">{item.source}</span>
                              {item.publishedLabel && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span>{item.publishedLabel}</span>
                                </>
                              )}
                            </p>
                            <h3 className="text-xs sm:text-sm font-semibold text-[#F1F3EF] leading-snug">
                              {item.title}
                            </h3>
                            {item.summary && (
                              <p className="text-xs text-[#B0B9B1] line-clamp-2 leading-relaxed">
                                {item.summary}
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 pt-1">
                          <button
                            type="button"
                            onClick={() => readResultAloud(item)}
                            className="min-h-[32px] px-2.5 rounded-lg bg-[#A8C9B1] hover:bg-[#8EB79A] text-[#141916] text-[11px] font-semibold inline-flex items-center gap-1 transition-colors"
                          >
                            <Volume2 className="w-3 h-3" aria-hidden="true" />
                            <span>Read aloud</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => summarizeResultByVoice(item)}
                            className="min-h-[32px] px-2.5 rounded-lg bg-white/10 hover:bg-white/15 text-[#F1F3EF] text-[11px] font-medium transition-colors"
                          >
                            Summarize
                          </button>
                          <button
                            type="button"
                            onClick={() => explainResultSimply(item)}
                            className="min-h-[32px] px-2.5 rounded-lg bg-white/10 hover:bg-white/15 text-[#F1F3EF] text-[11px] font-medium transition-colors"
                          >
                            Simple words
                          </button>
                          <button
                            type="button"
                            onClick={() => openVoiceItem(item)}
                            className="min-h-[32px] px-2.5 rounded-lg bg-white/5 hover:bg-white/15 text-[#A8C9B1] text-[11px] font-medium inline-flex items-center gap-1 transition-colors"
                          >
                            <span>Open</span>
                            <ExternalLink className="w-3 h-3" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {/* Discovered YouTube / Google Books Quick Banner (legacy fallback if no lastVoiceSearch) */}
          {!lastVoiceSearch &&
            discoveredResources &&
            (discoveredResources.videos.length > 0 || discoveredResources.books.length > 0) && (
              <div className="w-full max-w-xl text-left space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-[#8EB79A]">
                    Discovered for &ldquo;{discoveredResources.query}&rdquo;
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setActiveDrawer((prev) => (prev === 'resources' ? 'none' : 'resources'))
                    }
                    className="text-xs text-[#E9B965] hover:underline"
                  >
                    {activeDrawer === 'resources' ? 'Hide cards' : 'Expand all'}
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {discoveredResources.videos.slice(0, 2).map((video) => (
                    <div
                      key={video.id}
                      className="rounded-xl bg-white/[0.05] border border-white/10 p-3 flex items-start justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="text-[11px] text-[#8EB79A] inline-flex items-center gap-1">
                          <Video className="w-3 h-3" aria-hidden="true" />
                          <span>{video.channelTitle}</span>
                        </p>
                        <p className="text-xs font-medium text-[#F1F3EF] line-clamp-2 mt-0.5">
                          {video.title}
                        </p>
                      </div>
                      <a
                        href={video.videoUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Open ${video.title} on YouTube`}
                        className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg bg-white/5 hover:bg-white/15 text-[#A8C9B1] shrink-0"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  ))}
                  {discoveredResources.books.slice(0, 2).map((book) => (
                    <div
                      key={book.id}
                      className="rounded-xl bg-white/[0.05] border border-white/10 p-3 flex items-start justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="text-[11px] text-[#E9B965] inline-flex items-center gap-1">
                          <BookOpen className="w-3 h-3" aria-hidden="true" />
                          <span>{book.authors[0] || 'Google Books'}</span>
                        </p>
                        <p className="text-xs font-medium text-[#F1F3EF] line-clamp-2 mt-0.5">
                          {book.title}
                        </p>
                      </div>
                      <a
                        href={book.previewLink || book.infoLink || '#'}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Open ${book.title} on Google Books`}
                        className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg bg-white/5 hover:bg-white/15 text-[#A8C9B1] shrink-0"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  ))}
                </div>
              </div>
            )}

          {/* Contextual Quick Follow-Up Voice Chips */}
          <div className="flex flex-wrap items-center justify-center gap-2 max-w-xl">
            {suggestedFollowUps.slice(0, 4).map((suggestion) => (
              <button
                key={suggestion}
                type="button"
                onClick={() => void submitUtterance(suggestion)}
                className="min-h-[38px] px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-[#F1F3EF] transition-colors"
              >
                {suggestion}
              </button>
            ))}
          </div>
        </div>

        {/* Collapsible Side / Bottom Drawer (Transcript, Bookmarks, Expanded Resources) */}
        {activeDrawer !== 'none' && (
          <div
            role="dialog"
            aria-label={
              activeDrawer === 'transcript'
                ? 'Voice conversation transcript'
                : activeDrawer === 'bookmarks'
                  ? 'Saved audio bookmarks'
                  : 'Discovered learning resources'
            }
            className="fixed inset-x-3 bottom-36 sm:inset-x-auto sm:right-6 sm:bottom-36 sm:w-96 max-h-[52vh] bg-[#141C22] border border-white/15 rounded-2xl shadow-2xl flex flex-col z-30 overflow-hidden"
          >
            <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
              <span className="text-xs font-semibold text-[#A8C9B1] uppercase tracking-wider">
                {activeDrawer === 'transcript'
                  ? 'Conversation Transcript'
                  : activeDrawer === 'bookmarks'
                    ? 'Audio Bookmarks'
                    : 'Discovered Videos & Books'}
              </span>
              <button
                type="button"
                onClick={() => setActiveDrawer('none')}
                aria-label="Close drawer"
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#B0B9B1] hover:text-white hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 overflow-y-auto space-y-3 text-left select-text">
              {activeDrawer === 'transcript' &&
                (turns.length === 0 ? (
                  <p className="text-xs text-[#B0B9B1]">
                    No turns yet. Start speaking or send a question below.
                  </p>
                ) : (
                  turns.map((turn) => (
                    <div
                      key={turn.id}
                      className={`rounded-xl px-3.5 py-2.5 text-xs leading-relaxed ${
                        turn.role === 'user'
                          ? 'bg-[#26312A] text-[#E5EEE7] ml-6'
                          : 'bg-white/5 text-[#F1F3EF] mr-4 border border-white/10'
                      }`}
                    >
                      <span className="block text-[10px] uppercase tracking-wider text-[#8EB79A] mb-1">
                        {turn.role === 'user' ? 'You' : 'ELIO'}
                      </span>
                      {turn.text}
                    </div>
                  ))
                ))}

              {activeDrawer === 'bookmarks' &&
                (bookmarks.length === 0 ? (
                  <p className="text-xs text-[#B0B9B1]">
                    No voice bookmarks saved yet. Say &ldquo;Bookmark this&rdquo; or tap Bookmark
                    below to save any ELIO insight.
                  </p>
                ) : (
                  bookmarks.map((bm) => (
                    <div
                      key={bm.id}
                      className="rounded-xl bg-white/5 border border-white/10 p-3 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#E9B965] truncate">
                          {bm.topic}
                        </span>
                        <button
                          type="button"
                          onClick={() => void removeBookmark(bm.id)}
                          aria-label={`Remove bookmark for ${bm.topic}`}
                          className="min-h-[32px] min-w-[32px] flex items-center justify-center rounded-lg text-[#B0B9B1] hover:text-white hover:bg-white/10 shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <p className="text-xs text-[#F1F3EF] leading-relaxed">{bm.excerpt}</p>
                    </div>
                  ))
                ))}

              {activeDrawer === 'resources' && discoveredResources && (
                <div className="space-y-3">
                  {discoveredResources.videos.map((v) => {
                    const saved = isSaved(v.id);
                    return (
                      <div
                        key={v.id}
                        className="rounded-xl bg-white/5 border border-white/10 p-3 space-y-2"
                      >
                        <p className="text-xs font-semibold text-[#F1F3EF]">{v.title}</p>
                        <p className="text-[11px] text-[#8EB79A]">Video · {v.channelTitle}</p>
                        <div className="flex items-center gap-2">
                          <a
                            href={v.videoUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xs text-[#A8C9B1] hover:underline inline-flex items-center gap-1"
                          >
                            <span>Watch</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                          <button
                            type="button"
                            onClick={() =>
                              void toggleSave(v.id, {
                                kind: 'resource',
                                item: videoToLearningResource(v),
                              })
                            }
                            className="text-xs text-[#E9B965] hover:underline"
                          >
                            {saved ? 'Saved' : 'Save to Library'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                  {discoveredResources.books.map((b) => {
                    const saved = isSaved(b.id);
                    return (
                      <div
                        key={b.id}
                        className="rounded-xl bg-white/5 border border-white/10 p-3 space-y-2"
                      >
                        <p className="text-xs font-semibold text-[#F1F3EF]">{b.title}</p>
                        <p className="text-[11px] text-[#E9B965]">
                          Book · {b.authors[0] || 'Google Books'}
                        </p>
                        <div className="flex items-center gap-2">
                          {(b.previewLink || b.infoLink) && (
                            <a
                              href={b.previewLink || b.infoLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-xs text-[#A8C9B1] hover:underline inline-flex items-center gap-1"
                            >
                              <span>Preview</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              void toggleSave(b.id, {
                                kind: 'resource',
                                item: bookToLearningResource(b),
                              })
                            }
                            className="text-xs text-[#E9B965] hover:underline"
                          >
                            {saved ? 'Saved' : 'Save to Library'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      {/* Bottom Ergonomic Thumb Dock */}
      <footer className="shrink-0 border-t border-white/10 bg-[#0D1216]/95 backdrop-blur-md px-3 sm:px-6 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] space-y-3 z-20">
        {/* Fallback / Wispr Flow Prompt Input */}
        <form onSubmit={handleFormSubmit} className="max-w-2xl mx-auto flex items-center gap-2">
          <input
            type="text"
            value={typedInput}
            onChange={(e) => setTypedInput(e.target.value)}
            placeholder="Ask ELIO or dictate with Wispr Flow..."
            aria-label="Ask ELIO by text or dictation"
            className="flex-1 min-w-0 min-h-[44px] rounded-xl bg-white/5 border border-white/10 px-3.5 text-sm text-[#F1F3EF] placeholder:text-[#777970] focus:outline-none focus:border-[#8EB79A]"
          />
          <button
            type="submit"
            disabled={!typedInput.trim() || status === 'processing'}
            aria-label="Send prompt to ELIO"
            className="min-h-[44px] min-w-[44px] px-3.5 rounded-xl bg-[#23483C] hover:bg-[#2F5E4E] disabled:opacity-40 text-white inline-flex items-center justify-center transition-colors shrink-0"
          >
            <Send className="w-4 h-4" aria-hidden="true" />
          </button>
        </form>

        {/* Primary One-Handed Voice Controls */}
        <div className="max-w-2xl mx-auto flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handlePrimaryOrbAction}
              className="min-h-[44px] px-4 rounded-xl bg-[#A8C9B1] hover:bg-[#8EB79A] text-[#141916] text-xs font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap"
            >
              {status === 'speaking' ? (
                <>
                  <Mic className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Interrupt</span>
                </>
              ) : status === 'paused' ? (
                <>
                  <Play className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Resume</span>
                </>
              ) : status === 'listening' || status === 'user_speaking' ? (
                <>
                  <Pause className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Listening...</span>
                </>
              ) : (
                <>
                  <Mic className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Speak</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={status === 'paused' ? resumeConversation : pauseConversation}
              aria-label={status === 'paused' ? 'Resume conversation' : 'Pause conversation'}
              className="min-h-[44px] min-w-[44px] px-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-medium text-[#F1F3EF] inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
            >
              {status === 'paused' ? (
                <Play className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Pause className="w-4 h-4" aria-hidden="true" />
              )}
              <span className="hidden sm:inline">{status === 'paused' ? 'Resume' : 'Pause'}</span>
            </button>

            <button
              type="button"
              onClick={endConversation}
              aria-label="Stop current voice output"
              className="min-h-[44px] min-w-[44px] px-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-medium text-[#F1F3EF] inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <Square className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Stop</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={replayLastResponse}
              disabled={!lastElioTurn}
              aria-label="Replay last ELIO response"
              className="min-h-[44px] min-w-[44px] px-2.5 rounded-xl bg-white/5 hover:bg-white/10 disabled:opacity-40 border border-white/10 text-xs text-[#F1F3EF] inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              <span className="hidden sm:inline">Replay</span>
            </button>

            <button
              type="button"
              onClick={toggleMute}
              aria-label={isMuted ? 'Unmute ELIO voice output' : 'Mute ELIO voice output'}
              aria-pressed={isMuted}
              className={`min-h-[44px] min-w-[44px] px-2.5 rounded-xl border text-xs inline-flex items-center justify-center transition-colors ${
                isMuted
                  ? 'bg-[#E9B965]/20 border-[#E9B965] text-[#E9B965]'
                  : 'bg-white/5 border-white/10 text-[#F1F3EF] hover:bg-white/10'
              }`}
            >
              {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => void bookmarkCurrentInsight()}
              aria-label="Bookmark current voice insight"
              className="min-h-[44px] min-w-[44px] px-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-[#F1F3EF] inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <Bookmark className="w-4 h-4 text-[#E9B965]" aria-hidden="true" />
              <span className="hidden md:inline">Bookmark</span>
            </button>

            <button
              type="button"
              onClick={() => setHandsFree((prev) => !prev)}
              aria-pressed={handsFree}
              aria-label="Toggle hands-free continuous listening"
              className={`min-h-[44px] px-3 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                handsFree
                  ? 'bg-[#8EB79A]/20 border-[#8EB79A]/60 text-[#A8C9B1]'
                  : 'bg-white/5 border-white/10 text-[#B0B9B1]'
              }`}
            >
              <ListMusic className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Hands-free</span>
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
