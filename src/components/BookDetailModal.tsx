import {
  BookOpen,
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
import type { BookDetailResponse, BookResource } from '../types/elio.ts';
import { bookToAiContext } from '../utils/aiContextAdapter.ts';
import { bookToAudioBriefing } from '../utils/audioAdapter.ts';
import { bookToLearningResource, formatBookAuthors } from '../utils/bookAdapter.ts';
import { AiContextActionBar } from './AiContextActionBar.tsx';

interface BookDetailModalProps {
  book: BookResource | null;
  onClose: () => void;
}

export function BookDetailModal({ book, onClose }: BookDetailModalProps) {
  const {
    isSaved,
    toggleSave,
    collections,
    addToCollection,
    selectAudio,
    enqueueAudio,
  } = useElio();
  const navigate = useNavigate();

  const [detailBook, setDetailBook] = useState<BookResource | null>(null);
  const [imageFailed, setImageFailed] = useState(false);

  useEffect(() => {
    setDetailBook(null);
    setImageFailed(false);
    if (!book) return;

    const controller = new AbortController();
    fetch(`/api/books/${encodeURIComponent(book.volumeId)}`, { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: BookDetailResponse | null) => {
        if (!controller.signal.aborted && data?.book) {
          setDetailBook(data.book);
        }
      })
      .catch(() => undefined);

    return () => controller.abort();
  }, [book]);

  useEffect(() => {
    if (!book) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [book, onClose]);

  if (!book) {
    return null;
  }

  const activeBook = detailBook ?? book;
  const saved = isSaved(activeBook.id);
  const asResource = bookToLearningResource(activeBook);

  const handleListenNow = () => {
    const briefing = bookToAudioBriefing(activeBook);
    selectAudio(briefing, true);
    onClose();
    navigate('/listen');
  };

  const handleQueueListen = () => {
    const briefing = bookToAudioBriefing(activeBook);
    enqueueAudio(briefing);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#242822]/45 backdrop-blur-[2px] p-0 sm:p-6"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={activeBook.title}
    >
      <div
        className="w-full sm:max-w-2xl max-h-[88vh] overflow-y-auto bg-[#FAF8F3] border border-[#E5E3DA] rounded-t-2xl sm:rounded-2xl shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 bg-[#FAF8F3]/95 backdrop-blur-sm border-b border-[#E5E3DA] px-5 py-3.5 flex items-center justify-between gap-3">
          <div className="text-xs text-[#777970] truncate">
            <span className="font-semibold text-[#23483C]">Google Books</span>
            {' · '}
            <span>{activeBook.availabilityLabel}</span>
            {activeBook.publishedDate ? ` · ${activeBook.publishedDate}` : ''}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close book details"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-[#777970] hover:text-[#242822] hover:bg-white transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row gap-5">
            <div className="w-28 h-40 shrink-0 rounded-xl overflow-hidden border border-[#E5E3DA] bg-[#E5EEE7]/50 flex flex-col items-center justify-center text-center p-2">
              {activeBook.thumbnail && !imageFailed ? (
                <img
                  src={activeBook.thumbnail}
                  alt={`Cover for ${activeBook.title}`}
                  referrerPolicy="no-referrer"
                  onError={() => setImageFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="flex flex-col items-center gap-1.5 text-[#23483C]">
                  <BookOpen className="w-6 h-6 text-[#547D68]" aria-hidden="true" />
                  <span className="text-[11px] font-medium text-[#547D68]">No cover</span>
                </div>
              )}
            </div>

            <div className="min-w-0 flex-1 space-y-2">
              <h2 className="font-serif text-2xl font-semibold text-[#242822] leading-tight">
                {activeBook.title}
              </h2>
              {activeBook.subtitle && (
                <p className="text-sm text-[#547D68] font-medium">{activeBook.subtitle}</p>
              )}
              <p className="text-xs text-[#242822] font-medium">
                {formatBookAuthors(activeBook.authors, 6)}
              </p>

              <dl className="pt-2 grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1 text-xs text-[#777970]">
                {activeBook.publisher && (
                  <div>
                    <dt className="inline font-medium text-[#242822]">Publisher: </dt>
                    <dd className="inline">{activeBook.publisher}</dd>
                  </div>
                )}
                {activeBook.publishedDate && (
                  <div>
                    <dt className="inline font-medium text-[#242822]">Published: </dt>
                    <dd className="inline font-mono">{activeBook.publishedDate}</dd>
                  </div>
                )}
                {(activeBook.isbn13 || activeBook.isbn10) && (
                  <div>
                    <dt className="inline font-medium text-[#242822]">ISBN: </dt>
                    <dd className="inline font-mono">
                      {activeBook.isbn13 ?? activeBook.isbn10}
                    </dd>
                  </div>
                )}
                {activeBook.pageCount && (
                  <div>
                    <dt className="inline font-medium text-[#242822]">Pages: </dt>
                    <dd className="inline font-mono">{activeBook.pageCount}</dd>
                  </div>
                )}
              </dl>
            </div>
          </div>

          <div className="bg-white border border-[#E5E3DA] rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold tracking-wide text-[#547D68]">
                {activeBook.description
                  ? 'Publisher Description'
                  : 'Metadata Overview'}
              </p>
              <span className="text-xs text-[#777970]">{activeBook.availabilityLabel}</span>
            </div>

            <p className="text-sm sm:text-base leading-relaxed text-[#242822]">
              {activeBook.description ??
                'Google Books did not supply a full publisher description for this edition. You can inspect availability and open the Google Books record below.'}
            </p>

            <p className="text-xs text-[#777970] bg-[#FAF8F3] border border-[#E5E3DA] rounded-lg px-3 py-2">
              Audio playback and AI tools operate strictly on the available book description and
              bibliographic metadata—full copyrighted chapters are not retrieved by ELIO.
            </p>

            <div className="pt-1 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={handleListenNow}
                className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-lg bg-[#23483C] text-white text-sm font-medium hover:bg-[#1B382F] transition-colors"
              >
                <Headphones className="w-4 h-4" aria-hidden="true" />
                <span>Listen to description</span>
              </button>

              <button
                type="button"
                onClick={handleQueueListen}
                className="inline-flex items-center gap-2 min-h-[44px] px-3.5 py-2 rounded-lg border border-[#E5E3DA] bg-[#FAF8F3] text-sm font-medium text-[#23483C] hover:border-[#547D68] transition-colors"
              >
                <ListPlus className="w-4 h-4" aria-hidden="true" />
                <span>Queue audio</span>
              </button>

              {(activeBook.webReaderLink || activeBook.previewLink) && (
                <a
                  href={activeBook.webReaderLink ?? activeBook.previewLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-lg bg-[#E5EEE7] text-[#23483C] text-sm font-medium hover:bg-[#D7E6DB] transition-colors"
                >
                  <span>Open Preview on Google Books</span>
                  <ExternalLink className="w-4 h-4" aria-hidden="true" />
                </a>
              )}

              {activeBook.infoLink && activeBook.infoLink !== activeBook.previewLink && (
                <a
                  href={activeBook.infoLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 min-h-[44px] px-3.5 py-2 rounded-lg border border-[#E5E3DA] bg-white text-sm font-medium text-[#242822] hover:border-[#547D68] transition-colors"
                >
                  <span>Book Info</span>
                  <ExternalLink className="w-4 h-4" aria-hidden="true" />
                </a>
              )}
            </div>
          </div>

          <AiContextActionBar
            topic={activeBook.categories[0] ?? activeBook.title}
            resource={bookToAiContext(activeBook)}
          />

          <div className="pt-4 border-t border-[#E5E3DA] flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => void toggleSave(activeBook.id, { kind: 'resource', item: asResource })}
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
                  const alreadyIn = col.itemIds.includes(activeBook.id);
                  return (
                    <button
                      key={col.id}
                      type="button"
                      disabled={alreadyIn}
                      onClick={() => void addToCollection(col.id, activeBook.id)}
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
