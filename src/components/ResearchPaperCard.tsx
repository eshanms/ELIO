import {
  Bookmark,
  BookmarkCheck,
  ExternalLink,
  Headphones,
  Unlock,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useElio } from '../context/ElioContext.tsx';
import type { AcademicResearchPaper } from '../types/elio.ts';
import { researchToAudioBriefing } from '../utils/audioAdapter.ts';
import {
  formatPaperAuthors,
  getMetadataAvailabilityLabel,
  researchPaperToLearningResource,
} from '../utils/researchAdapter.ts';

interface ResearchPaperCardProps {
  paper: AcademicResearchPaper;
  onOpenDetails: (paper: AcademicResearchPaper) => void;
}

export function ResearchPaperCard({ paper, onOpenDetails }: ResearchPaperCardProps) {
  const { isSaved, toggleSave, selectAudio } = useElio();
  const navigate = useNavigate();
  const saved = isSaved(paper.id);
  const externalUrl = paper.openAccessUrl ?? paper.url;

  const handleSave = () => {
    const asResource = researchPaperToLearningResource(paper);
    void toggleSave(paper.id, { kind: 'resource', item: asResource });
  };

  const handleListen = () => {
    const briefing = researchToAudioBriefing(paper);
    selectAudio(briefing, true);
    navigate('/listen');
  };

  return (
    <article className="bg-white dark:bg-[#1D2520] border border-[#E5E3DA] dark:border-[#344239] rounded-xl overflow-hidden flex flex-col justify-between transition-colors hover:border-[#547D68]/70 dark:hover:border-[#8EB79A]/70">
      <div className="p-5 space-y-2.5">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#777970] dark:text-[#B0B9B1]">
          <span className="font-semibold text-[#23483C] dark:text-[#A8C9B1]">Academic Research</span>
          {paper.publicationYear && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{paper.publicationYear}</span>
            </>
          )}
          {paper.journal && (
            <>
              <span aria-hidden="true">·</span>
              <span className="truncate max-w-[180px]">{paper.journal}</span>
            </>
          )}
          {paper.openAccess && (
            <>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 font-medium text-[#23483C] dark:text-[#A8C9B1]">
                <Unlock className="w-3 h-3 shrink-0" aria-hidden="true" />
                <span>Open access</span>
              </span>
            </>
          )}
        </div>

        <h3 className="font-serif text-lg font-semibold leading-snug text-[#242822] dark:text-[#F1F3EF]">
          <button
            type="button"
            onClick={() => onOpenDetails(paper)}
            className="text-left hover:text-[#23483C] dark:hover:text-[#A8C9B1] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#23483C] dark:focus-visible:outline-[#A8C9B1]"
          >
            {paper.title}
          </button>
        </h3>

        <p className="text-xs text-[#547D68] dark:text-[#8EB79A] font-medium truncate">
          {formatPaperAuthors(paper.authors, 3)}
        </p>

        {paper.abstract ? (
          <p className="text-sm leading-relaxed text-[#777970] dark:text-[#B0B9B1] line-clamp-3">
            {paper.abstract}
          </p>
        ) : (
          <p className="text-xs leading-relaxed text-[#777970] dark:text-[#B0B9B1]">
            {getMetadataAvailabilityLabel(paper.metadataAvailability)} · Abstract not supplied by
            provider.
          </p>
        )}
      </div>

      <div className="px-5 pb-4 pt-3 border-t border-[#E5E3DA]/70 dark:border-[#344239]/70 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs font-medium text-[#242822] dark:text-[#F1F3EF] truncate">
            {paper.providerLabel}
            {typeof paper.citationCount === 'number'
              ? ` · ${paper.citationCount} citations`
              : ''}
          </p>
          <p className="text-[11px] font-mono tabular-nums text-[#777970] dark:text-[#B0B9B1] truncate">
            {paper.doi ? `DOI: ${paper.doi}` : paper.workType ?? 'Scholarly work'}
          </p>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={handleListen}
            aria-label={
              paper.abstract
                ? `Listen to abstract of ${paper.title}`
                : `Listen to metadata of ${paper.title}`
            }
            title={paper.abstract ? 'Listen to abstract' : 'Listen to paper metadata'}
            className="min-h-[44px] min-w-[44px] px-2.5 inline-flex items-center justify-center gap-1.5 rounded-lg text-xs font-medium text-[#23483C] dark:text-[#A8C9B1] hover:bg-[#E5EEE7]/60 dark:hover:bg-[#26312A] transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#23483C] dark:focus-visible:outline-[#A8C9B1]"
          >
            <Headphones className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">Listen</span>
          </button>

          <button
            type="button"
            onClick={handleSave}
            aria-label={
              saved
                ? `Remove ${paper.title} from library`
                : `Save ${paper.title} to library`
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

          {externalUrl && (
            <a
              href={externalUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Open scholarly source for ${paper.title}`}
              className="min-h-[44px] min-w-[44px] px-2.5 inline-flex items-center justify-center rounded-lg text-[#547D68] dark:text-[#8EB79A] hover:text-[#23483C] dark:hover:text-[#A8C9B1] hover:bg-[#FAF8F3] dark:hover:bg-[#26312A] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#23483C] dark:focus-visible:outline-[#A8C9B1]"
            >
              <ExternalLink className="w-4 h-4" aria-hidden="true" />
            </a>
          )}
        </div>
      </div>
    </article>
  );
}
