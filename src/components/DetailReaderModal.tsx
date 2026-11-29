import { Bookmark, BookmarkCheck, ExternalLink, FolderPlus, Headphones, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useElio } from '../context/ElioContext.tsx';
import { newsToAudioBriefing, resourceToAudioBriefing } from '../utils/audioAdapter.ts';
import { newsStoryToAiContext, resourceToAiContext } from '../utils/aiContextAdapter.ts';
import { videoToLearningResource } from '../utils/videoAdapter.ts';
import { AiContextActionBar } from './AiContextActionBar.tsx';
import { ArchiveDetailModal } from './ArchiveDetailModal.tsx';
import { BookDetailModal } from './BookDetailModal.tsx';
import { ResearchPaperModal } from './ResearchPaperModal.tsx';
import { VideoDetailModal } from './VideoDetailModal.tsx';

export function DetailReaderModal() {
  const {
    activeReader,
    openReader,
    closeReader,
    isSaved,
    toggleSave,
    collections,
    addToCollection,
    selectAudio,
  } = useElio();
  const navigate = useNavigate();

  const [imageFailed, setImageFailed] = useState(false);

  useEffect(() => {
    setImageFailed(false);
  }, [activeReader]);

  useEffect(() => {
    if (!activeReader) return;
    if (
      activeReader.kind === 'resource' &&
      (activeReader.item.researchMeta ||
        activeReader.item.videoMeta ||
        activeReader.item.bookMeta ||
        activeReader.item.archiveMeta)
    ) {
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeReader();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeReader, closeReader]);

  if (!activeReader) {
    return null;
  }

  if (activeReader.kind === 'resource' && activeReader.item.researchMeta) {
    return (
      <ResearchPaperModal
        paper={activeReader.item.researchMeta}
        onClose={closeReader}
      />
    );
  }

  if (activeReader.kind === 'resource' && activeReader.item.videoMeta) {
    return (
      <VideoDetailModal
        video={activeReader.item.videoMeta}
        onClose={closeReader}
        onSelectVideo={(nextVideo) =>
          openReader({ kind: 'resource', item: videoToLearningResource(nextVideo) })
        }
      />
    );
  }

  if (activeReader.kind === 'resource' && activeReader.item.bookMeta) {
    return (
      <BookDetailModal
        book={activeReader.item.bookMeta}
        onClose={closeReader}
      />
    );
  }

  if (activeReader.kind === 'resource' && activeReader.item.archiveMeta) {
    return (
      <ArchiveDetailModal
        item={activeReader.item.archiveMeta}
        onClose={closeReader}
      />
    );
  }

  const resourceItem = activeReader.kind === 'resource' ? activeReader.item : null;
  const newsItem = activeReader.kind === 'news' ? activeReader.item : null;
  const itemId = activeReader.item.id;
  const saved = isSaved(itemId);
  const title = resourceItem ? resourceItem.title : (newsItem?.headline ?? '');
  const externalUrl = resourceItem ? resourceItem.url : newsItem?.url;
  const imageUrl = resourceItem ? resourceItem.imageUrl : newsItem?.imageUrl;

  const metaParts: string[] = [];
  if (resourceItem) {
    metaParts.push(resourceItem.type);
    if (resourceItem.difficulty) metaParts.push(resourceItem.difficulty);
    metaParts.push(resourceItem.isDemo ? 'Sample Edition' : 'Live RSS');
  } else if (newsItem) {
    metaParts.push(newsItem.category);
    metaParts.push(newsItem.isSample ? 'Sample Story' : 'Live News');
  }

  const bylineParts: string[] = [];
  if (resourceItem) {
    if (resourceItem.author) bylineParts.push(resourceItem.author);
    bylineParts.push(resourceItem.source);
    if (resourceItem.publishedLabel) bylineParts.push(resourceItem.publishedLabel);
    if (resourceItem.durationLabel) bylineParts.push(resourceItem.durationLabel);
  } else if (newsItem) {
    if (newsItem.author) bylineParts.push(newsItem.author);
    bylineParts.push(newsItem.source);
    if (newsItem.publishedDate) bylineParts.push(newsItem.publishedDate);
    if (newsItem.readTime) bylineParts.push(newsItem.readTime);
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#242822]/40 dark:bg-black/70 backdrop-blur-[2px] p-0 sm:p-6"
      onClick={closeReader}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className="w-full sm:max-w-2xl max-h-[88vh] overflow-y-auto bg-[#FAF8F3] dark:bg-[#141916] border border-[#E5E3DA] dark:border-[#344239] rounded-t-2xl sm:rounded-2xl shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 bg-[#FAF8F3]/95 dark:bg-[#141916]/95 backdrop-blur-sm border-b border-[#E5E3DA] dark:border-[#344239] px-5 py-3.5 flex items-center justify-between gap-3">
          <div className="text-xs text-[#777970] dark:text-[#B0B9B1] truncate">{metaParts.join(' · ')}</div>
          <button
            type="button"
            onClick={closeReader}
            aria-label="Close reading brief"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-[#777970] dark:text-[#B0B9B1] hover:text-[#242822] dark:hover:text-[#F1F3EF] hover:bg-white dark:hover:bg-[#1D2520] transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 sm:p-8 space-y-6">
          {imageUrl && !imageFailed && (
            <div className="rounded-xl overflow-hidden border border-[#E5E3DA] dark:border-[#344239] max-h-60 bg-[#E5EEE7]/40 dark:bg-[#26312A]">
              <img
                src={imageUrl}
                alt={title}
                referrerPolicy="no-referrer"
                onError={() => setImageFailed(true)}
                className="w-full h-full max-h-60 object-cover"
              />
            </div>
          )}

          <div>
            <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#242822] dark:text-[#F1F3EF] leading-tight">
              {title}
            </h2>
            <p className="mt-3 text-xs text-[#777970] dark:text-[#B0B9B1]">{bylineParts.join(' · ')}</p>
          </div>

          <div className="bg-white dark:bg-[#1D2520] border border-[#E5E3DA] dark:border-[#344239] rounded-xl p-5 space-y-3">
            <p className="text-xs font-semibold tracking-wide text-[#547D68] dark:text-[#8EB79A]">
              {resourceItem
                ? resourceItem.isDemo
                  ? 'Demo Knowledge Brief'
                  : 'Publisher Excerpt'
                : newsItem?.isSample
                  ? 'Demo Story Summary'
                  : 'Story Excerpt'}
            </p>
            <p className="text-base leading-relaxed text-[#242822] dark:text-[#F1F3EF]">
              {resourceItem ? resourceItem.summary : newsItem?.briefingText}
            </p>

            <div className="pt-2 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  const briefing = resourceItem
                    ? resourceToAudioBriefing(resourceItem)
                    : newsItem
                      ? newsToAudioBriefing(newsItem)
                      : null;
                  if (!briefing) return;
                  selectAudio(briefing, true);
                  closeReader();
                  navigate('/listen');
                }}
                className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-lg bg-[#23483C] dark:bg-[#A8C9B1] text-white dark:text-[#141916] text-sm font-medium hover:bg-[#1B382F] dark:hover:bg-[#8EB79A] transition-colors"
              >
                <Headphones className="w-4 h-4" aria-hidden="true" />
                <span>Listen aloud</span>
              </button>

              {externalUrl && (
                <a
                  href={externalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-lg bg-[#E5EEE7] dark:bg-[#26312A] text-[#23483C] dark:text-[#A8C9B1] text-sm font-medium hover:bg-[#D7E6DB] dark:hover:bg-[#344239] transition-colors"
                >
                  <span>Read original at {activeReader.item.source}</span>
                  <ExternalLink className="w-4 h-4" aria-hidden="true" />
                </a>
              )}
            </div>
          </div>

          <AiContextActionBar
            topic={resourceItem ? resourceItem.topic : (newsItem?.topic ?? newsItem?.headline ?? title)}
            resource={
              resourceItem
                ? resourceToAiContext(resourceItem)
                : newsStoryToAiContext(newsItem!)
            }
          />

          {resourceItem && resourceItem.keyTakeaways.length > 0 && (
            <div className="space-y-2.5">
              <h3 className="font-serif text-base font-semibold text-[#23483C] dark:text-[#A8C9B1]">
                Key Ideas to Remember
              </h3>
              <ul className="space-y-2">
                {resourceItem.keyTakeaways.map((point, index) => (
                  <li
                    key={index}
                    className="bg-white dark:bg-[#1D2520] border border-[#E5E3DA] dark:border-[#344239] rounded-lg px-4 py-3 text-sm leading-relaxed text-[#242822] dark:text-[#F1F3EF] flex items-start gap-3"
                  >
                    <span className="font-mono text-xs text-[#547D68] dark:text-[#8EB79A] pt-0.5 shrink-0">
                      0{index + 1}
                    </span>
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="pt-4 border-t border-[#E5E3DA] dark:border-[#344239] flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => void toggleSave(itemId, activeReader)}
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

            {resourceItem && collections.length > 0 && (
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs text-[#777970] dark:text-[#B0B9B1] inline-flex items-center gap-1">
                  <FolderPlus className="w-3.5 h-3.5" aria-hidden="true" />
                  Add to:
                </span>
                {collections.slice(0, 3).map((col) => {
                  const alreadyIn = col.itemIds.includes(itemId);
                  return (
                    <button
                      key={col.id}
                      type="button"
                      disabled={alreadyIn}
                      onClick={() => void addToCollection(col.id, itemId)}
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
