import { AlertCircle, Mic, RefreshCw } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CategoryTabs } from '../components/CategoryTabs.tsx';
import { EmptyState } from '../components/EmptyState.tsx';
import { GlobalSearch } from '../components/GlobalSearch.tsx';
import { LoadingState } from '../components/LoadingState.tsx';
import { NewsCard } from '../components/NewsCard.tsx';
import { useElio } from '../context/ElioContext.tsx';
import { DEMO_NEWS } from '../data/demoData.ts';
import type {
  FeedIssue,
  FeedSourceInfo,
  NewsCategory,
  NewsDiscoveryResponse,
  NewsStory,
} from '../types/elio.ts';

const NEWS_CATEGORIES: readonly ('All' | NewsCategory)[] = [
  'All',
  'Technology',
  'Science',
  'Education',
  'India',
  'World',
  'Environment',
];

const DATE_FILTERS = [
  { id: 'all', label: 'Any time' },
  { id: '24h', label: 'Past 24h' },
  { id: '7d', label: 'Past 7 days' },
  { id: '30d', label: 'Past 30 days' },
] as const;

type DateFilterId = (typeof DATE_FILTERS)[number]['id'];

export function NewsPage() {
  const { lastVoiceSearch } = useElio();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialQuery = searchParams.get('q') ?? '';
  const initialCategory = searchParams.get('category');
  const resolvedInitialCategory: 'All' | NewsCategory =
    initialCategory && (NEWS_CATEGORIES as readonly string[]).includes(initialCategory)
      ? (initialCategory as NewsCategory)
      : 'All';

  const [query, setQuery] = useState(initialQuery);
  const [debouncedQuery, setDebouncedQuery] = useState(initialQuery.trim());
  const [category, setCategory] = useState<'All' | NewsCategory>(resolvedInitialCategory);
  const [sourceFilter, setSourceFilter] = useState<string>('all');
  const [dateFilter, setDateFilter] = useState<DateFilterId>('all');

  const [sources, setSources] = useState<FeedSourceInfo[]>([]);
  const [stories, setStories] = useState<NewsStory[]>([]);
  const [mode, setMode] = useState<NewsDiscoveryResponse['mode']>('live');
  const [sourcesUsed, setSourcesUsed] = useState<string[]>([]);
  const [failedSources, setFailedSources] = useState<FeedIssue[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [showSampleArchive, setShowSampleArchive] = useState(false);

  useEffect(() => {
    const qParam = searchParams.get('q');
    const catParam = searchParams.get('category');
    if (qParam !== null) {
      setQuery(qParam);
      setDebouncedQuery(qParam.trim());
    }
    if (catParam && (NEWS_CATEGORIES as readonly string[]).includes(catParam)) {
      setCategory(catParam as NewsCategory);
    }
  }, [searchParams]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(query.trim());
    }, 300);
    return () => window.clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/sources', { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { items?: FeedSourceInfo[] } | null) => {
        if (data?.items) {
          setSources(data.items);
        }
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, []);

  const fetchLiveNews = useCallback(
    async (signal?: AbortSignal) => {
      setIsLoading(true);
      setFetchError(null);

      const params = new URLSearchParams();
      if (debouncedQuery) params.set('q', debouncedQuery);
      if (category !== 'All') params.set('category', category);
      if (sourceFilter && sourceFilter !== 'all') params.set('source', sourceFilter);
      if (dateFilter !== 'all') params.set('date', dateFilter);
      params.set('limit', '18');

      try {
        const res = await fetch(`/api/news/live?${params.toString()}`, { signal });
        if (!res.ok) {
          throw new Error(`Status ${res.status}`);
        }
        const data = (await res.json()) as NewsDiscoveryResponse;
        if (signal?.aborted) return;
        setStories(data.items);
        setMode(data.mode);
        setSourcesUsed(data.sourcesUsed);
        setFailedSources(data.failedSources);
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setFetchError('Unable to reach live news feeds right now.');
        setStories([]);
      } finally {
        if (!signal?.aborted) {
          setIsLoading(false);
        }
      }
    },
    [category, dateFilter, debouncedQuery, sourceFilter]
  );

  useEffect(() => {
    const controller = new AbortController();
    void fetchLiveNews(controller.signal);
    return () => controller.abort();
  }, [fetchLiveNews]);

  const leadStory = stories[0];
  const secondaryStories = stories.slice(1);

  const resetFilters = () => {
    setQuery('');
    setDebouncedQuery('');
    setCategory('All');
    setSourceFilter('all');
    setDateFilter('all');
    setSearchParams({});
  };

  const handleNewsSubmit = (submitted: string) => {
    const trimmed = submitted.trim();
    setQuery(trimmed);
    setDebouncedQuery(trimmed);
    if (trimmed) {
      setSearchParams({ q: trimmed });
    } else {
      setSearchParams({});
    }
  };

  return (
    <div className="space-y-8">
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div className="space-y-1.5">
            <p className="text-xs font-medium text-[#547D68] dark:text-[#8EB79A]">
              Live RSS &amp; Google News · Verified Publisher Attribution
            </p>
            <h1 className="font-serif text-3xl font-semibold text-[#242822] dark:text-[#F1F3EF]">
              Editorial News Desk
            </h1>
            <p className="text-sm text-[#777970] dark:text-[#B0B9B1] max-w-2xl leading-relaxed">
              Live headlines aggregated from Google News RSS and curated science, technology,
              environment, and world publications.
            </p>
          </div>
          <p className="text-xs text-[#777970] dark:text-[#B0B9B1] font-mono tabular-nums shrink-0">
            {isLoading
              ? 'Loading headlines...'
              : `${stories.length} live ${stories.length === 1 ? 'story' : 'stories'}`}
          </p>
        </div>

        {lastVoiceSearch && lastVoiceSearch.category === 'news' && lastVoiceSearch.query && (
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-xl bg-[#E5EEE7]/70 dark:bg-[#26312A] border border-[#547D68]/30 dark:border-[#8EB79A]/40 text-xs">
            <span className="text-[#242822] dark:text-[#F1F3EF]">
              Voice briefing context: <strong>{lastVoiceSearch.query}</strong>
              {lastVoiceSearch.items.length > 0
                ? ` · ${lastVoiceSearch.items.length} stories queued`
                : ''}
            </span>
            <Link
              to={`/voice?topic=${encodeURIComponent(lastVoiceSearch.query)}`}
              className="inline-flex items-center gap-1.5 font-semibold text-[#23483C] dark:text-[#A8C9B1] hover:underline"
            >
              <Mic className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Continue in Voice Mode</span>
            </Link>
          </div>
        )}

        <GlobalSearch
          value={query}
          onChange={setQuery}
          onSubmit={handleNewsSubmit}
          placeholder="Search live news by topic, country, or publication..."
          ariaLabel="Search live news stories"
        />

        <CategoryTabs
          options={NEWS_CATEGORIES}
          active={category}
          onChange={setCategory}
          ariaLabel="Filter live news by category"
        />

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2 overflow-x-auto scrollbar-hide pb-1">
            <span className="text-xs text-[#777970] dark:text-[#B0B9B1] shrink-0">Published:</span>
            {DATE_FILTERS.map((df) => {
              const selected = dateFilter === df.id;
              return (
                <button
                  key={df.id}
                  type="button"
                  onClick={() => setDateFilter(df.id)}
                  className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    selected
                      ? 'bg-[#E5EEE7] dark:bg-[#26312A] text-[#23483C] dark:text-[#A8C9B1]'
                      : 'bg-transparent text-[#777970] dark:text-[#B0B9B1] hover:text-[#242822] dark:hover:text-[#F1F3EF] hover:bg-white dark:hover:bg-[#1D2520]'
                  }`}
                >
                  {df.label}
                </button>
              );
            })}
          </div>

          <label className="flex items-center gap-2 shrink-0">
            <span className="text-xs text-[#777970] dark:text-[#B0B9B1]">Source:</span>
            <select
              value={sourceFilter}
              onChange={(e) => setSourceFilter(e.target.value)}
              aria-label="Filter news by source"
              className="min-h-[40px] px-3 py-1.5 rounded-lg bg-white dark:bg-[#1D2520] border border-[#E5E3DA] dark:border-[#344239] text-xs font-medium text-[#242822] dark:text-[#F1F3EF] focus:outline-none focus:border-[#547D68] dark:focus:border-[#8EB79A]"
            >
              <option value="all">All news sources</option>
              {sources.map((src) => (
                <option key={src.id} value={src.id}>
                  {src.name}
                </option>
              ))}
            </select>
          </label>
        </div>
      </section>

      {mode === 'partial' && failedSources.length > 0 && !isLoading && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-lg bg-[#E5EEE7]/55 dark:bg-[#26312A]/60 border border-[#E5E3DA] dark:border-[#344239] text-xs text-[#242822] dark:text-[#F1F3EF]">
          <span className="inline-flex items-center gap-1.5">
            <AlertCircle className="w-4 h-4 text-[#547D68] dark:text-[#8EB79A] shrink-0" aria-hidden="true" />
            Some news feeds were unreachable ({failedSources.map((f) => f.sourceName).join(', ')}).
            Showing stories from {sourcesUsed.length} active feeds.
          </span>
          <button
            type="button"
            onClick={() => void fetchLiveNews()}
            className="font-medium text-[#23483C] dark:text-[#A8C9B1] hover:underline inline-flex items-center gap-1"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Retry</span>
          </button>
        </div>
      )}

      {isLoading ? (
        <LoadingState count={6} label="Loading live news desk" />
      ) : fetchError || mode === 'unavailable' ? (
        <div className="bg-white dark:bg-[#1D2520] border border-[#E5E3DA] dark:border-[#344239] rounded-xl p-8 text-center max-w-lg mx-auto space-y-4">
          <h2 className="font-serif text-lg font-semibold text-[#242822] dark:text-[#F1F3EF]">
            Live news feeds are currently unavailable
          </h2>
          <p className="text-sm text-[#777970] dark:text-[#B0B9B1] leading-relaxed">
            {fetchError ??
              'External RSS news providers could not be reached. Please retry or open the clearly labelled sample archive below.'}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => void fetchLiveNews()}
              className="min-h-[44px] px-4 py-2 rounded-lg bg-[#23483C] dark:bg-[#A8C9B1] text-white dark:text-[#141916] text-sm font-medium hover:bg-[#1B382F] dark:hover:bg-[#8EB79A] transition-colors inline-flex items-center gap-2"
            >
              <RefreshCw className="w-4 h-4" aria-hidden="true" />
              <span>Retry live news</span>
            </button>
            <button
              type="button"
              onClick={() => setShowSampleArchive(true)}
              className="min-h-[44px] px-4 py-2 rounded-lg border border-[#E5E3DA] dark:border-[#344239] text-sm font-medium text-[#23483C] dark:text-[#A8C9B1] hover:border-[#547D68] dark:hover:border-[#8EB79A] transition-colors"
            >
              View sample archive
            </button>
          </div>
        </div>
      ) : stories.length === 0 ? (
        <EmptyState
          title="No live stories match this filter"
          description="Try broadening your search query, choosing All categories, or expanding the date window."
          actionLabel="Reset filters"
          onAction={resetFilters}
        />
      ) : (
        <div className="space-y-6">
          {leadStory && (
            <section aria-label="Lead live story">
              <NewsCard story={leadStory} featured />
            </section>
          )}

          {secondaryStories.length > 0 && (
            <section
              aria-label="More live stories"
              className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5"
            >
              {secondaryStories.map((story) => (
                <NewsCard key={story.id} story={story} />
              ))}
            </section>
          )}
        </div>
      )}

      {/* Strictly separated Sample Demo Archive */}
      <section className="pt-6 border-t border-[#E5E3DA] dark:border-[#344239] space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="font-serif text-lg font-semibold text-[#242822] dark:text-[#F1F3EF]">
              Sample News Archive (Demo Reference)
            </h2>
            <p className="text-xs text-[#777970] dark:text-[#B0B9B1] mt-0.5">
              Static demo stories kept strictly separate from live news
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowSampleArchive((prev) => !prev)}
            aria-expanded={showSampleArchive}
            className="min-h-[44px] px-4 py-2 rounded-lg border border-[#E5E3DA] dark:border-[#344239] bg-white dark:bg-[#1D2520] text-xs font-medium text-[#23483C] dark:text-[#A8C9B1] hover:border-[#547D68] dark:hover:border-[#8EB79A] transition-colors self-start sm:self-auto shrink-0"
          >
            {showSampleArchive ? 'Hide sample archive' : 'Show sample archive'}
          </button>
        </div>

        {showSampleArchive && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
            {DEMO_NEWS.map((story) => (
              <NewsCard key={story.id} story={story} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
