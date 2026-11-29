import {
  Bookmark,
  BookmarkCheck,
  ExternalLink,
  FileText,
  FolderPlus,
  Headphones,
  Lock,
  Unlock,
  X,
} from 'lucide-react';
import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useElio } from '../context/ElioContext.tsx';
import type { AcademicResearchPaper } from '../types/elio.ts';
import { researchPaperToAiContext } from '../utils/aiContextAdapter.ts';
import { researchToAudioBriefing } from '../utils/audioAdapter.ts';
import {
  getMetadataAvailabilityLabel,
  researchPaperToLearningResource,
} from '../utils/researchAdapter.ts';
import { AiContextActionBar } from './AiContextActionBar.tsx';

interface ResearchPaperModalProps {
  paper: AcademicResearchPaper | null;
  onClose: () => void;
}

export function ResearchPaperModal({ paper, onClose }: ResearchPaperModalProps) {
  const {
    isSaved,
    toggleSave,
    collections,
    addToCollection,
    selectAudio,
    showToast,
  } = useElio();
  const navigate = useNavigate();

  useEffect(() => {
    if (!paper) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [paper, onClose]);

  if (!paper) {
    return null;
  }

  const saved = isSaved(paper.id);
  const asResource = researchPaperToLearningResource(paper);
  const availabilityLabel = getMetadataAvailabilityLabel(paper.metadataAvailability);
  const doiUrl = paper.doi ? `https://doi.org/${paper.doi}` : undefined;
  const primarySourceUrl = paper.url ?? doiUrl;

  const handleListenNow = () => {
    const briefing = researchToAudioBriefing(paper);
    selectAudio(briefing, true);
    onClose();
    navigate('/listen');
  };

  const handleQueueListen = () => {
    const briefing = researchToAudioBriefing(paper);
    selectAudio(briefing, false);
    showToast(`Queued "${paper.title}" in Listen`, 'success');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#242822]/45 dark:bg-black/70 backdrop-blur-[2px] p-0 sm:p-6"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={paper.title}
    >
      <div
        className="w-full sm:max-w-3xl max-h-[90vh] overflow-y-auto bg-[#FAF8F3] dark:bg-[#141916] border border-[#E5E3DA] dark:border-[#344239] rounded-t-2xl sm:rounded-2xl shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Sticky Header */}
        <div className="sticky top-0 z-10 bg-[#FAF8F3]/95 dark:bg-[#141916]/95 backdrop-blur-sm border-b border-[#E5E3DA] dark:border-[#344239] px-5 py-3.5 flex items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#777970] dark:text-[#B0B9B1] min-w-0">
            <span className="font-semibold text-[#23483C] dark:text-[#A8C9B1]">{availabilityLabel}</span>
            <span aria-hidden="true">·</span>
            <span className="truncate">Source: {paper.providerLabel}</span>
            {paper.workType && (
              <>
                <span aria-hidden="true">·</span>
                <span className="capitalize">{paper.workType}</span>
              </>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close paper details"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-[#777970] dark:text-[#B0B9B1] hover:text-[#242822] dark:hover:text-[#F1F3EF] hover:bg-white dark:hover:bg-[#1D2520] transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 sm:p-8 space-y-6">
          <div className="space-y-3">
            <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#242822] dark:text-[#F1F3EF] leading-tight">
              {paper.title}
            </h2>

            <p className="text-sm text-[#547D68] dark:text-[#8EB79A] leading-relaxed">
              {paper.authors.length > 0
                ? paper.authors.join(', ')
                : 'Authors not listed in scholarly metadata'}
            </p>
          </div>

          {/* Bibliographic Definition List */}
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 bg-white dark:bg-[#1D2520] border border-[#E5E3DA] dark:border-[#344239] rounded-xl p-4 text-xs">
            <div>
              <dt className="text-[#777970] dark:text-[#B0B9B1]">Publication</dt>
              <dd className="mt-0.5 font-medium text-[#242822] dark:text-[#F1F3EF]">
                {paper.journal ?? paper.publisher ?? 'Not specified'}
              </dd>
            </div>
            <div>
              <dt className="text-[#777970] dark:text-[#B0B9B1]">Published</dt>
              <dd className="mt-0.5 font-mono tabular-nums font-medium text-[#242822] dark:text-[#F1F3EF]">
                {paper.publishedDate ?? (paper.publicationYear ? String(paper.publicationYear) : 'Date unavailable')}
              </dd>
            </div>
            <div>
              <dt className="text-[#777970] dark:text-[#B0B9B1]">DOI</dt>
              <dd className="mt-0.5 font-mono tabular-nums text-[#242822] dark:text-[#F1F3EF] break-all">
                {paper.doi ?? 'No DOI listed'}
              </dd>
            </div>
            <div>
              <dt className="text-[#777970] dark:text-[#B0B9B1]">Citations &amp; Access</dt>
              <dd className="mt-0.5 font-mono tabular-nums font-medium text-[#242822] dark:text-[#F1F3EF]">
                {typeof paper.citationCount === 'number'
                  ? `${paper.citationCount} citations`
                  : 'Citations unavailable'}
                {' · '}
                {paper.openAccess ? 'Open access' : 'Publisher access'}
              </dd>
            </div>
          </dl>

          {/* Availability Notice */}
          <div
            className={`rounded-xl border px-4 py-3 text-xs flex items-start gap-2.5 leading-relaxed ${
              paper.metadataAvailability === 'full_text'
                ? 'bg-[#E5EEE7]/70 dark:bg-[#26312A] border-[#547D68]/30 dark:border-[#8EB79A]/30 text-[#23483C] dark:text-[#A8C9B1]'
                : 'bg-white dark:bg-[#1D2520] border-[#E5E3DA] dark:border-[#344239] text-[#777970] dark:text-[#B0B9B1]'
            }`}
          >
            {paper.metadataAvailability === 'full_text' ? (
              <Unlock className="w-4 h-4 text-[#23483C] dark:text-[#A8C9B1] shrink-0 mt-0.5" aria-hidden="true" />
            ) : paper.metadataAvailability === 'abstract' ? (
              <FileText className="w-4 h-4 text-[#547D68] dark:text-[#8EB79A] shrink-0 mt-0.5" aria-hidden="true" />
            ) : (
              <Lock className="w-4 h-4 text-[#777970] dark:text-[#B0B9B1] shrink-0 mt-0.5" aria-hidden="true" />
            )}
            <div>
              <p className="font-semibold text-[#242822] dark:text-[#F1F3EF]">{availabilityLabel}</p>
              <p className="mt-0.5">
                {paper.metadataAvailability === 'full_text'
                  ? 'A verified open-access full-text link is provided by the scholarly repository. ELIO shows the available abstract and links directly to the source.'
                  : paper.metadataAvailability === 'abstract'
                    ? 'ELIO has the paper abstract and bibliographic metadata. Full text must be accessed at the original publisher link (subscription or publisher terms may apply).'
                    : 'Only bibliographic metadata is available from the metadata provider; no abstract or open-access full text was supplied.'}
              </p>
            </div>
          </div>

          {/* Abstract */}
          <div className="bg-white dark:bg-[#1D2520] border border-[#E5E3DA] dark:border-[#344239] rounded-xl p-5 sm:p-6 space-y-4">
            <p className="text-xs font-semibold tracking-wide text-[#547D68] dark:text-[#8EB79A]">
              {paper.abstract ? 'Paper Abstract' : 'Metadata Overview'}
            </p>
            {paper.abstract ? (
              <p className="text-base leading-relaxed text-[#242822] dark:text-[#F1F3EF]">{paper.abstract}</p>
            ) : (
              <p className="text-sm leading-relaxed text-[#777970] dark:text-[#B0B9B1]">
                No abstract was supplied by {paper.providerLabel} for this record. Use the
                source links below to view the article on the publisher&apos;s site.
              </p>
            )}

            <div className="pt-2 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={handleListenNow}
                className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-lg bg-[#23483C] dark:bg-[#A8C9B1] text-white dark:text-[#141916] text-sm font-medium hover:bg-[#1B382F] dark:hover:bg-[#8EB79A] transition-colors whitespace-nowrap"
              >
                <Headphones className="w-4 h-4" aria-hidden="true" />
                <span>{paper.abstract ? 'Listen to Abstract' : 'Listen to Metadata'}</span>
              </button>

              <button
                type="button"
                onClick={handleQueueListen}
                className="inline-flex items-center gap-2 min-h-[44px] px-3.5 py-2 rounded-lg border border-[#E5E3DA] dark:border-[#344239] bg-[#FAF8F3] dark:bg-[#141916] text-xs font-medium text-[#242822] dark:text-[#F1F3EF] hover:border-[#547D68] dark:hover:border-[#8EB79A] transition-colors whitespace-nowrap"
              >
                <span>Queue in Listen</span>
              </button>

              {paper.openAccess && paper.openAccessUrl && (
                <a
                  href={paper.openAccessUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-lg bg-[#E5EEE7] dark:bg-[#26312A] text-[#23483C] dark:text-[#A8C9B1] text-sm font-medium hover:bg-[#D7E6DB] dark:hover:bg-[#344239] transition-colors whitespace-nowrap"
                >
                  <span>Open Access Full Text</span>
                  <ExternalLink className="w-4 h-4" aria-hidden="true" />
                </a>
              )}

              {primarySourceUrl && primarySourceUrl !== paper.openAccessUrl && (
                <a
                  href={primarySourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-lg border border-[#E5E3DA] dark:border-[#344239] bg-white dark:bg-[#1D2520] text-sm font-medium text-[#23483C] dark:text-[#A8C9B1] hover:border-[#547D68] dark:hover:border-[#8EB79A] transition-colors whitespace-nowrap"
                >
                  <span>{paper.doi ? 'View at Publisher (DOI)' : 'View Original Source'}</span>
                  <ExternalLink className="w-4 h-4" aria-hidden="true" />
                </a>
              )}
            </div>
          </div>

          <AiContextActionBar
            topic={paper.topics[0] ?? paper.title}
            resource={researchPaperToAiContext(paper)}
          />

          {/* Topics / Keywords */}
          {paper.topics.length > 0 && (
            <div className="space-y-1.5">
              <h3 className="text-xs font-semibold text-[#547D68] dark:text-[#8EB79A]">Topics &amp; Concepts</h3>
              <p className="text-sm text-[#242822] dark:text-[#F1F3EF] leading-relaxed">
                {paper.topics.join(' · ')}
              </p>
            </div>
          )}

          {/* Save & Collection Actions */}
          <div className="pt-4 border-t border-[#E5E3DA] dark:border-[#344239] flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => void toggleSave(paper.id, { kind: 'resource', item: asResource })}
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
                  const alreadyIn = col.itemIds.includes(paper.id);
                  return (
                    <button
                      key={col.id}
                      type="button"
                      disabled={alreadyIn}
                      onClick={() => {
                        if (!saved) {
                          void toggleSave(paper.id, { kind: 'resource', item: asResource });
                        }
                        void addToCollection(col.id, paper.id);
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
