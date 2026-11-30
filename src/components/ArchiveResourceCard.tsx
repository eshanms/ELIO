import {
  Archive,
  Bookmark,
  BookmarkCheck,
  ExternalLink,
  Headphones,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useElio } from '../context/ElioContext.tsx';
import type { ArchiveResource } from '../types/elio.ts';
import { archiveToLearningResource, formatArchiveCreators } from '../utils/archiveAdapter.ts';
import { archiveToAudioBriefing } from '../utils/audioAdapter.ts';

interface ArchiveResourceCardProps {
  item: ArchiveResource;
  onOpenDetails: (item: ArchiveResource) => void;
}

export function ArchiveResourceCard({ item, onOpenDetails }: ArchiveResourceCardProps) {
  const { isSaved, toggleSave, selectAudio } = useElio();
  const navigate = useNavigate();
  const saved = isSaved(item.id);

  const handleSave = () => {
    void toggleSave(item.id, {
      kind: 'resource',
      item: archiveToLearningResource(item),
    });
  };

  const handleListen = () => {
    const briefing = archiveToAudioBriefing(item);
    selectAudio(briefing, true);
    navigate('/listen');
  };

  return (
    <article className="bg-white dark:bg-[#1D2520] border border-[#E5E3DA] dark:border-[#344239] rounded-xl overflow-hidden flex flex-col justify-between transition-colors hover:border-[#547D68]/70 dark:hover:border-[#8EB79A]/70">
      <div className="p-5 space-y-2.5">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#777970] dark:text-[#B0B9B1]">
          <span className="font-semibold text-[#23483C] dark:text-[#A8C9B1] inline-flex items-center gap-1">
            <Archive className="w-3.5 h-3.5 text-[#547D68] dark:text-[#8EB79A]" aria-hidden="true" />
            <span>{item.mediaTypeLabel}</span>
          </span>
          {item.year && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{item.year}</span>
            </>
          )}
          <span aria-hidden="true">·</span>
          <span>
            {item.accessStatus === 'restricted_or_borrow'
              ? 'Borrow / restricted'
              : item.accessStatus === 'open_access'
                ? 'Open license'
                : 'Check item rights'}
          </span>
        </div>

        <h3 className="font-serif text-base font-semibold leading-snug text-[#242822] dark:text-[#F1F3EF]">
          <button
            type="button"
            onClick={() => onOpenDetails(item)}
            className="text-left hover:text-[#23483C] dark:hover:text-[#A8C9B1] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#23483C] dark:focus-visible:outline-[#A8C9B1] line-clamp-2"
          >
            {item.title}
          </button>
        </h3>

        <p className="text-xs text-[#547D68] dark:text-[#8EB79A] font-medium truncate">
          {formatArchiveCreators(item.creators, 2)}
        </p>

        {item.description ? (
          <p className="text-sm leading-relaxed text-[#777970] dark:text-[#B0B9B1] line-clamp-3">
            {item.description}
          </p>
        ) : (
          <p className="text-xs leading-relaxed text-[#777970] dark:text-[#B0B9B1] line-clamp-2">
            {item.rightsNotice}
          </p>
        )}
      </div>

      <div className="px-5 pb-4 pt-3 border-t border-[#E5E3DA]/70 dark:border-[#344239]/70 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs font-medium text-[#242822] dark:text-[#F1F3EF] truncate">Internet Archive</p>
          <p className="text-[11px] font-mono text-[#777970] dark:text-[#B0B9B1] truncate">
            {item.formats.length > 0
              ? item.formats.slice(0, 3).join(', ')
              : `ID: ${item.identifier}`}
          </p>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={handleListen}
            aria-label={`Listen to details for ${item.title}`}
            className="min-h-[44px] min-w-[44px] px-2.5 inline-flex items-center justify-center gap-1.5 rounded-lg text-xs font-medium text-[#23483C] dark:text-[#A8C9B1] hover:bg-[#E5EEE7]/60 dark:hover:bg-[#26312A] transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#23483C] dark:focus-visible:outline-[#A8C9B1]"
          >
            <Headphones className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">Listen</span>
          </button>

          <button
            type="button"
            onClick={handleSave}
            aria-label={
              saved ? `Remove ${item.title} from library` : `Save ${item.title} to library`
            }
            aria-pressed={saved}
            className={`min-h-[44px] min-w-[44px] px-2.5 inline-flex items-center justify-center gap-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#23483C] dark:focus-visible:outline-[#A8C9B1] ${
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
            href={item.itemUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Open ${item.title} on Internet Archive`}
            className="min-h-[44px] min-w-[44px] px-2.5 inline-flex items-center justify-center rounded-lg text-[#547D68] dark:text-[#8EB79A] hover:text-[#23483C] dark:hover:text-[#A8C9B1] hover:bg-[#FAF8F3] dark:hover:bg-[#26312A] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#23483C] dark:focus-visible:outline-[#A8C9B1]"
          >
            <ExternalLink className="w-4 h-4" aria-hidden="true" />
          </a>
        </div>
      </div>
    </article>
  );
}
