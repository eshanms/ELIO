import { AlertCircle, ArrowRight, Clock, Mic, RefreshCw, Sparkles } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { GlobalSearch } from '../components/GlobalSearch.tsx';
import { LoadingState } from '../components/LoadingState.tsx';
import { NewsCard } from '../components/NewsCard.tsx';
import { ResourceCard } from '../components/ResourceCard.tsx';
import { TopicCard } from '../components/TopicCard.tsx';
import { useElio } from '../context/ElioContext.tsx';
import {
  DEMO_RESOURCES,
  SEARCH_SUGGESTIONS,
  TRENDING_TOPICS,
} from '../data/demoData.ts';
import type {
  DiscoveryResponse,
  LearningResource,
  NewsDiscoveryResponse,
  NewsStory,
} from '../types/elio.ts';

export function HomePage() {
  const [query, setQuery] = useState('');
  const navigate = useNavigate();
  const { recentViews, savedIds, openReader, resolveItemById, openAiAssistant } = useElio();

  const [liveResources, setLiveResources] = useState<LearningResource[]>([]);
  const [discoverMeta, setDiscoverMeta] = useState<Pick<
    DiscoveryResponse,
    'mode' | 'sourcesUsed' | 'failedSources'
  > | null>(null);
  const [isLoadingDiscover, setIsLoadingDiscover] = useState(true);
  const [discoverError, setDiscoverError] = useState<string | null>(null);

  const [liveNews, setLiveNews] = useState<NewsStory[]>([]);
  const [newsMeta, setNewsMeta] = useState<Pick<
    NewsDiscoveryResponse,
    'mode' | 'sourcesUsed' | 'failedSources'
  > | null>(null);
  const [isLoadingNews, setIsLoadingNews] = useState(true);
  const [newsError, setNewsError] = useState<string | null>(null);

  const loadHomeFeeds = useCallback(async (signal?: AbortSignal) => {
    setIsLoadingDiscover(true);
    setIsLoadingNews(true);
    setDiscoverError(null);
    setNewsError(null);

    const [discoverResult, newsResult] = await Promise.allSettled([
      fetch('/api/discover?limit=6', { signal }),
      fetch('/api/news/live?limit=3', { signal }),
    ]);

    if (signal?.aborted) return;

    if (discoverResult.status === 'fulfilled' && discoverResult.value.ok) {
      try {
        const data = (await discoverResult.value.json()) as DiscoveryResponse;
        setLiveResources(data.items);
        setDiscoverMeta({
          mode: data.mode,
          sourcesUsed: data.sourcesUsed,
          failedSources: data.failedSources,
        });
      } catch {
        setDiscoverError('Unable to parse discovery feeds right now.');
      }
    } else if (discoverResult.status === 'fulfilled' || discoverResult.status === 'rejected') {
      setDiscoverError('Live discovery feeds are temporarily unavailable.');
    }
    setIsLoadingDiscover(false);

    if (newsResult.status === 'fulfilled' && newsResult.value.ok) {
      try {
        const data = (await newsResult.value.json()) as NewsDiscoveryResponse;
        setLiveNews(data.items);
        setNewsMeta({
          mode: data.mode,
          sourcesUsed: data.sourcesUsed,
          failedSources: data.failedSources,
        });
      } catch {
        setNewsError('Unable to parse live news feeds right now.');
      }
    } else if (newsResult.status === 'fulfilled' || newsResult.status === 'rejected') {
      setNewsError('Live news feeds are temporarily unavailable.');
    }
    setIsLoadingNews(false);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void loadHomeFeeds(controller.signal);
    return () => controller.abort();
  }, [loadHomeFeeds]);

  const handleSearchSubmit = (q: string) => {
    navigate(q ? `/explore?q=${encodeURIComponent(q)}` : '/explore');
  };

  const demoGuides = DEMO_RESOURCES.slice(0, 3);
  const personalizedLive = liveResources.filter((r) => !savedIds.includes(r.id)).slice(0, 2);
  const personalizedFallback = DEMO_RESOURCES.filter((r) => !savedIds.includes(r.id)).slice(0, 2);
  const personalizedPicks =
    personalizedLive.length > 0 ? personalizedLive : personalizedFallback;
  const usingLivePersonalized = personalizedLive.length > 0;

  return (
    <div className="space-y-12">
      {/* Editorial Hero & Voice-First Search */}
      <section aria-labelledby="home-hero-heading" className="pt-2 sm:pt-4 space-y-6">
        <div className="max-w-3xl space-y-3">
          <p className="text-xs font-medium text-[#547D68] dark:text-[#8EB79A]">
            ELIO Knowledge Companion · Live RSS &amp; Google News Discovery
          </p>
          <h1
            id="home-hero-heading"
            className="font-serif text-3xl sm:text-4xl lg:text-5xl font-semibold tracking-tight text-[#242822] dark:text-[#F1F3EF] leading-[1.15] text-balance"
          >
            Good morning. What are you curious about today?
          </h1>
          <p className="text-base text-[#777970] dark:text-[#B0B9B1] leading-relaxed max-w-2xl">
            Ask a question by voice or text to discover real articles, research reports, and
            live news across trusted publications in one calm space.
          </p>
        </div>

        <div className="max-w-3xl space-y-3">
          <GlobalSearch
            value={query}
            onChange={setQuery}
            onSubmit={handleSearchSubmit}
            prominent
            placeholder="Explore any topic, ask a question, or discover something new..."
          />

          <div className="flex items-center gap-2 flex-wrap pt-1">
            <span className="text-xs text-[#777970] dark:text-[#B0B9B1]">Try asking:</span>
            {SEARCH_SUGGESTIONS.slice(0, 3).map((suggestion) => (
              <button
                key={suggestion}
                type="button"
                onClick={() => handleSearchSubmit(suggestion)}
                className="min-h-[36px] px-3 py-1 rounded-lg bg-white dark:bg-[#1D2520] border border-[#E5E3DA] dark:border-[#344239] text-xs text-[#242822] dark:text-[#F1F3EF] hover:border-[#547D68] dark:hover:border-[#8EB79A] hover:text-[#23483C] dark:hover:text-[#A8C9B1] transition-colors text-left"
              >
                {suggestion}
              </button>
            ))}
            <button
              type="button"
              onClick={() =>
                openAiAssistant({
                  topic: query.trim(),
                  action: 'explain',
                  level: 'Beginner',
                })
              }
              className="min-h-[36px] px-3 py-1 rounded-lg bg-[#E5EEE7] dark:bg-[#26312A] border border-[#547D68]/30 dark:border-[#8EB79A]/40 text-xs font-medium text-[#23483C] dark:text-[#A8C9B1] hover:bg-[#D7E6DB] dark:hover:bg-[#1D2520] transition-colors inline-flex items-center gap-1.5"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#547D68] dark:text-[#8EB79A]" aria-hidden="true" />
              <span>{query.trim() ? `Explain "${query.trim()}" with AI` : 'Explain a topic with AI'}</span>
            </button>
            <Link
              to={query.trim() ? `/voice?topic=${encodeURIComponent(query.trim())}` : '/voice'}
              className="min-h-[36px] px-3 py-1 rounded-lg bg-[#23483C] dark:bg-[#A8C9B1] text-white dark:text-[#141916] text-xs font-medium hover:bg-[#1B382F] dark:hover:bg-[#8EB79A] transition-colors inline-flex items-center gap-1.5"
            >
              <Mic className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Talk to ELIO</span>
            </Link>
          </div>
        </div>
      </section>

      {/* Today's Live Discoveries */}
      <section aria-labelledby="discoveries-heading" className="space-y-5">
        <div className="flex items-baseline justify-between gap-4 border-b border-[#E5E3DA] dark:border-[#344239] pb-3">
          <div>
            <h2
              id="discoveries-heading"
              className="font-serif text-xl sm:text-2xl font-semibold text-[#242822] dark:text-[#F1F3EF]"
            >
              Today&apos;s Live Discoveries
            </h2>
            <p className="text-xs text-[#777970] dark:text-[#B0B9B1] mt-0.5">
              {discoverMeta && discoverMeta.sourcesUsed.length > 0
                ? `Fresh articles and research from ${discoverMeta.sourcesUsed.slice(0, 4).join(', ')}`
                : 'Real articles and research briefs from curated RSS publishers'}
            </p>
          </div>
          <Link
            to="/explore"
            className="inline-flex items-center gap-1 text-sm font-medium text-[#23483C] dark:text-[#A8C9B1] hover:underline whitespace-nowrap shrink-0"
          >
            <span>Explore all</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </div>

        {discoverMeta?.mode === 'partial' && discoverMeta.failedSources.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-lg bg-[#E5EEE7]/55 dark:bg-[#26312A]/60 border border-[#E5E3DA] dark:border-[#344239] text-xs text-[#242822] dark:text-[#F1F3EF]">
            <span className="inline-flex items-center gap-1.5">
              <AlertCircle className="w-4 h-4 text-[#547D68] dark:text-[#8EB79A] shrink-0" aria-hidden="true" />
              Some feeds didn&apos;t respond ({discoverMeta.failedSources.map((f) => f.sourceName).join(', ')}). Showing available live articles.
            </span>
            <button
              type="button"
              onClick={() => void loadHomeFeeds()}
              className="font-medium text-[#23483C] dark:text-[#A8C9B1] hover:underline inline-flex items-center gap-1"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Retry</span>
            </button>
          </div>
        )}

        {isLoadingDiscover ? (
          <LoadingState count={3} label="Fetching live RSS discoveries" />
        ) : discoverError || liveResources.length === 0 ? (
          <div className="bg-white dark:bg-[#1D2520] border border-[#E5E3DA] dark:border-[#344239] rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="font-serif text-base font-semibold text-[#242822] dark:text-[#F1F3EF]">
                {discoverError ?? 'No live RSS articles were returned right now'}
              </p>
              <p className="text-xs text-[#777970] dark:text-[#B0B9B1]">
                Check your connection or retry fetching publisher feeds. Sample learning guides
                remain available below.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void loadHomeFeeds()}
              className="min-h-[44px] px-4 py-2 rounded-lg bg-[#23483C] dark:bg-[#A8C9B1] text-white dark:text-[#141916] text-sm font-medium hover:bg-[#1B382F] dark:hover:bg-[#8EB79A] transition-colors inline-flex items-center justify-center gap-2 shrink-0"
            >
              <RefreshCw className="w-4 h-4" aria-hidden="true" />
              <span>Retry live feeds</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
            {liveResources.map((resource, idx) => (
              <ResourceCard
                key={resource.id}
                resource={resource}
                showVisualHeader={idx < 3}
              />
            ))}
          </div>
        )}
      </section>

      {/* Trending Topics */}
      <section aria-labelledby="topics-heading" className="space-y-5">
        <div className="flex items-baseline justify-between gap-4 border-b border-[#E5E3DA] dark:border-[#344239] pb-3">
          <div>
            <h2
              id="topics-heading"
              className="font-serif text-xl sm:text-2xl font-semibold text-[#242822] dark:text-[#F1F3EF]"
            >
              Trending Topics
            </h2>
            <p className="text-xs text-[#777970] dark:text-[#B0B9B1] mt-0.5">
              Select a topic to search live RSS and Google News coverage
            </p>
          </div>
          <Link
            to="/explore"
            className="inline-flex items-center gap-1 text-sm font-medium text-[#23483C] dark:text-[#A8C9B1] hover:underline whitespace-nowrap shrink-0"
          >
            <span>Browse Explore</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {TRENDING_TOPICS.slice(0, 6).map((topic) => (
            <TopicCard key={topic.id} topic={topic} />
          ))}
        </div>
      </section>

      {/* Continue Exploring & Personalized Discovery */}
      <section
        aria-label="Personal curiosity workspace"
        className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch"
      >
        <div className="lg:col-span-6 bg-white dark:bg-[#1D2520] border border-[#E5E3DA] dark:border-[#344239] rounded-xl p-5 sm:p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-serif text-lg sm:text-xl font-semibold text-[#242822] dark:text-[#F1F3EF] inline-flex items-center gap-2">
                <Clock className="w-4 h-4 text-[#547D68] dark:text-[#8EB79A]" aria-hidden="true" />
                <span>Continue Exploring</span>
              </h2>
              <Link
                to="/library?tab=Recently%20Viewed"
                className="text-xs font-medium text-[#23483C] dark:text-[#A8C9B1] hover:underline whitespace-nowrap"
              >
                View history
              </Link>
            </div>
            <p className="text-xs text-[#777970] dark:text-[#B0B9B1] mt-1">
              Recently opened articles, live stories, and sample briefs
            </p>

            <ul className="mt-4 divide-y divide-[#E5E3DA] dark:divide-[#344239]">
              {recentViews.slice(0, 3).map((entry) => {
                const target =
                  resolveItemById(entry.itemId) ??
                  (() => {
                    const liveRes = liveResources.find((r) => r.id === entry.itemId);
                    if (liveRes) return { kind: 'resource' as const, item: liveRes };
                    const liveSt = liveNews.find((n) => n.id === entry.itemId);
                    if (liveSt) return { kind: 'news' as const, item: liveSt };
                    return null;
                  })();
                const isLiveEntry = entry.itemId.startsWith('rss-');
                return (
                  <li key={entry.itemId} className="py-3 first:pt-1 last:pb-0">
                    <button
                      type="button"
                      disabled={!target}
                      onClick={() => target && openReader(target)}
                      className="w-full text-left group flex items-center justify-between gap-3 min-h-[44px] disabled:opacity-70"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[#242822] dark:text-[#F1F3EF] group-hover:text-[#23483C] dark:group-hover:text-[#A8C9B1] truncate">
                          {entry.title}
                        </p>
                        <p className="text-xs text-[#777970] dark:text-[#B0B9B1] truncate">
                          {isLiveEntry
                            ? entry.itemType === 'news'
                              ? 'Live news'
                              : 'Live RSS'
                            : entry.itemType === 'news'
                              ? 'Sample story'
                              : 'Demo resource'}{' '}
                          · {entry.source}
                        </p>
                      </div>
                      <ArrowRight
                        className="w-4 h-4 text-[#777970] dark:text-[#B0B9B1] group-hover:text-[#23483C] dark:group-hover:text-[#A8C9B1] shrink-0"
                        aria-hidden="true"
                      />
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>

        <div className="lg:col-span-6 bg-[#E5EEE7]/55 dark:bg-[#26312A]/60 border border-[#E5E3DA] dark:border-[#344239] rounded-xl p-5 sm:p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-serif text-lg sm:text-xl font-semibold text-[#23483C] dark:text-[#A8C9B1] inline-flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#547D68] dark:text-[#8EB79A]" aria-hidden="true" />
                <span>Personalized Discovery</span>
              </h2>
              <span className="text-xs text-[#547D68] dark:text-[#8EB79A]">
                {usingLivePersonalized ? 'Live RSS picks' : 'Demo sample match'}
              </span>
            </div>
            <p className="text-xs text-[#777970] dark:text-[#B0B9B1] mt-1">
              Suggested next reads not yet in your library ({savedIds.length} saved)
            </p>

            <div className="mt-4 space-y-3">
              {personalizedPicks.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => openReader({ kind: 'resource', item })}
                  className="w-full text-left bg-white dark:bg-[#1D2520] border border-[#E5E3DA] dark:border-[#344239] rounded-xl p-4 hover:border-[#547D68] dark:hover:border-[#8EB79A] transition-colors block"
                >
                  <p className="text-xs text-[#547D68] dark:text-[#8EB79A] font-medium">
                    {item.type} · {item.source}
                    {item.publishedLabel ? ` · ${item.publishedLabel}` : ''}
                  </p>
                  <p className="mt-1 font-serif text-base font-semibold text-[#242822] dark:text-[#F1F3EF]">
                    {item.title}
                  </p>
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Latest Live News */}
      <section aria-labelledby="latest-news-heading" className="space-y-5">
        <div className="flex items-baseline justify-between gap-4 border-b border-[#E5E3DA] dark:border-[#344239] pb-3">
          <div>
            <h2
              id="latest-news-heading"
              className="font-serif text-xl sm:text-2xl font-semibold text-[#242822] dark:text-[#F1F3EF]"
            >
              Latest Live News
            </h2>
            <p className="text-xs text-[#777970] dark:text-[#B0B9B1] mt-0.5">
              {newsMeta && newsMeta.sourcesUsed.length > 0
                ? `Current headlines from ${newsMeta.sourcesUsed.slice(0, 4).join(', ')}`
                : 'Real-time headlines from Google News RSS and curated world publishers'}
            </p>
          </div>
          <Link
            to="/news"
            className="inline-flex items-center gap-1 text-sm font-medium text-[#23483C] dark:text-[#A8C9B1] hover:underline whitespace-nowrap shrink-0"
          >
            <span>Open News Desk</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </div>

        {isLoadingNews ? (
          <LoadingState count={3} label="Fetching live news headlines" />
        ) : newsError || liveNews.length === 0 ? (
          <div className="bg-white dark:bg-[#1D2520] border border-[#E5E3DA] dark:border-[#344239] rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="font-serif text-base font-semibold text-[#242822] dark:text-[#F1F3EF]">
                {newsError ?? 'Live news headlines are temporarily unavailable'}
              </p>
              <p className="text-xs text-[#777970] dark:text-[#B0B9B1]">
                Try refreshing live feeds or open the News Desk to filter by category or browse
                the clearly labelled sample archive.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void loadHomeFeeds()}
              className="min-h-[44px] px-4 py-2 rounded-lg border border-[#E5E3DA] dark:border-[#344239] bg-[#FAF8F3] dark:bg-[#141916] text-sm font-medium text-[#23483C] dark:text-[#A8C9B1] hover:border-[#547D68] dark:hover:border-[#8EB79A] transition-colors inline-flex items-center justify-center gap-2 shrink-0"
            >
              <RefreshCw className="w-4 h-4" aria-hidden="true" />
              <span>Retry news</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
            {liveNews.map((story) => (
              <NewsCard key={story.id} story={story} />
            ))}
          </div>
        )}
      </section>

      {/* Clearly Labelled Demo Learning Guides */}
      <section aria-labelledby="recommended-heading" className="space-y-5">
        <div className="flex items-baseline justify-between gap-4 border-b border-[#E5E3DA] dark:border-[#344239] pb-3">
          <div>
            <h2
              id="recommended-heading"
              className="font-serif text-xl sm:text-2xl font-semibold text-[#242822] dark:text-[#F1F3EF]"
            >
              Demo Learning Guides
            </h2>
            <p className="text-xs text-[#777970] dark:text-[#B0B9B1] mt-0.5">
              Offline-ready sample courses, videos, and essays included with ELIO
            </p>
          </div>
          <Link
            to="/listen"
            className="inline-flex items-center gap-1 text-sm font-medium text-[#23483C] dark:text-[#A8C9B1] hover:underline whitespace-nowrap shrink-0"
          >
            <span>Listen instead</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
          {demoGuides.map((resource) => (
            <ResourceCard key={resource.id} resource={resource} />
          ))}
        </div>
      </section>
    </div>
  );
}
