import { ArrowUpRight, Bookmark, BookmarkCheck, ExternalLink } from 'lucide-react';
import { useState } from 'react';
import { useElio } from '../context/ElioContext.tsx';
import type { LearningResource } from '../types/elio.ts';

interface ResourceCardProps {
  resource: LearningResource;
  showVisualHeader?: boolean;
}

function MotifArtwork({ motif }: { motif: LearningResource['visualMotif'] }) {
  return (
    <div className="h-28 w-full bg-[#E5EEE7]/60 border-b border-[#E5E3DA] flex items-center justify-center overflow-hidden px-6">
      {motif === 'wave' && (
        <svg viewBox="0 0 240 80" className="w-full h-full max-w-[220px]" aria-hidden="true">
          <path
            d="M10 50 Q 45 20, 80 50 T 150 50 T 220 50"
            fill="none"
            stroke="#23483C"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <path
            d="M10 35 Q 45 65, 80 35 T 150 35 T 220 35"
            fill="none"
            stroke="#547D68"
            strokeWidth="1.5"
            strokeDasharray="4 4"
          />
          <circle cx="150" cy="35" r="5" fill="#E9B965" />
        </svg>
      )}
      {motif === 'prism' && (
        <svg viewBox="0 0 240 80" className="w-full h-full max-w-[220px]" aria-hidden="true">
          <polygon
            points="120,12 165,68 75,68"
            fill="none"
            stroke="#23483C"
            strokeWidth="2"
          />
          <line x1="25" y1="42" x2="96" y2="42" stroke="#547D68" strokeWidth="1.75" />
          <line x1="144" y1="38" x2="215" y2="26" stroke="#E9B965" strokeWidth="2" />
          <line x1="148" y1="46" x2="215" y2="54" stroke="#547D68" strokeWidth="1.5" />
        </svg>
      )}
      {motif === 'orbit' && (
        <svg viewBox="0 0 240 80" className="w-full h-full max-w-[220px]" aria-hidden="true">
          <ellipse
            cx="120"
            cy="40"
            rx="68"
            ry="22"
            fill="none"
            stroke="#547D68"
            strokeWidth="1.5"
            transform="rotate(-12 120 40)"
          />
          <circle cx="120" cy="40" r="10" fill="#23483C" />
          <circle cx="176" cy="28" r="5" fill="#E9B965" />
        </svg>
      )}
      {motif === 'arch' && (
        <svg viewBox="0 0 240 80" className="w-full h-full max-w-[220px]" aria-hidden="true">
          <path
            d="M70 70 V38 A50 32 0 0 1 170 38 V70"
            fill="none"
            stroke="#23483C"
            strokeWidth="2"
          />
          <path
            d="M95 70 V42 A25 18 0 0 1 145 42 V70"
            fill="none"
            stroke="#547D68"
            strokeWidth="1.5"
          />
          <circle cx="120" cy="24" r="4" fill="#E9B965" />
        </svg>
      )}
      {motif === 'grid' && (
        <svg viewBox="0 0 240 80" className="w-full h-full max-w-[220px]" aria-hidden="true">
          <rect x="75" y="16" width="90" height="48" rx="4" fill="none" stroke="#23483C" strokeWidth="1.8" />
          <line x1="105" y1="16" x2="105" y2="64" stroke="#547D68" strokeWidth="1.2" />
          <line x1="135" y1="16" x2="135" y2="64" stroke="#547D68" strokeWidth="1.2" />
          <line x1="75" y1="40" x2="165" y2="40" stroke="#547D68" strokeWidth="1.2" />
          <rect x="109" y="20" width="22" height="16" fill="#E9B965" />
        </svg>
      )}
      {motif === 'botanical' && (
        <svg viewBox="0 0 240 80" className="w-full h-full max-w-[220px]" aria-hidden="true">
          <path d="M120 68 V16" stroke="#23483C" strokeWidth="1.8" strokeLinecap="round" />
          <path
            d="M120 50 C96 48, 86 34, 96 22 C110 24, 118 36, 120 50 Z"
            fill="none"
            stroke="#547D68"
            strokeWidth="1.6"
          />
          <path
            d="M120 40 C144 38, 154 24, 144 12 C130 14, 122 26, 120 40 Z"
            fill="#E9B965"
            fillOpacity="0.85"
          />
        </svg>
      )}
    </div>
  );
}

