import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  ChevronRight,
  Compass,
  ExternalLink,
  Headphones,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useElio } from '../context/ElioContext.tsx';
import type {
  KnowledgeExploreResponse,
  RelatedKnowledgeTopic,
} from '../types/elio.ts';
import { knowledgeTopicToAiContext } from '../utils/aiContextAdapter.ts';
import { topicToAudioBriefing } from '../utils/audioAdapter.ts';
import { AiContextActionBar } from './AiContextActionBar.tsx';

export { topicToAudioBriefing };

interface KnowledgeTopicModalProps {
  isOpen: boolean;
  trail: string[];
  activeTitle: string | null;
  isLoading: boolean;
  error: string | null;
  data: KnowledgeExploreResponse | null;
  onClose: () => void;
  onSelectTopic: (title: string) => void;
  onNavigateTrail: (index: number) => void;
  onRetry: () => void;
  onSearchResources: (topicTitle: string) => void;
}

export function KnowledgeTopicModal({
  isOpen,
  trail,
  activeTitle,
  isLoading,
  error,
  data,
  onClose,
  onSelectTopic,
  onNavigateTrail,
  onRetry,
  onSearchResources,
}: KnowledgeTopicModalProps) {
  const { selectAudio, showToast } = useElio();
  const navigate = useNavigate();
  const [imageFailed, setImageFailed] = useState(false);

  useEffect(() => {
    setImageFailed(false);
  }, [activeTitle, data?.topic?.imageUrl]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !activeTitle) {
    return null;
  }

  const topic = data?.topic ?? null;
  const related: RelatedKnowledgeTopic[] = data?.related ?? [];
  const showImage = Boolean(topic?.imageUrl) && !imageFailed;

  const handlePrepareListen = () => {
    if (!topic) return;
    const briefing = topicToAudioBriefing(topic);
    selectAudio(briefing, false);
    showToast(`Prepared "${topic.title}" in Listen`, 'success');
  };

  const handleOpenInListen = () => {
    if (!topic) return;
    const briefing = topicToAudioBriefing(topic);
    selectAudio(briefing, true);
    onClose();
    navigate('/listen');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#242822]/45 dark:bg-black/70 backdrop-blur-[2px] p-0 sm:p-6"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`Knowledge topic: ${activeTitle}`}
    >
      <div
        className="w-full sm:max-w-3xl max-h-[90vh] overflow-y-auto bg-[#FAF8F3] dark:bg-[#141916] border border-[#E5E3DA] dark:border-[#344239] rounded-t-2xl sm:rounded-2xl shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Sticky Header & Trail Navigation */}
        <div className="sticky top-0 z-10 bg-[#FAF8F3]/95 dark:bg-[#141916]/95 backdrop-blur-sm border-b border-[#E5E3DA] dark:border-[#344239] px-5 py-3.5 space-y-2">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0">
              {trail.length > 1 && (
                <button
                  type="button"
                  onClick={() => onNavigateTrail(trail.length - 2)}
                  aria-label="Go back to previous topic"
                  className="min-h-[36px] min-w-[36px] px-2 inline-flex items-center justify-center rounded-lg bg-white dark:bg-[#1D2520] border border-[#E5E3DA] dark:border-[#344239] text-xs font-medium text-[#23483C] dark:text-[#A8C9B1] hover:border-[#547D68] dark:hover:border-[#8EB79A] transition-colors shrink-0"
                >
                  <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                </button>
              )}
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#547D68] dark:text-[#8EB79A] truncate">
                <BookOpen className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Wikipedia Knowledge Discovery</span>
              </span>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close topic explorer"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-[#777970] dark:text-[#B0B9B1] hover:text-[#242822] dark:hover:text-[#F1F3EF] hover:bg-white dark:hover:bg-[#1D2520] transition-colors shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {trail.length > 1 && (
            <nav aria-label="Topic exploration trail" className="flex items-center gap-1 overflow-x-auto scrollbar-hide pb-0.5 text-xs">
              {trail.map((step, index) => {
                const isLast = index === trail.length - 1;
                return (
                  <div key={`${step}-${index}`} className="inline-flex items-center gap-1 shrink-0">
                    {index > 0 && (
                      <ChevronRight className="w-3.5 h-3.5 text-[#777970] dark:text-[#B0B9B1]" aria-hidden="true" />
                    )}
                    <button
                      type="button"
                      disabled={isLast}
                      onClick={() => onNavigateTrail(index)}
                      className={`px-2 py-1 rounded-md transition-colors whitespace-nowrap ${
                        isLast
                          ? 'font-semibold text-[#23483C] dark:text-[#A8C9B1] bg-[#E5EEE7]/70 dark:bg-[#26312A] cursor-default'
                          : 'text-[#777970] dark:text-[#B0B9B1] hover:text-[#23483C] dark:hover:text-[#A8C9B1] hover:bg-white dark:hover:bg-[#1D2520]'
                      }`}
                    >
                      {step}
                    </button>
                  </div>
                );
              })}
            </nav>
          )}
        </div>

        {/* Body */}
        <div className="p-5 sm:p-8 space-y-6">
          {isLoading ? (
            <div role="status" aria-label="Loading Wikipedia topic overview" className="space-y-4 animate-pulse">
              <div className="h-7 w-2/3 bg-[#E5EEE7] dark:bg-[#26312A] rounded" />
              <div className="h-4 w-1/3 bg-[#E5E3DA] dark:bg-[#344239] rounded" />
              <div className="bg-white dark:bg-[#1D2520] border border-[#E5E3DA] dark:border-[#344239] rounded-xl p-5 space-y-3">
                <div className="h-4 w-full bg-[#FAF8F3] dark:bg-[#141916] rounded" />
                <div className="h-4 w-11/12 bg-[#FAF8F3] dark:bg-[#141916] rounded" />
                <div className="h-4 w-3/4 bg-[#FAF8F3] dark:bg-[#141916] rounded" />
              </div>
              <span className="sr-only">Loading topic summary and related concepts</span>
            </div>
          ) : data?.mode === 'not_found' ? (
            <div className="bg-white dark:bg-[#1D2520] border border-[#E5E3DA] dark:border-[#344239] rounded-xl p-6 text-center space-y-4">
              <div className="w-11 h-11 rounded-xl bg-[#E5EEE7] dark:bg-[#26312A] text-[#23483C] dark:text-[#A8C9B1] flex items-center justify-center mx-auto">
                <Compass className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="space-y-1.5">
                <h2 className="font-serif text-xl font-semibold text-[#242822] dark:text-[#F1F3EF]">
                  Topic not found on Wikipedia
                </h2>
                <p className="text-sm text-[#777970] dark:text-[#B0B9B1] max-w-md mx-auto leading-relaxed">
                  {data.message ??
                    `No Wikipedia article matched "${activeTitle}". Try searching related keywords in Explore.`}
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-3">
                {trail.length > 1 && (
                  <button
                    type="button"
                    onClick={() => onNavigateTrail(trail.length - 2)}
                    className="min-h-[44px] px-4 py-2 rounded-lg border border-[#E5E3DA] dark:border-[#344239] bg-[#FAF8F3] dark:bg-[#141916] text-sm font-medium text-[#23483C] dark:text-[#A8C9B1] hover:border-[#547D68] dark:hover:border-[#8EB79A] transition-colors"
                  >
                    Back to {trail[trail.length - 2]}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onSearchResources(activeTitle)}
                  className="min-h-[44px] px-4 py-2 rounded-lg bg-[#23483C] dark:bg-[#A8C9B1] text-white dark:text-[#141916] text-sm font-medium hover:bg-[#1B382F] dark:hover:bg-[#8EB79A] transition-colors"
                >
                  Search ELIO resources instead
                </button>
              </div>
            </div>
          ) : error || data?.mode === 'unavailable' || !topic ? (
            <div className="bg-white dark:bg-[#1D2520] border border-[#E5E3DA] dark:border-[#344239] rounded-xl p-6 text-center space-y-4">
              <div className="w-11 h-11 rounded-xl bg-[#FDF4E7] dark:bg-[#26312A] text-[#9A5B13] dark:text-[#E9B965] flex items-center justify-center mx-auto">
                <AlertCircle className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="space-y-1.5">
                <h2 className="font-serif text-xl font-semibold text-[#242822] dark:text-[#F1F3EF]">
                  Wikipedia is temporarily unavailable
                </h2>
                <p className="text-sm text-[#777970] dark:text-[#B0B9B1] max-w-md mx-auto leading-relaxed">
                  {error ??
                    data?.message ??
                    'The request timed out or Wikimedia could not be reached. Your existing ELIO articles and news remain available.'}
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={onRetry}
                  className="min-h-[44px] px-4 py-2 rounded-lg bg-[#23483C] dark:bg-[#A8C9B1] text-white dark:text-[#141916] text-sm font-medium hover:bg-[#1B382F] dark:hover:bg-[#8EB79A] transition-colors inline-flex items-center gap-2"
                >
                  <RefreshCw className="w-4 h-4" aria-hidden="true" />
                  <span>Retry</span>
                </button>
                <button
                  type="button"
                  onClick={() => onSearchResources(activeTitle)}
                  className="min-h-[44px] px-4 py-2 rounded-lg border border-[#E5E3DA] dark:border-[#344239] text-sm font-medium text-[#23483C] dark:text-[#A8C9B1] hover:border-[#547D68] dark:hover:border-[#8EB79A] transition-colors"
                >
                  Search RSS &amp; Articles
                </button>
              </div>
            </div>
          ) : (
            <>
              {showImage && (
                <div className="rounded-xl overflow-hidden border border-[#E5E3DA] dark:border-[#344239] max-h-64 bg-[#E5EEE7]/40 dark:bg-[#26312A]">
                  <img
                    src={topic.imageUrl}
                    alt={topic.title}
                    referrerPolicy="no-referrer"
                    onError={() => setImageFailed(true)}
                    className="w-full h-full max-h-64 object-cover"
                  />
                </div>
              )}

              <div className="space-y-2">
                <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#242822] dark:text-[#F1F3EF] leading-tight">
                  {topic.title}
                </h2>
                {topic.description && (
                  <p className="text-sm font-medium text-[#547D68] dark:text-[#8EB79A]">{topic.description}</p>
                )}
                <p className="text-xs text-[#777970] dark:text-[#B0B9B1]">
                  Source: {topic.source} · English encyclopedia overview
                  {topic.lastModified
                    ? ` · Updated ${new Date(topic.lastModified).toLocaleDateString('en-US', {
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                        timeZone: 'UTC',
                      })}`
                    : ''}
                </p>
              </div>

              <div className="bg-white dark:bg-[#1D2520] border border-[#E5E3DA] dark:border-[#344239] rounded-xl p-5 sm:p-6 space-y-4">
                <p className="text-xs font-semibold tracking-wide text-[#547D68] dark:text-[#8EB79A]">
                  Topic Summary
                </p>
                {topic.summary ? (
                  <p className="text-base leading-relaxed text-[#242822] dark:text-[#F1F3EF]">{topic.summary}</p>
                ) : (
                  <p className="text-sm leading-relaxed text-[#777970] dark:text-[#B0B9B1]">
                    No introductory summary excerpt was provided by Wikipedia for this page. You
                    can open the full Wikipedia entry below.
                  </p>
                )}

                <div className="pt-2 flex flex-wrap items-center gap-2.5">
                  {topic.url && (
                    <a
                      href={topic.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-lg bg-[#23483C] dark:bg-[#A8C9B1] text-white dark:text-[#141916] text-sm font-medium hover:bg-[#1B382F] dark:hover:bg-[#8EB79A] transition-colors"
                    >
                      <span>Read more on Wikipedia</span>
                      <ExternalLink className="w-4 h-4" aria-hidden="true" />
                    </a>
                  )}

                  <button
                    type="button"
                    onClick={handleOpenInListen}
                    className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-lg bg-[#E5EEE7] dark:bg-[#26312A] text-[#23483C] dark:text-[#A8C9B1] text-sm font-medium hover:bg-[#D7E6DB] dark:hover:bg-[#344239] transition-colors"
                  >
                    <Headphones className="w-4 h-4" aria-hidden="true" />
                    <span>Open in Listen</span>
                  </button>

                  <button
                    type="button"
                    onClick={handlePrepareListen}
                    className="inline-flex items-center gap-2 min-h-[44px] px-3.5 py-2 rounded-lg border border-[#E5E3DA] dark:border-[#344239] bg-[#FAF8F3] dark:bg-[#141916] text-xs font-medium text-[#242822] dark:text-[#F1F3EF] hover:border-[#547D68] dark:hover:border-[#8EB79A] transition-colors"
                  >
                    <span>Queue Audio Text</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onSearchResources(topic.title)}
                    className="inline-flex items-center gap-2 min-h-[44px] px-3.5 py-2 rounded-lg border border-[#E5E3DA] dark:border-[#344239] bg-white dark:bg-[#1D2520] text-xs font-medium text-[#23483C] dark:text-[#A8C9B1] hover:border-[#547D68] dark:hover:border-[#8EB79A] transition-colors"
                  >
                    <Search className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Find articles on this</span>
                  </button>
                </div>
              </div>

              <AiContextActionBar
                topic={topic.title}
                resource={knowledgeTopicToAiContext(topic)}
              />

              {/* Related Topics */}
              <div className="space-y-3 pt-2">
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="font-serif text-lg font-semibold text-[#242822] dark:text-[#F1F3EF]">
                    Related Concepts to Explore Next
                  </h3>
                  <span className="text-xs text-[#777970] dark:text-[#B0B9B1]">
                    {related.length > 0 ? 'Click any topic to continue trail' : ''}
                  </span>
                </div>

                {related.length === 0 ? (
                  <p className="text-sm text-[#777970] dark:text-[#B0B9B1] bg-white dark:bg-[#1D2520] border border-[#E5E3DA] dark:border-[#344239] rounded-xl p-4">
                    No direct related topics were returned for this entry. Try searching a broader
                    concept in Explore.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {related.map((rel) => (
                      <button
                        key={rel.title}
                        type="button"
                        onClick={() => onSelectTopic(rel.title)}
                        className="group text-left bg-white dark:bg-[#1D2520] border border-[#E5E3DA] dark:border-[#344239] hover:border-[#547D68] dark:hover:border-[#8EB79A] rounded-xl p-3.5 flex items-center justify-between gap-3 min-h-[56px] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#23483C]"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[#242822] dark:text-[#F1F3EF] group-hover:text-[#23483C] dark:group-hover:text-[#A8C9B1] truncate">
                            {rel.title}
                          </p>
                          {rel.description && (
                            <p className="mt-0.5 text-xs text-[#777970] dark:text-[#B0B9B1] line-clamp-1">
                              {rel.description}
                            </p>
                          )}
                        </div>
                        <ArrowRight
                          className="w-4 h-4 text-[#547D68] dark:text-[#8EB79A] group-hover:translate-x-0.5 transition-transform shrink-0"
                          aria-hidden="true"
                        />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
