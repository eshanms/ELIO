import {
  Bookmark,
  BookmarkCheck,
  ExternalLink,
  FileText,
  FolderPlus,
  Headphones,
  ListPlus,
  Play,
  Video,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useElio } from '../context/ElioContext.tsx';
import type { EducationalVideo, VideoDetailResponse } from '../types/elio.ts';
import { videoToAiContext } from '../utils/aiContextAdapter.ts';
import { videoToAudioBriefing } from '../utils/audioAdapter.ts';
import { formatVideoDate, videoToLearningResource } from '../utils/videoAdapter.ts';
import { AiContextActionBar } from './AiContextActionBar.tsx';

interface VideoDetailModalProps {
  video: EducationalVideo | null;
  onClose: () => void;
  onSelectVideo?: (next: EducationalVideo) => void;
}

export function VideoDetailModal({
  video,
  onClose,
  onSelectVideo,
}: VideoDetailModalProps) {
  const {
    isSaved,
    toggleSave,
    collections,
    addToCollection,
    selectAudio,
    enqueueAudio,
  } = useElio();
  const navigate = useNavigate();

  const [detailData, setDetailData] = useState<VideoDetailResponse | null>(null);
  const [isLoadingDetails, setIsLoadingDetails] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);

  useEffect(() => {
    setImageFailed(false);
    setDetailData(null);
    if (!video) return;

    const controller = new AbortController();
    setIsLoadingDetails(true);
    fetch(`/api/videos/${encodeURIComponent(video.id)}`, { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: VideoDetailResponse | null) => {
        if (!controller.signal.aborted && data) {
          setDetailData(data);
        }
      })
      .catch(() => undefined)
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoadingDetails(false);
        }
      });

    return () => controller.abort();
  }, [video]);

  useEffect(() => {
    if (!video) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [video, onClose]);

  if (!video) {
    return null;
  }

  const activeVideo = detailData?.video ?? video;
  const relatedVideos = detailData?.related ?? [];
  const saved = isSaved(activeVideo.id);
  const asResource = videoToLearningResource(activeVideo);
  const formattedDate = formatVideoDate(activeVideo.publishedAt);
  const canEmbed = Boolean(activeVideo.embeddable && activeVideo.embedUrl);

  const handleListenNow = () => {
    const briefing = videoToAudioBriefing(activeVideo);
    selectAudio(briefing, true);
    onClose();
    navigate('/listen');
  };

  const handleQueueListen = () => {
    const briefing = videoToAudioBriefing(activeVideo);
    enqueueAudio(briefing);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#242822]/45 dark:bg-black/70 backdrop-blur-[2px] p-0 sm:p-6"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={activeVideo.title}
    >
      <div
        className="w-full sm:max-w-3xl max-h-[90vh] overflow-y-auto bg-[#FAF8F3] dark:bg-[#141916] border border-[#E5E3DA] dark:border-[#344239] rounded-t-2xl sm:rounded-2xl shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Sticky Header */}
        <div className="sticky top-0 z-10 bg-[#FAF8F3]/95 dark:bg-[#141916]/95 backdrop-blur-sm border-b border-[#E5E3DA] dark:border-[#344239] px-5 py-3.5 flex items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#777970] dark:text-[#B0B9B1] min-w-0">
            <span className="font-semibold text-[#23483C] dark:text-[#A8C9B1]">{activeVideo.resourceType}</span>
            <span aria-hidden="true">·</span>
            <span className="truncate">Source: {activeVideo.sourceLabel}</span>
            {activeVideo.duration && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">{activeVideo.duration}</span>
              </>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close video details"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-[#777970] dark:text-[#B0B9B1] hover:text-[#242822] dark:hover:text-[#F1F3EF] hover:bg-white dark:hover:bg-[#1D2520] transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 sm:p-8 space-y-6">
          {/* Embedded Player or Graceful External Fallback */}
          {canEmbed ? (
            <div className="rounded-xl overflow-hidden border border-[#E5E3DA] dark:border-[#344239] bg-[#242822] aspect-video">
              <iframe
                src={activeVideo.embedUrl}
                title={activeVideo.title}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                referrerPolicy="strict-origin-when-cross-origin"
                className="w-full h-full border-0"
              />
            </div>
          ) : (
            <div className="rounded-xl overflow-hidden border border-[#E5E3DA] dark:border-[#344239] bg-white dark:bg-[#1D2520]">
              {activeVideo.thumbnail && !imageFailed ? (
                <div className="aspect-video bg-[#E5EEE7]/50 dark:bg-[#26312A] overflow-hidden">
                  <img
                    src={activeVideo.thumbnail}
                    alt={activeVideo.title}
                    referrerPolicy="no-referrer"
                    onError={() => setImageFailed(true)}
                    className="w-full h-full object-cover"
                  />
                </div>
              ) : (
                <div className="h-40 bg-[#E5EEE7]/60 dark:bg-[#26312A] flex flex-col items-center justify-center gap-2 text-[#23483C] dark:text-[#A8C9B1]">
                  <Video className="w-8 h-8 text-[#547D68] dark:text-[#8EB79A]" aria-hidden="true" />
                  <span className="text-xs font-medium">{activeVideo.sourceLabel}</span>
                </div>
              )}
              <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-[#E5E3DA] dark:border-[#344239]">
                <p className="text-xs text-[#777970] dark:text-[#B0B9B1]">
                  {activeVideo.isLive
                    ? 'Embedded playback is restricted for this video. Watch it directly on YouTube.'
                    : 'This curated learning entry opens on YouTube to explore related video lectures.'}
                </p>
                <a
                  href={activeVideo.videoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[44px] px-4 py-2 rounded-lg bg-[#23483C] dark:bg-[#A8C9B1] text-white dark:text-[#141916] text-xs font-medium hover:bg-[#1B382F] dark:hover:bg-[#8EB79A] transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0"
                >
                  <Play className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{activeVideo.isLive ? 'Watch on YouTube' : 'Search on YouTube'}</span>
                  <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                </a>
              </div>
            </div>
          )}

          {/* Title & Channel */}
          <div className="space-y-2">
            <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#242822] dark:text-[#F1F3EF] leading-tight">
              {activeVideo.title}
            </h2>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-[#547D68] dark:text-[#8EB79A]">
              <span className="font-medium">{activeVideo.channelTitle}</span>
              {formattedDate && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums text-xs text-[#777970] dark:text-[#B0B9B1]">
                    Published {formattedDate}
                  </span>
                </>
              )}
              {activeVideo.duration && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums text-xs text-[#777970] dark:text-[#B0B9B1]">
                    Duration {activeVideo.duration}
                  </span>
                </>
              )}
            </div>
          </div>

          {/* Transparent Transcript Notice */}
          <div className="rounded-xl border border-[#E5E3DA] dark:border-[#344239] bg-white dark:bg-[#1D2520] px-4 py-3 text-xs text-[#777970] dark:text-[#B0B9B1] flex items-start gap-2.5 leading-relaxed">
            <FileText className="w-4 h-4 text-[#547D68] dark:text-[#8EB79A] shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="font-semibold text-[#242822] dark:text-[#F1F3EF]">Transcript Unavailable</p>
              <p className="mt-0.5">
                {detailData?.transcriptNotice ??
                  'No transcript is available from the video metadata provider. ELIO does not generate or invent video transcripts, and can read the video title and description aloud.'}
              </p>
            </div>
          </div>

          {/* Description & Listen Actions */}
          <div className="bg-white dark:bg-[#1D2520] border border-[#E5E3DA] dark:border-[#344239] rounded-xl p-5 sm:p-6 space-y-4">
            <p className="text-xs font-semibold tracking-wide text-[#547D68] dark:text-[#8EB79A]">
              Video Description
            </p>
            {activeVideo.description ? (
              <p className="text-base leading-relaxed text-[#242822] dark:text-[#F1F3EF]">
                {activeVideo.description}
              </p>
            ) : (
              <p className="text-sm text-[#777970] dark:text-[#B0B9B1]">
                No description text was supplied by {activeVideo.sourceLabel}.
              </p>
            )}

            <div className="pt-2 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={handleListenNow}
                className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-lg bg-[#23483C] dark:bg-[#A8C9B1] text-white dark:text-[#141916] text-sm font-medium hover:bg-[#1B382F] dark:hover:bg-[#8EB79A] transition-colors whitespace-nowrap"
              >
                <Headphones className="w-4 h-4" aria-hidden="true" />
                <span>Listen to Title &amp; Description</span>
              </button>

              <button
                type="button"
                onClick={handleQueueListen}
                className="inline-flex items-center gap-2 min-h-[44px] px-3.5 py-2 rounded-lg border border-[#E5E3DA] dark:border-[#344239] bg-[#FAF8F3] dark:bg-[#141916] text-xs font-medium text-[#242822] dark:text-[#F1F3EF] hover:border-[#547D68] dark:hover:border-[#8EB79A] transition-colors whitespace-nowrap"
              >
                <ListPlus className="w-4 h-4 text-[#547D68] dark:text-[#8EB79A]" aria-hidden="true" />
                <span>Add to Listen Queue</span>
              </button>

              <a
                href={activeVideo.videoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-lg bg-[#E5EEE7] dark:bg-[#26312A] text-[#23483C] dark:text-[#A8C9B1] text-sm font-medium hover:bg-[#D7E6DB] dark:hover:bg-[#344239] transition-colors whitespace-nowrap"
              >
                <span>{activeVideo.isLive ? 'Open on YouTube' : 'Search Topic on YouTube'}</span>
                <ExternalLink className="w-4 h-4" aria-hidden="true" />
              </a>
            </div>
          </div>

          <AiContextActionBar
            topic={activeVideo.topic ?? activeVideo.title}
            resource={videoToAiContext(activeVideo)}
          />

          {/* Related Videos */}
          {(isLoadingDetails || relatedVideos.length > 0) && (
            <div className="space-y-3">
              <h3 className="font-serif text-base font-semibold text-[#23483C] dark:text-[#A8C9B1]">
                Related Educational Videos
              </h3>
              {isLoadingDetails ? (
                <p className="text-xs text-[#777970] dark:text-[#B0B9B1]">Loading related videos...</p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {relatedVideos.map((rel) => (
                    <button
                      key={rel.id}
                      type="button"
                      onClick={() => onSelectVideo?.(rel)}
                      className="text-left bg-white dark:bg-[#1D2520] border border-[#E5E3DA] dark:border-[#344239] rounded-xl p-3.5 hover:border-[#547D68] dark:hover:border-[#8EB79A] transition-colors space-y-1.5"
                    >
                      <p className="text-[11px] text-[#547D68] dark:text-[#8EB79A] font-medium truncate">
                        {rel.resourceType} · {rel.channelTitle}
                      </p>
                      <p className="font-serif text-sm font-semibold text-[#242822] dark:text-[#F1F3EF] line-clamp-2">
                        {rel.title}
                      </p>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Save & Collection Actions */}
          <div className="pt-4 border-t border-[#E5E3DA] dark:border-[#344239] flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => void toggleSave(activeVideo.id, { kind: 'resource', item: asResource })}
              className={`min-h-[44px] px-4 py-2 rounded-lg text-sm font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap ${
                saved
                  ? 'bg-[#E5EEE7] dark:bg-[#26312A] text-[#23483C] dark:text-[#A8C9B1]'
                  : 'bg-[#23483C] dark:bg-[#A8C9B1] text-white dark:text-[#141916] hover:bg-[#1B382F] dark:hover:bg-[#8EB79A]'
              }`}
            >
              {saved ? (
                <>
                  <BookmarkCheck className="w-4 h-4" aria-hidden="true" />
                  <span>Saved in Library</span>
                </>
              ) : (
                <>
                  <Bookmark className="w-4 h-4" aria-hidden="true" />
                  <span>Save to Library</span>
                </>
              )}
            </button>

            {collections.length > 0 && (
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs text-[#777970] dark:text-[#B0B9B1] inline-flex items-center gap-1">
                  <FolderPlus className="w-3.5 h-3.5" aria-hidden="true" />
                  Add to:
                </span>
                {collections.slice(0, 3).map((col) => {
                  const alreadyIn = col.itemIds.includes(activeVideo.id);
                  return (
                    <button
                      key={col.id}
                      type="button"
                      disabled={alreadyIn}
                      onClick={() => {
                        if (!saved) {
                          void toggleSave(activeVideo.id, {
                            kind: 'resource',
                            item: asResource,
                          });
                        }
                        void addToCollection(col.id, activeVideo.id);
                      }}
                      className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap ${
                        alreadyIn
                          ? 'bg-[#E5EEE7]/70 dark:bg-[#26312A] border-[#547D68]/30 dark:border-[#8EB79A]/30 text-[#23483C] dark:text-[#A8C9B1] cursor-default'
                          : 'bg-white dark:bg-[#1D2520] border-[#E5E3DA] dark:border-[#344239] text-[#242822] dark:text-[#F1F3EF] hover:border-[#547D68] dark:hover:border-[#8EB79A]'
                      }`}
                    >
                      {alreadyIn ? `In ${col.name}` : col.name}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
