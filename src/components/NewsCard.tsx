import { ArrowUpRight, Bookmark, BookmarkCheck, ExternalLink } from 'lucide-react';
import { useState } from 'react';
import { useElio } from '../context/ElioContext.tsx';
import type { NewsStory } from '../types/elio.ts';

interface NewsCardProps {
  story: NewsStory;
  featured?: boolean;
}

export function NewsCard({ story, featured = false }: NewsCardProps) {
  const { isSaved, toggleSave, openReader } = useElio();
  const [imageFailed, setImageFailed] = useState(false);
  const saved = isSaved(story.id);

  const showImage = Boolean(story.imageUrl) && !imageFailed;

  return (
    <article
      className={`bg-white dark:bg-[#1D2520] border border-[#E5E3DA] dark:border-[#344239] rounded-xl overflow-hidden flex flex-col justify-between transition-colors hover:border-[#547D68]/70 dark:hover:border-[#8EB79A]/70`}
    >
      <div>
        {showImage && (
          <div className={`${featured ? 'h-52' : 'h-36'} w-full bg-[#E5EEE7]/40 dark:bg-[#26312A]/40 border-b border-[#E5E3DA] dark:border-[#344239] overflow-hidden`}>
            <img
              src={story.imageUrl}
              alt={story.headline}
              referrerPolicy="no-referrer"
              loading="lazy"
              onError={() => setImageFailed(true)}
              className="w-full h-full object-cover"
            />
          </div>
        )}

        <div className={`p-5 ${featured ? 'md:p-7' : ''}`}>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#777970] dark:text-[#B0B9B1]">
            <span className="font-semibold text-[#23483C] dark:text-[#A8C9B1]">{story.category}</span>
            <span aria-hidden="true">·</span>
            <span
              className={
                story.isSample
                  ? 'text-[#777970] dark:text-[#B0B9B1]'
                  : 'text-[#547D68] dark:text-[#8EB79A] font-medium'
              }
            >
              {story.isSample ? 'Sample story' : 'Live news'}
            </span>
            {story.readTime && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">{story.readTime}</span>
              </>
            )}
          </div>

          <h3
            className={`mt-2.5 font-serif font-semibold leading-snug text-[#242822] dark:text-[#F1F3EF] ${
              featured ? 'text-xl sm:text-2xl' : 'text-lg'
            }`}
          >
            <button
              type="button"
              onClick={() => openReader({ kind: 'news', item: story })}
              className="text-left hover:text-[#23483C] dark:hover:text-[#A8C9B1] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#23483C] dark:focus-visible:outline-[#A8C9B1]"
            >
              {story.headline}
            </button>
          </h3>

          <p className="mt-2.5 text-sm leading-relaxed text-[#777970] dark:text-[#B0B9B1]">{story.description}</p>
        </div>
      </div>

      <div
        className={`px-5 pb-4 pt-3.5 border-t border-[#E5E3DA]/70 dark:border-[#344239]/70 flex items-center justify-between gap-3 ${
          featured ? 'md:px-7 md:pb-6' : ''
        }`}
      >
        <div className="text-xs text-[#777970] dark:text-[#B0B9B1] min-w-0 truncate">
          <span className="font-medium text-[#242822] dark:text-[#F1F3EF]">{story.source}</span>
          {story.publishedDate && (
            <>
              <span className="mx-1.5" aria-hidden="true">
                ·
              </span>
              <span>{story.publishedDate}</span>
            </>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => void toggleSave(story.id, { kind: 'news', item: story })}
            aria-label={saved ? `Unsave ${story.headline}` : `Save ${story.headline}`}
            aria-pressed={saved}
            className={`min-h-[44px] min-w-[44px] px-2.5 inline-flex items-center justify-center rounded-lg text-xs font-medium transition-colors ${
              saved
                ? 'bg-[#E5EEE7] dark:bg-[#26312A] text-[#23483C] dark:text-[#A8C9B1]'
                : 'text-[#777970] dark:text-[#B0B9B1] hover:text-[#23483C] dark:hover:text-[#A8C9B1] hover:bg-[#FAF8F3] dark:hover:bg-[#26312A]'
            }`}
          >
            {saved ? (
              <BookmarkCheck className="w-4 h-4" aria-hidden="true" />
            ) : (
              <Bookmark className="w-4 h-4" aria-hidden="true" />
            )}
          </button>

          {story.url ? (
            <a
              href={story.url}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[44px] px-3 inline-flex items-center gap-1.5 rounded-lg text-xs font-medium text-[#23483C] dark:text-[#A8C9B1] hover:bg-[#E5EEE7]/70 dark:hover:bg-[#26312A] transition-colors whitespace-nowrap"
            >
              <span>Read</span>
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
          ) : (
            <button
              type="button"
              onClick={() => openReader({ kind: 'news', item: story })}
              className="min-h-[44px] px-3 inline-flex items-center gap-1 rounded-lg text-xs font-medium text-[#23483C] dark:text-[#A8C9B1] hover:bg-[#E5EEE7]/70 dark:hover:bg-[#26312A] transition-colors whitespace-nowrap"
            >
              <span>Read brief</span>
              <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
