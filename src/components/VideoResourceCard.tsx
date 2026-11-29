import {
  Bookmark,
  BookmarkCheck,
  ExternalLink,
  Headphones,
  ListPlus,
  Play,
  Video,
} from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useElio } from '../context/ElioContext.tsx';
import type { EducationalVideo } from '../types/elio.ts';
import { videoToAudioBriefing } from '../utils/audioAdapter.ts';
import { formatVideoDate, videoToLearningResource } from '../utils/videoAdapter.ts';

interface VideoResourceCardProps {
  video: EducationalVideo;
  onOpenDetails: (video: EducationalVideo) => void;
}

export function VideoResourceCard({ video, onOpenDetails }: VideoResourceCardProps) {
  const { isSaved, toggleSave, selectAudio, enqueueAudio } = useElio();
  const navigate = useNavigate();
  const [imageFailed, setImageFailed] = useState(false);

  const saved = isSaved(video.id);
  const formattedDate = formatVideoDate(video.publishedAt);
  const hasThumbnail = Boolean(video.thumbnail) && !imageFailed;

  const handleSave = () => {
    const asResource = videoToLearningResource(video);
    void toggleSave(video.id, { kind: 'resource', item: asResource });
  };

  const handleListen = () => {
    const briefing = videoToAudioBriefing(video);
    selectAudio(briefing, true);
    navigate('/listen');
  };

  const handleQueue = () => {
    const briefing = videoToAudioBriefing(video);
    enqueueAudio(briefing);
  };

  return (
    <article className="bg-white dark:bg-[#1D2520] border border-[#E5E3DA] dark:border-[#344239] rounded-xl overflow-hidden flex flex-col justify-between transition-colors hover:border-[#547D68]/70 dark:hover:border-[#8EB79A]/70">
      <div>
        <button
          type="button"
          onClick={() => onOpenDetails(video)}
          aria-label={`Open video details for ${video.title}`}
          className="relative w-full aspect-video bg-[#E5EEE7]/55 dark:bg-[#26312A] border-b border-[#E5E3DA] dark:border-[#344239] overflow-hidden block group text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#23483C] dark:focus-visible:outline-[#A8C9B1]"
        >
          {hasThumbnail ? (
            <img
              src={video.thumbnail}
              alt={video.title}
              referrerPolicy="no-referrer"
              loading="lazy"
              onError={() => setImageFailed(true)}
              className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-[1.02]"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center gap-2 px-4 bg-[#E5EEE7]/70 dark:bg-[#26312A] text-[#23483C] dark:text-[#A8C9B1]">
              <Video className="w-7 h-7 text-[#547D68] dark:text-[#8EB79A]" aria-hidden="true" />
              <span className="text-xs font-medium text-center line-clamp-1">
                {video.sourceLabel} · {video.resourceType}
              </span>
            </div>
          )}

          <div
            className="absolute inset-0 bg-gradient-to-t from-[#242822]/70 via-transparent to-transparent flex items-end justify-between p-3"
            aria-hidden="true"
          >
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-white">
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>{video.embeddable ? 'Watch or inspect' : 'View details'}</span>
            </span>
            {video.duration && (
              <span className="text-xs font-mono tabular-nums text-white bg-[#242822]/80 px-2 py-0.5 rounded">
                {video.duration}
              </span>
            )}
          </div>
        </button>

        <div className="p-5 space-y-2">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#777970] dark:text-[#B0B9B1]">
            <span className="font-semibold text-[#23483C] dark:text-[#A8C9B1]">{video.resourceType}</span>
            <span aria-hidden="true">·</span>
            <span className={video.isLive ? 'text-[#547D68] dark:text-[#8EB79A] font-medium' : 'text-[#777970] dark:text-[#B0B9B1]'}>
              {video.isLive ? video.sourceLabel : 'Curated resource'}
            </span>
            {formattedDate && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">{formattedDate}</span>
              </>
            )}
            {video.duration && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">{video.duration}</span>
              </>
            )}
          </div>

          <h3 className="font-serif text-lg font-semibold leading-snug text-[#242822] dark:text-[#F1F3EF]">
            <button
              type="button"
              onClick={() => onOpenDetails(video)}
              className="text-left hover:text-[#23483C] dark:hover:text-[#A8C9B1] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#23483C] dark:focus-visible:outline-[#A8C9B1]"
            >
              {video.title}
            </button>
          </h3>

          <p className="text-xs font-medium text-[#547D68] dark:text-[#8EB79A] truncate">{video.channelTitle}</p>

          {video.description ? (
            <p className="text-sm leading-relaxed text-[#777970] dark:text-[#B0B9B1] line-clamp-2">
              {video.description}
            </p>
          ) : (
            <p className="text-xs text-[#777970] dark:text-[#B0B9B1]">
              No description provided by source. Open video details to watch or view source link.
            </p>
          )}
        </div>
      </div>

      <div className="px-5 pb-4 pt-3 border-t border-[#E5E3DA]/70 dark:border-[#344239]/70 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => onOpenDetails(video)}
          className="min-h-[40px] text-xs font-medium text-[#23483C] dark:text-[#A8C9B1] hover:underline text-left truncate"
        >
          {video.embeddable ? 'Play & Details' : 'Video Details'}
        </button>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={handleListen}
            aria-label={`Listen to description of ${video.title}`}
            title="Listen to title and description"
            className="min-h-[44px] min-w-[44px] px-2.5 inline-flex items-center justify-center gap-1.5 rounded-lg text-xs font-medium text-[#23483C] dark:text-[#A8C9B1] hover:bg-[#E5EEE7]/60 dark:hover:bg-[#26312A] transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#23483C] dark:focus-visible:outline-[#A8C9B1]"
          >
            <Headphones className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">Listen</span>
          </button>

          <button
            type="button"
            onClick={handleQueue}
            aria-label={`Add ${video.title} to Listen queue`}
            title="Add to Listen Queue"
            className="min-h-[44px] min-w-[44px] px-2.5 inline-flex items-center justify-center rounded-lg text-[#547D68] dark:text-[#8EB79A] hover:text-[#23483C] dark:hover:text-[#A8C9B1] hover:bg-[#FAF8F3] dark:hover:bg-[#26312A] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#23483C] dark:focus-visible:outline-[#A8C9B1]"
          >
            <ListPlus className="w-4 h-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={handleSave}
            aria-label={
              saved ? `Remove ${video.title} from library` : `Save ${video.title} to library`
            }
            aria-pressed={saved}
            className={`min-h-[44px] min-w-[44px] px-2.5 inline-flex items-center justify-center rounded-lg text-xs font-medium transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#23483C] dark:focus-visible:outline-[#A8C9B1] ${
              saved
                ? 'bg-[#E5EEE7] dark:bg-[#26312A] text-[#23483C] dark:text-[#A8C9B1]'
                : 'text-[#777970] dark:text-[#B0B9B1] hover:text-[#23483C] dark:hover:text-[#A8C9B1] hover:bg-[#FAF8F3] dark:hover:bg-[#26312A]'
            }`}
          >
            {saved ? (
              <BookmarkCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
            ) : (
              <Bookmark className="w-4 h-4 shrink-0" aria-hidden="true" />
            )}
          </button>

          <a
            href={video.videoUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Open ${video.title} on ${video.sourceLabel}`}
            className="min-h-[44px] min-w-[44px] px-2.5 inline-flex items-center justify-center rounded-lg text-[#547D68] dark:text-[#8EB79A] hover:text-[#23483C] dark:hover:text-[#A8C9B1] hover:bg-[#FAF8F3] dark:hover:bg-[#26312A] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#23483C] dark:focus-visible:outline-[#A8C9B1]"
          >
            <ExternalLink className="w-4 h-4" aria-hidden="true" />
          </a>
        </div>
      </div>
    </article>
  );
}