export function ResourceCard({ resource, showVisualHeader = false }: ResourceCardProps) {
  const { isSaved, toggleSave, openReader } = useElio();
  const [imageFailed, setImageFailed] = useState(false);
  const saved = isSaved(resource.id);

  const hasValidThumb = Boolean(resource.imageUrl) && !imageFailed;

  return (
    <article className="bg-white dark:bg-[#1D2520] border border-[#E5E3DA] dark:border-[#344239] rounded-xl overflow-hidden flex flex-col justify-between transition-colors hover:border-[#547D68]/70 dark:hover:border-[#8EB79A]/70">
      <div>
        {hasValidThumb ? (
          <div className="h-36 w-full bg-[#E5EEE7]/50 dark:bg-[#26312A]/50 border-b border-[#E5E3DA] dark:border-[#344239] overflow-hidden">
            <img
              src={resource.imageUrl}
              alt={resource.title}
              referrerPolicy="no-referrer"
              loading="lazy"
              onError={() => setImageFailed(true)}
              className="w-full h-full object-cover"
            />
          </div>
        ) : (
          showVisualHeader && <MotifArtwork motif={resource.visualMotif} />
        )}

        <div className="p-5">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#777970] dark:text-[#B0B9B1]">
            <span className="font-semibold text-[#23483C] dark:text-[#A8C9B1]">{resource.type}</span>
            {resource.difficulty && (
              <>
                <span aria-hidden="true">·</span>
                <span>{resource.difficulty}</span>
              </>
            )}
            {resource.durationLabel && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">{resource.durationLabel}</span>
              </>
            )}
            {resource.publishedLabel && (
              <>
                <span aria-hidden="true">·</span>
                <span>{resource.publishedLabel}</span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span
              className={
                resource.isDemo
                  ? 'text-[#777970] dark:text-[#B0B9B1]'
                  : 'text-[#547D68] dark:text-[#8EB79A] font-medium'
              }
            >
              {resource.isDemo
                ? 'Demo sample'
                : resource.bookMeta
                  ? 'Google Books'
                  : resource.archiveMeta
                    ? 'Internet Archive'
                    : resource.researchMeta
                      ? 'Academic Paper'
                      : resource.videoMeta
                        ? resource.videoMeta.sourceLabel
                        : 'Live RSS'}
            </span>
          </div>

          <h3 className="mt-2 font-serif text-lg font-semibold leading-snug text-[#242822] dark:text-[#F1F3EF]">
            <button
              type="button"
              onClick={() => openReader({ kind: 'resource', item: resource })}
              className="text-left hover:text-[#23483C] dark:hover:text-[#A8C9B1] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#23483C] dark:focus-visible:outline-[#A8C9B1]"
            >
              {resource.title}
            </button>
          </h3>

          <p className="mt-2 text-sm leading-relaxed text-[#777970] dark:text-[#B0B9B1] line-clamp-3">
            {resource.description}
          </p>
        </div>
      </div>

      <div className="px-5 pb-4 pt-3 border-t border-[#E5E3DA]/70 dark:border-[#344239]/70 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs font-medium text-[#242822] dark:text-[#F1F3EF] truncate">{resource.source}</p>
          <p className="text-[11px] text-[#777970] dark:text-[#B0B9B1] truncate">
            {resource.author ? `${resource.author} · ${resource.topic}` : resource.topic}
          </p>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() =>
              void toggleSave(resource.id, { kind: 'resource', item: resource })
            }
            aria-label={
              saved
                ? `Remove ${resource.title} from library`
                : `Save ${resource.title} to library`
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
            <span className="hidden sm:inline">{saved ? 'Saved' : 'Save'}</span>
          </button>

          {resource.url ? (
            <a
              href={resource.url}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Open original article: ${resource.title}`}
              className="min-h-[44px] min-w-[44px] px-2.5 inline-flex items-center justify-center rounded-lg text-[#547D68] dark:text-[#8EB79A] hover:text-[#23483C] dark:hover:text-[#A8C9B1] hover:bg-[#FAF8F3] dark:hover:bg-[#26312A] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#23483C] dark:focus-visible:outline-[#A8C9B1]"
            >
              <ExternalLink className="w-4 h-4" aria-hidden="true" />
            </a>
          ) : (
            <button
              type="button"
              onClick={() => openReader({ kind: 'resource', item: resource })}
              aria-label={`Open brief for ${resource.title}`}
              className="min-h-[44px] min-w-[44px] px-2.5 inline-flex items-center justify-center rounded-lg text-[#547D68] dark:text-[#8EB79A] hover:text-[#23483C] dark:hover:text-[#A8C9B1] hover:bg-[#FAF8F3] dark:hover:bg-[#26312A] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#23483C] dark:focus-visible:outline-[#A8C9B1]"
            >
              <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
