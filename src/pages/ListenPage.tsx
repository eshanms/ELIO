import {
  AlertCircle,
  Clock,
  ExternalLink,
  ListMusic,
  Pause,
  Play,
  SkipForward,
  Square,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useEffect, useMemo } from 'react';
import { useElio } from '../context/ElioContext.tsx';
import { DEMO_AUDIO_BRIEFINGS } from '../data/demoData.ts';
import { TTS_RATES, type TtsPlaybackStatus, type TtsRate } from '../services/audio/ttsService.ts';

function formatStatusLabel(status: TtsPlaybackStatus): string {
  switch (status) {
    case 'speaking':
      return 'Speaking';
    case 'paused':
      return 'Paused';
    case 'ended':
      return 'Completed';
    case 'error':
      return 'Playback issue';
    case 'unsupported':
      return 'Speech unavailable';
    default:
      return 'Ready';
  }
}

export function ListenPage() {
  const {
    activeAudio,
    audioQueue,
    ttsState,
    isPlayingAudio,
    isPausedAudio,
    playbackRate,
    listeningHistory,
    selectAudio,
    removeFromQueue,
    clearAudioQueue,
    playNextInQueue,
    playAudio,
    pauseAudio,
    resumeAudio,
    stopAudio,
    setTtsRate,
    setTtsVoice,
    setTtsLanguage,
  } = useElio();

  // Cancel speech cleanly when leaving the Listen page
  useEffect(() => {
    return () => {
      stopAudio();
    };
  }, [stopAudio]);

  const dailyBriefing = DEMO_AUDIO_BRIEFINGS[0];
  const recommendations = DEMO_AUDIO_BRIEFINGS.slice(1);

  const availableLanguages = useMemo(() => {
    const langs = new Set<string>();
    for (const v of ttsState.voices) {
      if (v.lang) langs.add(v.lang);
    }
    return Array.from(langs).sort((a, b) => a.localeCompare(b));
  }, [ttsState.voices]);

  const filteredVoices = useMemo(() => {
    if (ttsState.selectedLang === 'all') return ttsState.voices;
    return ttsState.voices.filter(
      (v) => v.lang.toLowerCase() === ttsState.selectedLang.toLowerCase()
    );
  }, [ttsState.selectedLang, ttsState.voices]);

  const hasReadableText = Boolean(activeAudio.transcriptPreview && activeAudio.transcriptPreview.trim());
  const canControlSpeech = ttsState.supported && hasReadableText;
  const pct = ttsState.progress.percentage;

  const handlePrimaryPlayPause = () => {
    if (!canControlSpeech) return;
    if (isPlayingAudio) {
      pauseAudio();
    } else if (isPausedAudio) {
      resumeAudio();
    } else {
      playAudio();
    }
  };

  return (
    <div className="space-y-8">
      <section className="space-y-1.5">
        <p className="text-xs font-medium text-[#547D68] dark:text-[#8EB79A]">
          Web Speech Synthesis · Real Browser Voice Playback
        </p>
        <h1 className="font-serif text-3xl font-semibold text-[#242822] dark:text-[#F1F3EF]">
          Listen &amp; Learn
        </h1>
        <p className="text-sm text-[#777970] dark:text-[#B0B9B1] max-w-2xl leading-relaxed">
          Listen to Wikipedia topic summaries, article excerpts, news briefings, and study
          guides using your browser&apos;s native speech voices—no API keys required.
        </p>
      </section>

      {!ttsState.supported && (
        <div
          role="alert"
          className="bg-[#FDF4E7] dark:bg-[#26312A] border border-[#E9B965] dark:border-[#E9B965]/40 rounded-xl p-4 flex items-start gap-3 text-sm text-[#242822] dark:text-[#F1F3EF]"
        >
          <VolumeX className="w-5 h-5 text-[#9A5B13] dark:text-[#E9B965] shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <p className="font-semibold text-[#242822] dark:text-[#F1F3EF]">
              Native speech synthesis is unavailable in this browser
            </p>
            <p className="text-xs text-[#777970] dark:text-[#B0B9B1] mt-1 leading-relaxed">
              Your current browser or environment does not support the Web Speech API
              (`window.speechSynthesis`). Full readable summaries and source links remain
              accessible below.
            </p>
          </div>
        </div>
      )}

      {/* Active TTS Player */}
      <section
        aria-label="Active speech playback controller"
        className="bg-[#23483C] text-white rounded-2xl p-6 sm:p-8 space-y-6"
      >
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#E5EEE7]">
              <span className="font-semibold text-[#E9B965]">{activeAudio.kind}</span>
              <span aria-hidden="true">·</span>
              <span>{activeAudio.topic}</span>
              <span aria-hidden="true">·</span>
              <span>
                {activeAudio.spokenTextKind ??
                  (activeAudio.isDemo ? 'Sample Briefing' : 'Knowledge Summary')}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono">{formatStatusLabel(ttsState.status)}</span>
            </div>
            <h2 className="font-serif text-2xl sm:text-3xl font-semibold leading-snug">
              {activeAudio.title}
            </h2>
            <p className="text-sm text-[#E5EEE7]/90 leading-relaxed">
              {activeAudio.subtitle}
            </p>
          </div>

          {activeAudio.id !== dailyBriefing.id && (
            <button
              type="button"
              onClick={() => selectAudio(dailyBriefing, false)}
              className="min-h-[44px] px-3.5 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-medium text-white transition-colors whitespace-nowrap shrink-0 self-start"
            >
              Switch to Daily Briefing
            </button>
          )}
        </div>

        {/* Real Boundary Progress */}
        <div className="space-y-2">
          <div
            role="progressbar"
            aria-label="Speech playback progress"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={pct ?? undefined}
            className="w-full h-2 rounded-lg bg-white/15 overflow-hidden"
          >
            {pct !== null ? (
              <div
                className="h-full bg-[#E9B965] transition-all duration-150"
                style={{ width: `${pct}%` }}
              />
            ) : isPlayingAudio ? (
              <div className="h-full w-1/3 bg-[#E9B965]/85 animate-pulse" />
            ) : null}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono tabular-nums text-[#E5EEE7]/85">
            <span>
              {pct !== null
                ? `${pct}% spoken`
                : isPlayingAudio
                  ? ttsState.progress.totalChunks > 1
                    ? `Speaking section ${ttsState.progress.chunkIndex + 1} of ${ttsState.progress.totalChunks}`
                    : 'Speaking...'
                  : isPausedAudio
                    ? 'Paused'
                    : ttsState.status === 'ended'
                      ? 'Finished'
                      : 'Ready to speak'}
            </span>
            <span>
              {hasReadableText
                ? `${activeAudio.transcriptPreview.length} chars · ${activeAudio.durationLabel}`
                : 'No readable text'}
            </span>
          </div>
        </div>

        {/* Currently spoken sentence snippet */}
        {ttsState.progress.currentSnippet && (isPlayingAudio || isPausedAudio) && (
          <div className="bg-white/10 border border-white/15 rounded-xl px-4 py-3 text-xs text-[#FAF8F3] leading-relaxed">
            <span className="font-semibold text-[#E9B965] mr-1.5">Now speaking:</span>
            <span>&ldquo;{ttsState.progress.currentSnippet}&rdquo;</span>
          </div>
        )}

        {/* Primary Playback Controls */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={!canControlSpeech}
              onClick={handlePrimaryPlayPause}
              className="min-h-[48px] px-5 py-2.5 rounded-xl bg-[#E9B965] text-[#242822] text-sm font-semibold hover:bg-[#DFAB50] transition-colors inline-flex items-center gap-2 whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isPlayingAudio ? (
                <>
                  <Pause className="w-4 h-4" aria-hidden="true" />
                  <span>Pause</span>
                </>
              ) : isPausedAudio ? (
                <>
                  <Play className="w-4 h-4" aria-hidden="true" />
                  <span>Resume</span>
                </>
              ) : (
                <>
                  <Play className="w-4 h-4" aria-hidden="true" />
                  <span>Play</span>
                </>
              )}
            </button>

            <button
              type="button"
              disabled={!ttsState.supported || (ttsState.status === 'idle' && pct === null)}
              onClick={stopAudio}
              aria-label="Stop speech playback"
              className="min-h-[44px] px-3.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Square className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Stop</span>
            </button>
          </div>

          <div className="inline-flex items-center gap-2 text-xs text-[#E5EEE7]/85">
            <Volume2 className="w-4 h-4 text-[#E9B965] shrink-0" aria-hidden="true" />
            <span>
              {ttsState.selectedVoiceURI
                ? ttsState.voices.find((v) => v.voiceURI === ttsState.selectedVoiceURI)?.name ??
                  'Browser default voice'
                : 'Browser default voice'}
            </span>
          </div>
        </div>

        {/* Voice, Language & Speed Settings */}
        {ttsState.supported && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-4 border-t border-white/15">
            <label className="block space-y-1">
              <span className="text-[11px] font-medium text-[#E5EEE7]/80">Playback speed</span>
              <select
                value={playbackRate}
                onChange={(e) => setTtsRate(Number(e.target.value) as TtsRate)}
                aria-label="Playback speed"
                className="w-full min-h-[42px] px-3 rounded-lg bg-white/10 border border-white/20 text-xs font-mono text-white focus:outline-none focus:border-[#E9B965]"
              >
                {TTS_RATES.map((rate) => (
                  <option key={rate} value={rate} className="text-[#242822] bg-white">
                    {rate % 1 === 0 ? `${rate}.0` : String(rate)}x
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1">
              <span className="text-[11px] font-medium text-[#E5EEE7]/80">Language</span>
              <select
                value={ttsState.selectedLang}
                onChange={(e) => setTtsLanguage(e.target.value)}
                aria-label="Speech language"
                disabled={availableLanguages.length === 0}
                className="w-full min-h-[42px] px-3 rounded-lg bg-white/10 border border-white/20 text-xs text-white focus:outline-none focus:border-[#E9B965] disabled:opacity-60"
              >
                <option value="all" className="text-[#242822] bg-white">
                  {availableLanguages.length > 0 ? 'All available languages' : 'Browser default'}
                </option>
                {availableLanguages.map((lang) => (
                  <option key={lang} value={lang} className="text-[#242822] bg-white">
                    {lang}
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1">
              <span className="text-[11px] font-medium text-[#E5EEE7]/80">Voice</span>
              <select
                value={ttsState.selectedVoiceURI ?? ''}
                onChange={(e) => setTtsVoice(e.target.value || null)}
                aria-label="Speech voice"
                className="w-full min-h-[42px] px-3 rounded-lg bg-white/10 border border-white/20 text-xs text-white focus:outline-none focus:border-[#E9B965]"
              >
                <option value="" className="text-[#242822] bg-white">
                  {filteredVoices.length > 0
                    ? 'Browser default voice'
                    : 'Waiting for browser voices...'}
                </option>
                {filteredVoices.map((voice) => (
                  <option
                    key={voice.voiceURI}
                    value={voice.voiceURI}
                    className="text-[#242822] bg-white"
                  >
                    {voice.name} ({voice.lang}){voice.default ? ' · Default' : ''}
                  </option>
                ))}
              </select>
            </label>
          </div>
        )}

        {ttsState.pendingSettingsNote && (
          <p className="text-xs text-[#E9B965]">{ttsState.pendingSettingsNote}</p>
        )}

        {ttsState.errorMessage && ttsState.supported && (
          <div
            role="alert"
            className="rounded-xl bg-[#FDF4E7] text-[#9A5B13] px-4 py-3 text-xs flex items-center gap-2"
          >
            <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{ttsState.errorMessage}</span>
          </div>
        )}

        {/* Transparent Spoken Text Panel */}
        <div className="pt-4 border-t border-white/15 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-medium text-[#E9B965]">
              {activeAudio.spokenTextKind?.startsWith('Reading ')
                ? activeAudio.spokenTextKind
                : `Reading: ${activeAudio.spokenTextKind ?? (activeAudio.isDemo ? 'Sample Briefing' : 'Summary')}`}
            </p>
            {activeAudio.sourceUrl && (
              <a
                href={activeAudio.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs text-[#E5EEE7] hover:underline"
              >
                <span>Source: {activeAudio.sourceName ?? 'Wikipedia'}</span>
                <ExternalLink className="w-3 h-3" aria-hidden="true" />
              </a>
            )}
          </div>
          {hasReadableText ? (
            <p className="text-sm text-[#E5EEE7]/95 leading-relaxed">
              &ldquo;{activeAudio.transcriptPreview}&rdquo;
            </p>
          ) : (
            <p className="text-sm text-[#E5EEE7]/80">
              No readable summary or excerpt is available for this entry.
            </p>
          )}
        </div>
      </section>

      {/* Up Next Listen Queue */}
      {audioQueue.length > 0 && (
        <section
          aria-labelledby="listen-queue-heading"
          className="bg-white dark:bg-[#1D2520] border border-[#E5E3DA] dark:border-[#344239] rounded-xl p-5 sm:p-6 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E3DA] dark:border-[#344239] pb-3">
            <div className="flex items-center gap-2">
              <ListMusic className="w-4 h-4 text-[#547D68] dark:text-[#8EB79A]" aria-hidden="true" />
              <h2
                id="listen-queue-heading"
                className="font-serif text-lg font-semibold text-[#242822] dark:text-[#F1F3EF]"
              >
                Up Next in Listen Queue
              </h2>
              <span className="text-xs font-mono tabular-nums text-[#777970] dark:text-[#B0B9B1]">
                ({audioQueue.length})
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={!ttsState.supported}
                onClick={playNextInQueue}
                className="min-h-[40px] px-3 py-1.5 rounded-lg bg-[#23483C] dark:bg-[#A8C9B1] text-white dark:text-[#141916] text-xs font-medium hover:bg-[#1B382F] dark:hover:bg-[#8EB79A] transition-colors inline-flex items-center gap-1.5 disabled:opacity-50"
              >
                <SkipForward className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Play next</span>
              </button>
              <button
                type="button"
                onClick={clearAudioQueue}
                className="min-h-[40px] px-3 py-1.5 rounded-lg border border-[#E5E3DA] dark:border-[#344239] text-xs font-medium text-[#777970] dark:text-[#B0B9B1] hover:text-[#242822] dark:hover:text-[#F1F3EF] hover:border-[#547D68] dark:hover:border-[#8EB79A] transition-colors"
              >
                Clear queue
              </button>
            </div>
          </div>

          <ul className="divide-y divide-[#E5E3DA] dark:divide-[#344239]">
            {audioQueue.map((queued, idx) => (
              <li
                key={queued.id}
                className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-xs text-[#547D68] dark:text-[#8EB79A] font-medium truncate">
                    0{idx + 1} · {queued.spokenTextKind ?? queued.kind} · {queued.durationLabel}
                  </p>
                  <p className="font-serif text-base font-semibold text-[#242822] dark:text-[#F1F3EF] truncate">
                    {queued.title}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => removeFromQueue(queued.id)}
                  aria-label={`Remove ${queued.title} from Listen queue`}
                  className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#777970] dark:text-[#B0B9B1] hover:text-[#242822] dark:hover:text-[#F1F3EF] hover:bg-[#FAF8F3] dark:hover:bg-[#26312A] shrink-0"
                >
                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Audio Recommendations & History */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section aria-labelledby="audio-recs-heading" className="lg:col-span-8 space-y-4">
          <h2
            id="audio-recs-heading"
            className="font-serif text-xl sm:text-2xl font-semibold text-[#242822] dark:text-[#F1F3EF]"
          >
            Audio Learning Briefings
          </h2>

          <div className="space-y-3">
            {recommendations.map((track) => {
              const isCurrent = activeAudio.id === track.id;
              const isCurrentPlaying = isCurrent && isPlayingAudio;
              const isCurrentPaused = isCurrent && isPausedAudio;

              return (
                <article
                  key={track.id}
                  className={`bg-white dark:bg-[#1D2520] border rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors ${
                    isCurrent
                      ? 'border-[#23483C] dark:border-[#A8C9B1]'
                      : 'border-[#E5E3DA] dark:border-[#344239] hover:border-[#547D68]/70 dark:hover:border-[#8EB79A]/70'
                  }`}
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#777970] dark:text-[#B0B9B1]">
                      <span className="font-semibold text-[#23483C] dark:text-[#A8C9B1]">{track.kind}</span>
                      <span aria-hidden="true">·</span>
                      <span>{track.topic}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{track.durationLabel}</span>
                    </div>
                    <h3 className="font-serif text-lg font-semibold text-[#242822] dark:text-[#F1F3EF]">
                      {track.title}
                    </h3>
                    <p className="text-sm text-[#777970] dark:text-[#B0B9B1] leading-relaxed">{track.subtitle}</p>
                  </div>

                  <button
                    type="button"
                    disabled={!ttsState.supported}
                    onClick={() => {
                      if (isCurrentPlaying) {
                        pauseAudio();
                      } else if (isCurrentPaused) {
                        resumeAudio();
                      } else {
                        selectAudio(track, true);
                      }
                    }}
                    className={`min-h-[44px] px-4 py-2 rounded-xl text-sm font-medium inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${
                      isCurrentPlaying
                        ? 'bg-[#E5EEE7] dark:bg-[#26312A] text-[#23483C] dark:text-[#A8C9B1]'
                        : 'bg-[#23483C] dark:bg-[#A8C9B1] text-white dark:text-[#141916] hover:bg-[#1B382F] dark:hover:bg-[#8EB79A]'
                    }`}
                  >
                    {isCurrentPlaying ? (
                      <>
                        <Pause className="w-4 h-4" aria-hidden="true" />
                        <span>Pause</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-4 h-4" aria-hidden="true" />
                        <span>{isCurrentPaused ? 'Resume' : 'Listen'}</span>
                      </>
                    )}
                  </button>
                </article>
              );
            })}
          </div>
        </section>

        <aside
          aria-labelledby="listening-history-heading"
          className="lg:col-span-4 bg-white dark:bg-[#1D2520] border border-[#E5E3DA] dark:border-[#344239] rounded-xl p-5 space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <h2
              id="listening-history-heading"
              className="font-serif text-lg font-semibold text-[#242822] dark:text-[#F1F3EF] inline-flex items-center gap-2"
            >
              <Clock className="w-4 h-4 text-[#547D68] dark:text-[#8EB79A]" aria-hidden="true" />
              <span>Listening History</span>
            </h2>
            <span className="text-xs text-[#777970] dark:text-[#B0B9B1]">SQLite log</span>
          </div>

          <ul className="divide-y divide-[#E5E3DA] dark:divide-[#344239]">
            {listeningHistory.map((item) => {
              const matchedTrack = DEMO_AUDIO_BRIEFINGS.find((b) => b.id === item.audioId);
              return (
                <li key={item.audioId} className="py-3 first:pt-0 last:pb-0">
                  <button
                    type="button"
                    disabled={!matchedTrack || !ttsState.supported}
                    onClick={() => matchedTrack && selectAudio(matchedTrack, true)}
                    className="w-full text-left group min-h-[44px] disabled:opacity-75"
                  >
                    <p className="text-sm font-medium text-[#242822] dark:text-[#F1F3EF] group-hover:text-[#23483C] dark:group-hover:text-[#A8C9B1]">
                      {item.title}
                    </p>
                    <p className="mt-1 text-xs text-[#777970] dark:text-[#B0B9B1] font-mono tabular-nums">
                      {item.kind} · {new Date(item.playedAt).toLocaleDateString('en-US', {
                        month: 'short',
                        day: 'numeric',
                      })}
                    </p>
                  </button>
                </li>
              );
            })}
          </ul>
        </aside>
      </div>
    </div>
  );
}
