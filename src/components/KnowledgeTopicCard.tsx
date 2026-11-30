import { ArrowRight, BookOpen, ExternalLink } from 'lucide-react';
import { useState } from 'react';
import type { KnowledgeSearchItem } from '../types/elio.ts';

interface KnowledgeTopicCardProps {
  item: KnowledgeSearchItem;
  onExplore: (title: string) => void;
}

export function KnowledgeTopicCard({ item, onExplore }: KnowledgeTopicCardProps) {
  const [imageFailed, setImageFailed] = useState(false);
  const showThumb = Boolean(item.thumbnailUrl) && !imageFailed;

  return (
    <article className="bg-white dark:bg-[#1D2520] border border-[#E5E3DA] dark:border-[#344239] rounded-xl overflow-hidden flex flex-col justify-between transition-colors hover:border-[#547D68]/80 dark:hover:border-[#8EB79A]/80">
      <div>
        {showThumb && (
          <div className="h-36 w-full bg-[#E5EEE7]/50 dark:bg-[#26312A] border-b border-[#E5E3DA] dark:border-[#344239] overflow-hidden">
            <img
              src={item.thumbnailUrl}
              alt={item.title}
              referrerPolicy="no-referrer"
              loading="lazy"
              onError={() => setImageFailed(true)}
              className="w-full h-full object-cover"
            />
          </div>
        )}

        <div className="p-5">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#777970] dark:text-[#B0B9B1]">
            <span className="inline-flex items-center gap-1 font-semibold text-[#23483C] dark:text-[#A8C9B1]">
              <BookOpen className="w-3.5 h-3.5 text-[#547D68] dark:text-[#8EB79A]" aria-hidden="true" />
              <span>Knowledge Topic</span>
            </span>
            <span aria-hidden="true">·</span>
            <span className="text-[#547D68] dark:text-[#8EB79A] font-medium">{item.source}</span>
          </div>

          <h3 className="mt-2 font-serif text-lg font-semibold leading-snug text-[#242822] dark:text-[#F1F3EF]">
            <button
              type="button"
              onClick={() => onExplore(item.title)}
              className="text-left hover:text-[#23483C] dark:hover:text-[#A8C9B1] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#23483C] dark:focus-visible:outline-[#A8C9B1]"
            >
              {item.title}
            </button>
          </h3>

          {item.description && (
            <p className="mt-1 text-xs font-medium text-[#547D68] dark:text-[#8EB79A]">{item.description}</p>
          )}

          <p className="mt-2 text-sm leading-relaxed text-[#777970] dark:text-[#B0B9B1] line-clamp-3">
            {item.summary ??
              'Open this topic overview to read the Wikipedia summary and explore connected concepts.'}
          </p>
        </div>
      </div>

      <div className="px-5 pb-4 pt-3 border-t border-[#E5E3DA]/70 dark:border-[#344239]/70 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => onExplore(item.title)}
          className="min-h-[44px] px-3 py-2 rounded-lg bg-[#E5EEE7]/70 dark:bg-[#26312A] hover:bg-[#E5EEE7] dark:hover:bg-[#344239] text-xs font-medium text-[#23483C] dark:text-[#A8C9B1] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
        >
          <span>Explore topic</span>
          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
        </button>

        <a
          href={item.url}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Read ${item.title} on Wikipedia`}
          className="min-h-[44px] px-2.5 inline-flex items-center gap-1 rounded-lg text-xs font-medium text-[#547D68] dark:text-[#8EB79A] hover:text-[#23483C] dark:hover:text-[#A8C9B1] hover:bg-[#FAF8F3] dark:hover:bg-[#26312A] transition-colors whitespace-nowrap"
        >
          <span>Wikipedia</span>
          <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
        </a>
      </div>
    </article>
  );
}
