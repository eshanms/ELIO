import {
  BookOpen,
  Bookmark,
  BookmarkCheck,
  ExternalLink,
  Headphones,
} from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useElio } from '../context/ElioContext.tsx';
import type { BookResource } from '../types/elio.ts';
import { bookToAudioBriefing } from '../utils/audioAdapter.ts';
import { bookToLearningResource, formatBookAuthors } from '../utils/bookAdapter.ts';

interface BookCardProps {
  book: BookResource;
  onOpenDetails: (book: BookResource) => void;
}

export function BookCard({ book, onOpenDetails }: BookCardProps) {
  const { isSaved, toggleSave, selectAudio } = useElio();
  const navigate = useNavigate();
  const [imageFailed, setImageFailed] = useState(false);

  const saved = isSaved(book.id);
  const externalUrl = book.previewLink ?? book.infoLink;

  const handleSave = () => {
    void toggleSave(book.id, {
      kind: 'resource',
      item: bookToLearningResource(book),
    });
  };

  const handleListen = () => {
    const briefing = bookToAudioBriefing(book);
    selectAudio(briefing, true);
    navigate('/listen');
  };

  return (
    <article className="bg-white dark:bg-[#1D2520] border border-[#E5E3DA] dark:border-[#344239] rounded-xl overflow-hidden flex flex-col justify-between transition-colors hover:border-[#547D68]/70 dark:hover:border-[#8EB79A]/70">
      <div className="p-5 flex gap-4">
        <button
          type="button"
          onClick={() => onOpenDetails(book)}
          aria-label={`Inspect book ${book.title}`}
          className="w-20 h-28 shrink-0 rounded-lg overflow-hidden border border-[#E5E3DA] dark:border-[#344239] bg-[#E5EEE7]/45 dark:bg-[#26312A] flex flex-col items-center justify-center text-center p-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#23483C] dark:focus-visible:outline-[#A8C9B1]"
        >
          {book.thumbnail && !imageFailed ? (
            <img
              src={book.thumbnail}
              alt={`Cover for ${book.title}`}
              referrerPolicy="no-referrer"
              onError={() => setImageFailed(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="flex flex-col items-center justify-center gap-1.5 text-[#23483C] dark:text-[#A8C9B1]">
              <BookOpen className="w-5 h-5 text-[#547D68] dark:text-[#8EB79A]" aria-hidden="true" />
              <span className="text-[10px] font-medium leading-tight line-clamp-2 text-[#547D68] dark:text-[#8EB79A]">
                Google Books
              </span>
            </div>
          )}
        </button>

        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#777970] dark:text-[#B0B9B1]">
            <span className="font-semibold text-[#23483C] dark:text-[#A8C9B1]">Book</span>
            {book.publishedDate && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">{book.publishedDate}</span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span className="text-[#547D68] dark:text-[#8EB79A] font-medium">{book.availabilityLabel}</span>
          </div>

          <h3 className="font-serif text-base font-semibold leading-snug text-[#242822] dark:text-[#F1F3EF]">
            <button
              type="button"
              onClick={() => onOpenDetails(book)}
              className="text-left hover:text-[#23483C] dark:hover:text-[#A8C9B1] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#23483C] dark:focus-visible:outline-[#A8C9B1] line-clamp-2"
            >
              {book.title}
            </button>
          </h3>

          <p className="text-xs text-[#547D68] dark:text-[#8EB79A] font-medium truncate">
            {formatBookAuthors(book.authors, 2)}
          </p>

          {book.description ? (
            <p className="text-xs leading-relaxed text-[#777970] dark:text-[#B0B9B1] line-clamp-2">
              {book.description}
            </p>
          ) : (
            <p className="text-xs leading-relaxed text-[#777970] dark:text-[#B0B9B1]">
              Publisher description unavailable · View metadata and Google Books links.
            </p>
          )}
        </div>
      </div>

      <div className="px-5 pb-4 pt-3 border-t border-[#E5E3DA]/70 dark:border-[#344239]/70 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs font-medium text-[#242822] dark:text-[#F1F3EF] truncate">
            {book.publisher ?? 'Google Books'}
          </p>
          <p className="text-[11px] font-mono tabular-nums text-[#777970] dark:text-[#B0B9B1] truncate">
            {book.isbn13
              ? `ISBN: ${book.isbn13}`
              : book.isbn10
                ? `ISBN: ${book.isbn10}`
                : book.pageCount
                  ? `${book.pageCount} pages`
                  : 'Google Books record'}
          </p>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={handleListen}
            aria-label={`Listen to overview of ${book.title}`}
            title={book.description ? 'Listen to book description' : 'Listen to book metadata'}
            className="min-h-[44px] min-w-[44px] px-2.5 inline-flex items-center justify-center gap-1.5 rounded-lg text-xs font-medium text-[#23483C] dark:text-[#A8C9B1] hover:bg-[#E5EEE7]/60 dark:hover:bg-[#26312A] transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#23483C] dark:focus-visible:outline-[#A8C9B1]"
          >
            <Headphones className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">Listen</span>
          </button>

          <button
            type="button"
            onClick={handleSave}
            aria-label={
              saved ? `Remove ${book.title} from library` : `Save ${book.title} to library`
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
              aria-label={`Open ${book.title} on Google Books`}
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
