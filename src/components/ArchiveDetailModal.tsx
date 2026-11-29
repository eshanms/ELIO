import {
  AlertCircle,
  Archive,
  Bookmark,
  BookmarkCheck,
  ExternalLink,
  FolderPlus,
  Headphones,
  ListPlus,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useElio } from '../context/ElioContext.tsx';
import type { ArchiveResource } from '../types/elio.ts';
import { archiveToAiContext } from '../utils/aiContextAdapter.ts';
import { archiveToLearningResource, formatArchiveCreators } from '../utils/archiveAdapter.ts';
import { archiveToAudioBriefing } from '../utils/audioAdapter.ts';
import { AiContextActionBar } from './AiContextActionBar.tsx';

interface ArchiveDetailModalProps {
  item: ArchiveResource | null;
  onClose: () => void;
}

export function ArchiveDetailModal({ item, onClose }: ArchiveDetailModalProps) {
  const {
    isSaved,
    toggleSave,
    collections,
    addToCollection,
    selectAudio,
    enqueueAudio,
  } = useElio();
  const navigate = useNavigate();
  const [imageFailed, setImageFailed] = useState(false);

  useEffect(() => {
    setImageFailed(false);
    if (!item) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [item, onClose]);

  if (!item) {
    return null;
  }

  const saved = isSaved(item.id);
  const asResource = archiveToLearningResource(item);

  const handleListenNow = () => {
    const briefing = archiveToAudioBriefing(item);
    selectAudio(briefing, true);
    onClose();
    navigate('/listen');
  };

  const handleQueueListen = () => {
    const briefing = archiveToAudioBriefing(item);
    enqueueAudio(briefing);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#242822]/45 backdrop-blur-[2px] p-0 sm:p-6"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={item.title}
    >
      <div
        className="w-full sm:max-w-2xl max-h-[88vh] overflow-y-auto bg-[#FAF8F3] border border-[#E5E3DA] rounded-t-2xl sm:rounded-2xl shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 bg-[#FAF8F3]/95 backdrop-blur-sm border-b border-[#E5E3DA] px-5 py-3.5 flex items-center justify-between gap-3">
          <div className="text-xs text-[#777970] truncate">
            <span className="font-semibold text-[#23483C]">Internet Archive</span>
            {' · '}
            <span>{item.mediaTypeLabel}</span>
            {item.year ? ` · ${item.year}` : ''}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Internet Archive details"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-[#777970] hover:text-[#242822] hover:bg-white transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row gap-5">
            {item.thumbnailUrl && !imageFailed && (
              <div className="w-28 h-36 shrink-0 rounded-xl overflow-hidden border border-[#E5E3DA] bg-[#E5EEE7]/50">
                <img
                  src={item.thumbnailUrl}
                  alt={`Archive thumbnail for ${item.title}`}
                  referrerPolicy="no-referrer"
                  onError={() => setImageFailed(true)}
                  className="w-full h-full object-cover"
                />
              </div>
            )}

            <div className="min-w-0 flex-1 space-y-2">
              <div className="flex items-center gap-2 text-xs font-medium text-[#547D68]">
                <Archive className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{item.mediaTypeLabel}</span>
              </div>
              <h2 className="font-serif text-2xl font-semibold text-[#242822] leading-tight">
                {item.title}
              </h2>
              <p className="text-xs font-medium text-[#242822]">
                {formatArchiveCreators(item.creators, 5)}
              </p>
              {item.formats.length > 0 && (
                <p className="text-xs text-[#777970]">
                  Available formats: {item.formats.join(', ')}
                </p>
              )}
              {item.collectionLabels.length > 0 && (
                <p className="text-xs text-[#777970]">
                  Collections: {item.collectionLabels.join(', ')}
                </p>
              )}
            </div>
          </div>

          <div className="bg-white border border-[#E5E3DA] rounded-xl p-5 space-y-4">
            <p className="text-xs font-semibold tracking-wide text-[#547D68]">
              {item.description ? 'Item Description' : 'Archive Metadata'}
            </p>
            <p className="text-sm sm:text-base leading-relaxed text-[#242822]">
              {item.description ??
                'No extended description was provided in Internet Archive search metadata. Use the original item page below to inspect full files, scans, or recordings.'}
            </p>

            <div className="bg-[#FAF8F3] border border-[#E5E3DA] rounded-lg px-3.5 py-2.5 flex items-start gap-2.5 text-xs text-[#242822]">
              <AlertCircle className="w-4 h-4 text-[#9A5B13] shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-1">
                <p>{item.rightsNotice}</p>
                {item.licenseUrl && (
                  <a
                    href={item.licenseUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-medium text-[#23483C] hover:underline"
                  >
                    <span>View listed license URL</span>
                    <ExternalLink className="w-3 h-3" aria-hidden="true" />
                  </a>
                )}
              </div>
            </div>

            <div className="pt-1 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={handleListenNow}
                className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-lg bg-[#23483C] text-white text-sm font-medium hover:bg-[#1B382F] transition-colors"
              >
                <Headphones className="w-4 h-4" aria-hidden="true" />
                <span>Listen to overview</span>
              </button>

              <button
                type="button"
                onClick={handleQueueListen}
                className="inline-flex items-center gap-2 min-h-[44px] px-3.5 py-2 rounded-lg border border-[#E5E3DA] bg-[#FAF8F3] text-sm font-medium text-[#23483C] hover:border-[#547D68] transition-colors"
              >
                <ListPlus className="w-4 h-4" aria-hidden="true" />
                <span>Queue audio</span>
              </button>

              <a
                href={item.itemUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-lg bg-[#E5EEE7] text-[#23483C] text-sm font-medium hover:bg-[#D7E6DB] transition-colors"
              >
                <span>Open on Internet Archive</span>
                <ExternalLink className="w-4 h-4" aria-hidden="true" />
              </a>
            </div>
          </div>

          <AiContextActionBar
            topic={item.collectionLabels[0] ?? item.title}
            resource={archiveToAiContext(item)}
          />

          <div className="pt-4 border-t border-[#E5E3DA] flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => void toggleSave(item.id, { kind: 'resource', item: asResource })}
              className={`min-h-[44px] px-4 py-2 rounded-lg text-sm font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap ${
                saved
                  ? 'bg-[#E5EEE7] text-[#23483C]'
                  : 'bg-[#23483C] text-white hover:bg-[#1B382F]'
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
                <span className="text-xs text-[#777970] inline-flex items-center gap-1">
                  <FolderPlus className="w-3.5 h-3.5" aria-hidden="true" />
                  Add to:
                </span>
                {collections.slice(0, 3).map((col) => {
                  const alreadyIn = col.itemIds.includes(item.id);
                  return (
                    <button
                      key={col.id}
                      type="button"
                      disabled={alreadyIn}
                      onClick={() => void addToCollection(col.id, item.id)}
                      className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap ${
                        alreadyIn
                          ? 'bg-[#E5EEE7]/70 border-[#547D68]/30 text-[#23483C] cursor-default'
                          : 'bg-white border-[#E5E3DA] text-[#242822] hover:border-[#547D68]'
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
