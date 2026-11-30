import {
  AlertCircle,
  Archive,
  BookMarked,
  BookOpen,
  ExternalLink,
  GraduationCap,
  Mic,
  RefreshCw,
  Sparkles,
  Video,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useElio } from '../context/ElioContext.tsx';
import { ArchiveDetailModal } from '../components/ArchiveDetailModal.tsx';
import { ArchiveResourceCard } from '../components/ArchiveResourceCard.tsx';
import { BookCard } from '../components/BookCard.tsx';
import { BookDetailModal } from '../components/BookDetailModal.tsx';
import { CategoryTabs } from '../components/CategoryTabs.tsx';
import { EmptyState } from '../components/EmptyState.tsx';
import { GlobalSearch } from '../components/GlobalSearch.tsx';
import { KnowledgeTopicCard } from '../components/KnowledgeTopicCard.tsx';
import { KnowledgeTopicModal } from '../components/KnowledgeTopicModal.tsx';
import { LoadingState } from '../components/LoadingState.tsx';
import { NewsCard } from '../components/NewsCard.tsx';
import { ResearchPaperCard } from '../components/ResearchPaperCard.tsx';
import { ResearchPaperModal } from '../components/ResearchPaperModal.tsx';
import { ResourceCard } from '../components/ResourceCard.tsx';
import { TopicCard } from '../components/TopicCard.tsx';
import { VideoDetailModal } from '../components/VideoDetailModal.tsx';
import { VideoResourceCard } from '../components/VideoResourceCard.tsx';
import {
  DEMO_NEWS,
  DEMO_RESOURCES,
  SEARCH_SUGGESTIONS,
  TRENDING_TOPICS,
} from '../data/demoData.ts';
import type {
  AcademicResearchPaper,
  ArchiveResource,
  ArchiveSearchResponse,
  BookResource,
  BookSearchResponse,
  DiscoveryResponse,
  EducationalVideo,
  FeedIssue,
  FeedSourceInfo,
  KnowledgeExploreResponse,
  KnowledgeSearchItem,
  KnowledgeSearchResponse,
  LearningResource,
  ResearchProvider,
  ResearchProviderIssue,
  ResearchSearchResponse,
  VideoFeaturedResponse,
  VideoSearchResponse,
} from '../types/elio.ts';
import { extractVoiceSearchTopic } from '../utils/voiceQuery.ts';

const TYPE_TABS = [
  'All',
  'Articles',
  'Videos',
  'Podcasts',
  'Research',
  'Courses',
  'News',
] as const;

type ExploreTab = (typeof TYPE_TABS)[number];

const DATE_FILTERS = [
  { id: 'all', label: 'Any time' },
  { id: '24h', label: 'Past 24h' },
  { id: '7d', label: 'Past 7 days' },
  { id: '30d', label: 'Past 30 days' },
] as const;

type DateFilterId = (typeof DATE_FILTERS)[number]['id'];

const STARTER_KNOWLEDGE_TOPICS = [
  'Artificial intelligence',
  'Quantum computing',
  'Climate change',
  'Black holes',
  'Kerala',
  'Human psychology',
] as const;

const STARTER_RESEARCH_TOPICS = [
  'Artificial intelligence',
  'Climate change',
  'Sleep science',
  'Machine learning',
] as const;

const VIDEO_TOPIC_SUGGESTIONS = [
  'Artificial Intelligence',
  'Machine Learning',
  'Quantum Computing',
  'Physics',
  'Space',
  'Climate Change',
  'Programming',
  'Mathematics',
  'History',
  'Psychology',
] as const;

const STARTER_BOOK_TOPICS = [
  'Quantum computing',
  'Artificial intelligence',
  'Astrophysics',
  'Neuroscience',
] as const;

const STARTER_ARCHIVE_TOPICS = [
  'Astronomy',
  'Classical physics',
  'World history',
  'Computer science',
] as const;

const ARCHIVE_MEDIA_FILTERS = [
  { id: 'all', label: 'All media' },
  { id: 'texts', label: 'Books & Texts' },
  { id: 'audio', label: 'Audio' },
  { id: 'movies', label: 'Films & Lectures' },
  { id: 'education', label: 'Open Education' },
] as const;

type ArchiveMediaFilterId = (typeof ARCHIVE_MEDIA_FILTERS)[number]['id'];

function formatResearchProviderName(provider: ResearchProvider): string {
  if (provider === 'openalex') return 'OpenAlex';
  if (provider === 'semanticscholar') return 'Semantic Scholar';
  return 'Crossref';
}

function mapTabToResourceType(tab: ExploreTab): string {
  switch (tab) {
    case 'Articles':
      return 'Article';
    case 'Videos':
      return 'Video';
    case 'Podcasts':
      return 'Podcast';
    case 'Research':
      return 'Research';
    case 'Courses':
      return 'Course';
    case 'News':
      return 'News';
    default:
      return 'All';
  }
}

export function ExplorePage() {
  const { openAiAssistant, lastVoiceSearch } = useElio();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialQuery = searchParams.get('q') ?? searchParams.get('topic') ?? '';
  const initialTabParam = searchParams.get('tab');
  const resolvedInitialTab: ExploreTab =
    initialTabParam && (TYPE_TABS as readonly string[]).includes(initialTabParam)
      ? (initialTabParam as ExploreTab)
      : 'All';

  const [query, setQuery] = useState(initialQuery);
  const [debouncedQuery, setDebouncedQuery] = useState(initialQuery.trim());
  const [activeTab, setActiveTab] = useState<ExploreTab>(resolvedInitialTab);
  const [sourceFilter, setSourceFilter] = useState<string>('all');
  const [dateFilter, setDateFilter] = useState<DateFilterId>('all');

  // Phase 2.1 RSS discovery state
  const [sources, setSources] = useState<FeedSourceInfo[]>([]);
  const [liveItems, setLiveItems] = useState<LearningResource[]>([]);
  const [mode, setMode] = useState<DiscoveryResponse['mode']>('live');
  const [sourcesUsed, setSourcesUsed] = useState<string[]>([]);
  const [failedSources, setFailedSources] = useState<FeedIssue[]>([]);
  const [cached, setCached] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [showDemoArchive, setShowDemoArchive] = useState(false);

  // Phase 2.2 Wikipedia knowledge search state
  const [wikiResults, setWikiResults] = useState<KnowledgeSearchItem[]>([]);
  const [wikiNextOffset, setWikiNextOffset] = useState<number | undefined>(undefined);
  const [isLoadingWiki, setIsLoadingWiki] = useState(false);
  const [isLoadingMoreWiki, setIsLoadingMoreWiki] = useState(false);
  const [wikiError, setWikiError] = useState<string | null>(null);

  // Phase 2.2 Topic Exploration Trail Modal state
  const [topicTrail, setTopicTrail] = useState<string[]>([]);
  const [isExploringTopic, setIsExploringTopic] = useState(false);
  const [exploreError, setExploreError] = useState<string | null>(null);
  const [exploreData, setExploreData] = useState<KnowledgeExploreResponse | null>(null);

  // Phase 2.3 Academic Research Discovery state
  const [researchResults, setResearchResults] = useState<AcademicResearchPaper[]>([]);
  const [researchPage, setResearchPage] = useState(1);
  const [researchHasMore, setResearchHasMore] = useState(false);
  const [researchMode, setResearchMode] = useState<ResearchSearchResponse['mode']>('live');
  const [researchProvidersUsed, setResearchProvidersUsed] = useState<ResearchProvider[]>([]);
  const [researchFailedProviders, setResearchFailedProviders] = useState<ResearchProviderIssue[]>([]);
  const [isLoadingResearch, setIsLoadingResearch] = useState(false);
  const [isLoadingMoreResearch, setIsLoadingMoreResearch] = useState(false);
  const [researchError, setResearchError] = useState<string | null>(null);
  const [selectedPaper, setSelectedPaper] = useState<AcademicResearchPaper | null>(null);

  // Phase 2.4 Educational Video Discovery state
  const [videoResults, setVideoResults] = useState<EducationalVideo[]>([]);
  const [videoMode, setVideoMode] = useState<'live' | 'curated' | 'curated_fallback' | 'unavailable'>('curated');
  const [videoApiConfigured, setVideoApiConfigured] = useState(false);
  const [videoNextPageToken, setVideoNextPageToken] = useState<string | undefined>(undefined);
  const [videoYoutubeSearchUrl, setVideoYoutubeSearchUrl] = useState<string | undefined>(undefined);
  const [videoMessage, setVideoMessage] = useState<string | undefined>(undefined);
  const [isLoadingVideos, setIsLoadingVideos] = useState(true);
  const [isLoadingMoreVideos, setIsLoadingMoreVideos] = useState(false);
  const [videoError, setVideoError] = useState<string | null>(null);
  const [selectedVideo, setSelectedVideo] = useState<EducationalVideo | null>(null);

  // Phase 2.7 Google Books Discovery state
  const [bookResults, setBookResults] = useState<BookResource[]>([]);
  const [bookPage, setBookPage] = useState(1);
  const [bookHasMore, setBookHasMore] = useState(false);
  const [isLoadingBooks, setIsLoadingBooks] = useState(false);
  const [isLoadingMoreBooks, setIsLoadingMoreBooks] = useState(false);
  const [bookError, setBookError] = useState<string | null>(null);
  const [selectedBook, setSelectedBook] = useState<BookResource | null>(null);

  // Phase 2.7 Internet Archive Discovery state
  const [archiveResults, setArchiveResults] = useState<ArchiveResource[]>([]);
  const [archivePage, setArchivePage] = useState(1);
  const [archiveHasMore, setArchiveHasMore] = useState(false);
  const [archiveMediaFilter, setArchiveMediaFilter] = useState<ArchiveMediaFilterId>('all');
  const [isLoadingArchive, setIsLoadingArchive] = useState(false);
  const [isLoadingMoreArchive, setIsLoadingMoreArchive] = useState(false);
  const [archiveError, setArchiveError] = useState<string | null>(null);
  const [selectedArchiveItem, setSelectedArchiveItem] = useState<ArchiveResource | null>(null);

  const activeTopicTitle =
    topicTrail.length > 0 ? topicTrail[topicTrail.length - 1] : null;

  useEffect(() => {
    const qParam = searchParams.get('q');
    const topicParam = searchParams.get('topic');
    const tabParam = searchParams.get('tab');
    const focusParam = searchParams.get('focus');

    if (qParam !== null) {
      setQuery(qParam);
      setDebouncedQuery(qParam.trim());
    } else if (topicParam !== null) {
      setQuery(topicParam);
      setDebouncedQuery(topicParam.trim());
    }

    if (tabParam && (TYPE_TABS as readonly string[]).includes(tabParam)) {
      setActiveTab(tabParam as ExploreTab);
    }

    if (focusParam && typeof document !== 'undefined') {
      const targetId =
        focusParam === 'research'
          ? 'academic-research-heading'
          : focusParam === 'videos'
            ? 'educational-videos-heading'
            : focusParam === 'books'
              ? 'books-discovery-heading'
              : focusParam === 'knowledge'
                ? 'knowledge-discovery-heading'
                : focusParam === 'rss'
                  ? 'rss-discovery-heading'
                  : null;
      if (targetId) {
        window.setTimeout(() => {
          document.getElementById(targetId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 120);
      }
    }
  }, [searchParams]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(query.trim());
    }, 400);
    return () => window.clearTimeout(timer);
  }, [query]);

  const effectiveQuery = useMemo(
    () => extractVoiceSearchTopic(debouncedQuery) || debouncedQuery,
    [debouncedQuery]
  );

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

  const fetchDiscovery = useCallback(
    async (signal?: AbortSignal) => {
      setIsLoading(true);
      setFetchError(null);

      const params = new URLSearchParams();
      if (effectiveQuery) params.set('q', effectiveQuery);
      const mappedType = mapTabToResourceType(activeTab);
      if (mappedType !== 'All') params.set('type', mappedType);
      if (sourceFilter && sourceFilter !== 'all') params.set('source', sourceFilter);
      if (dateFilter !== 'all') params.set('date', dateFilter);
      params.set('limit', '24');

      try {
        const res = await fetch(`/api/discover?${params.toString()}`, { signal });
        if (!res.ok) {
          throw new Error(`Status ${res.status}`);
        }
        const data = (await res.json()) as DiscoveryResponse;
        if (signal?.aborted) return;
        setLiveItems(data.items);
        setMode(data.mode);
        setSourcesUsed(data.sourcesUsed);
        setFailedSources(data.failedSources);
        setCached(data.cached);
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setFetchError('Unable to reach discovery feeds right now. Please try again.');
        setLiveItems([]);
      } finally {
        if (!signal?.aborted) {
          setIsLoading(false);
        }
      }
    },
    [activeTab, dateFilter, effectiveQuery, sourceFilter]
  );

  useEffect(() => {
    const controller = new AbortController();
    void fetchDiscovery(controller.signal);
    return () => controller.abort();
  }, [fetchDiscovery]);

  const fetchWikipediaSearch = useCallback(
    async (offset = 0, append = false, signal?: AbortSignal) => {
      if (!effectiveQuery) {
        setWikiResults([]);
        setWikiNextOffset(undefined);
        setWikiError(null);
        setIsLoadingWiki(false);
        return;
      }

      if (append) {
        setIsLoadingMoreWiki(true);
      } else {
        setIsLoadingWiki(true);
        setWikiError(null);
      }

      try {
        const params = new URLSearchParams({
          q: effectiveQuery,
          limit: '6',
          offset: String(offset),
        });
        const res = await fetch(`/api/knowledge/search?${params.toString()}`, { signal });
        const data = (await res.json()) as KnowledgeSearchResponse;
        if (signal?.aborted) return;

        if (!res.ok || data.mode === 'unavailable') {
          setWikiError(data.message ?? 'Wikipedia search is temporarily unavailable.');
          if (!append) setWikiResults([]);
          return;
        }

        setWikiResults((prev) => (append ? [...prev, ...data.items] : data.items));
        setWikiNextOffset(data.nextOffset);
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setWikiError('Wikipedia search timed out or is temporarily unavailable.');
        if (!append) setWikiResults([]);
      } finally {
        if (!signal?.aborted) {
          setIsLoadingWiki(false);
          setIsLoadingMoreWiki(false);
        }
      }
    },
    [effectiveQuery]
  );

  useEffect(() => {
    const controller = new AbortController();
    void fetchWikipediaSearch(0, false, controller.signal);
    return () => controller.abort();
  }, [fetchWikipediaSearch]);

  const fetchResearchPapers = useCallback(
    async (page = 1, append = false, signal?: AbortSignal) => {
      if (!effectiveQuery) {
        setResearchResults([]);
        setResearchPage(1);
        setResearchHasMore(false);
        setResearchMode('live');
        setResearchProvidersUsed([]);
        setResearchFailedProviders([]);
        setResearchError(null);
        setIsLoadingResearch(false);
        return;
      }

      if (append) {
        setIsLoadingMoreResearch(true);
      } else {
        setIsLoadingResearch(true);
        setResearchError(null);
      }

      try {
        const params = new URLSearchParams({
          q: effectiveQuery,
          limit: '6',
          page: String(page),
        });
        const res = await fetch(`/api/research/search?${params.toString()}`, { signal });
        const data = (await res.json()) as ResearchSearchResponse;
        if (signal?.aborted) return;

        if (!res.ok || data.mode === 'unavailable') {
          setResearchMode('unavailable');
          setResearchFailedProviders(data.failedProviders ?? []);
          setResearchError(
            data.message ?? 'Academic research providers are temporarily unavailable.'
          );
          if (!append) setResearchResults([]);
          return;
        }

        setResearchMode(data.mode);
        setResearchProvidersUsed(data.providersUsed);
        setResearchFailedProviders(data.failedProviders);
        setResearchPage(data.page);
        setResearchHasMore(data.hasMore);
        setResearchResults((prev) => {
          if (!append) return data.items;
          const seen = new Set(prev.map((p) => p.id));
          return [...prev, ...data.items.filter((p) => !seen.has(p.id))];
        });
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setResearchMode('unavailable');
        setResearchError('Academic research search timed out or is temporarily unavailable.');
        if (!append) setResearchResults([]);
      } finally {
        if (!signal?.aborted) {
          setIsLoadingResearch(false);
          setIsLoadingMoreResearch(false);
        }
      }
    },
    [effectiveQuery]
  );

  useEffect(() => {
    const controller = new AbortController();
    void fetchResearchPapers(1, false, controller.signal);
    return () => controller.abort();
  }, [fetchResearchPapers]);

  const fetchEducationalVideos = useCallback(
    async (pageToken?: string, append = false, signal?: AbortSignal) => {
      if (append) {
        setIsLoadingMoreVideos(true);
      } else {
        setIsLoadingVideos(true);
        setVideoError(null);
      }

      try {
        if (!effectiveQuery) {
          const res = await fetch('/api/videos/featured?limit=6', { signal });
          const data = (await res.json()) as VideoFeaturedResponse;
          if (signal?.aborted) return;

          if (!res.ok) {
            setVideoMode('unavailable');
            setVideoError('Unable to load featured educational videos right now.');
            setVideoResults([]);
            return;
          }

          setVideoMode(data.mode);
          setVideoApiConfigured(data.apiKeyConfigured);
          setVideoResults(data.items);
          setVideoNextPageToken(undefined);
          setVideoYoutubeSearchUrl('https://www.youtube.com/results?search_query=educational+lectures');
          setVideoMessage(data.message);
          return;
        }

        const params = new URLSearchParams({
          q: effectiveQuery,
          limit: '9',
        });
        if (pageToken) {
          params.set('pageToken', pageToken);
        }

        const res = await fetch(`/api/videos/search?${params.toString()}`, { signal });
        const data = (await res.json()) as VideoSearchResponse;
        if (signal?.aborted) return;

        setVideoApiConfigured(Boolean(data.apiKeyConfigured));
        setVideoYoutubeSearchUrl(data.youtubeSearchUrl);

        if (!res.ok || data.mode === 'unavailable') {
          setVideoMode('unavailable');
          setVideoMessage(data.message);
          setVideoError(data.message ?? 'Live educational video search is temporarily unavailable.');
          if (!append) {
            setVideoResults(data.curatedFallbackItems ?? []);
          }
          setVideoNextPageToken(undefined);
          return;
        }

        setVideoMode(data.mode);
        setVideoMessage(data.message);
        setVideoNextPageToken(data.nextPageToken);
        setVideoResults((prev) => {
          if (!append) return data.items;
          const seen = new Set(prev.map((v) => v.id));
          return [...prev, ...data.items.filter((v) => !seen.has(v.id))];
        });
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setVideoMode('unavailable');
        setVideoError('Educational video search timed out or could not be reached.');
        if (!append) setVideoResults([]);
      } finally {
        if (!signal?.aborted) {
          setIsLoadingVideos(false);
          setIsLoadingMoreVideos(false);
        }
      }
    },
    [effectiveQuery]
  );

  useEffect(() => {
    const controller = new AbortController();
    void fetchEducationalVideos(undefined, false, controller.signal);
    return () => controller.abort();
  }, [fetchEducationalVideos]);

  const fetchBooks = useCallback(
    async (page = 1, append = false, signal?: AbortSignal) => {
      if (!effectiveQuery) {
        setBookResults([]);
        setBookPage(1);
        setBookHasMore(false);
        setBookError(null);
        setIsLoadingBooks(false);
        return;
      }

      if (append) {
        setIsLoadingMoreBooks(true);
      } else {
        setIsLoadingBooks(true);
        setBookError(null);
      }

      try {
        const params = new URLSearchParams({
          q: effectiveQuery,
          limit: '6',
          page: String(page),
        });
        const res = await fetch(`/api/books/search?${params.toString()}`, { signal });
        const data = (await res.json()) as BookSearchResponse;
        if (signal?.aborted) return;

        if (!res.ok || data.mode === 'unavailable') {
          setBookError(data.message ?? 'Google Books is temporarily unavailable.');
          if (!append) setBookResults([]);
          setBookHasMore(false);
          return;
        }

        setBookPage(data.page);
        setBookHasMore(data.hasMore);
        setBookResults((prev) => {
          if (!append) return data.items;
          const seen = new Set(prev.map((b) => b.id));
          return [...prev, ...data.items.filter((b) => !seen.has(b.id))];
        });
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setBookError('Google Books search timed out or could not be reached.');
        if (!append) setBookResults([]);
      } finally {
        if (!signal?.aborted) {
          setIsLoadingBooks(false);
          setIsLoadingMoreBooks(false);
        }
      }
    },
    [effectiveQuery]
  );

  useEffect(() => {
    const controller = new AbortController();
    void fetchBooks(1, false, controller.signal);
    return () => controller.abort();
  }, [fetchBooks]);

  const fetchArchiveItems = useCallback(
    async (page = 1, append = false, signal?: AbortSignal) => {
      if (!effectiveQuery) {
        setArchiveResults([]);
        setArchivePage(1);
        setArchiveHasMore(false);
        setArchiveError(null);
        setIsLoadingArchive(false);
        return;
      }

      if (append) {
        setIsLoadingMoreArchive(true);
      } else {
        setIsLoadingArchive(true);
        setArchiveError(null);
      }

      try {
        const params = new URLSearchParams({
          q: effectiveQuery,
          limit: '6',
          page: String(page),
          mediatype: archiveMediaFilter,
        });
        const res = await fetch(`/api/archive/search?${params.toString()}`, { signal });
        const data = (await res.json()) as ArchiveSearchResponse;
        if (signal?.aborted) return;

        if (!res.ok || data.mode === 'unavailable') {
          setArchiveError(data.message ?? 'Internet Archive search is temporarily unavailable.');
          if (!append) setArchiveResults([]);
          setArchiveHasMore(false);
          return;
        }

        setArchivePage(data.page);
        setArchiveHasMore(data.hasMore);
        setArchiveResults((prev) => {
          if (!append) return data.items;
          const seen = new Set(prev.map((a) => a.id));
          return [...prev, ...data.items.filter((a) => !seen.has(a.id))];
        });
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setArchiveError('Internet Archive search timed out or could not be reached.');
        if (!append) setArchiveResults([]);
      } finally {
        if (!signal?.aborted) {
          setIsLoadingArchive(false);
          setIsLoadingMoreArchive(false);
        }
      }
    },
    [archiveMediaFilter, effectiveQuery]
  );

  useEffect(() => {
    const controller = new AbortController();
    void fetchArchiveItems(1, false, controller.signal);
    return () => controller.abort();
  }, [fetchArchiveItems]);

  const loadTopicOverview = useCallback(async (title: string, signal?: AbortSignal) => {
    setIsExploringTopic(true);
    setExploreError(null);
    setExploreData(null);

    try {
      const res = await fetch(
        `/api/knowledge/explore/${encodeURIComponent(title)}?limit=8`,
        { signal }
      );
      const data = (await res.json()) as KnowledgeExploreResponse;
      if (signal?.aborted) return;

      if (res.status === 404 || data.mode === 'not_found') {
        setExploreData(data);
        return;
      }

      if (!res.ok || data.mode === 'unavailable') {
        setExploreError(
          data.message ?? 'Unable to load topic details from Wikipedia right now.'
        );
        return;
      }

      setExploreData(data);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      setExploreError('The request timed out or Wikipedia could not be reached.');
    } finally {
      if (!signal?.aborted) {
        setIsExploringTopic(false);
      }
    }
  }, []);

  useEffect(() => {
    if (!activeTopicTitle) return;
    const controller = new AbortController();
    void loadTopicOverview(activeTopicTitle, controller.signal);
    return () => controller.abort();
  }, [activeTopicTitle, loadTopicOverview]);

  const openKnowledgeTopic = (title: string) => {
    const clean = title.trim();
    if (!clean) return;
    setTopicTrail([clean]);
  };

  const advanceKnowledgeTrail = (nextTitle: string) => {
    const clean = nextTitle.trim();
    if (!clean) return;
    setTopicTrail((prev) => {
      const existingIdx = prev.findIndex(
        (step) => step.toLowerCase() === clean.toLowerCase()
      );
      if (existingIdx !== -1) {
        return prev.slice(0, existingIdx + 1);
      }
      return [...prev, clean];
    });
  };

  const navigateTrailTo = (index: number) => {
    setTopicTrail((prev) => prev.slice(0, Math.max(1, index + 1)));
  };

  const closeKnowledgeModal = () => {
    setTopicTrail([]);
    setExploreData(null);
    setExploreError(null);
  };

  const demoMatches = useMemo(() => {
    const q = effectiveQuery.toLowerCase();
    const mappedType = mapTabToResourceType(activeTab);

    const resources =
      activeTab === 'News'
        ? []
        : DEMO_RESOURCES.filter((item) => {
            if (mappedType !== 'All' && item.type !== mappedType) return false;
            if (!q) return true;
            return `${item.title} ${item.description} ${item.topic} ${item.source} ${item.author}`
              .toLowerCase()
              .includes(q);
          });

    const news =
      activeTab === 'All' || activeTab === 'News'
        ? DEMO_NEWS.filter((story) => {
            if (!q) return true;
            return `${story.headline} ${story.description} ${story.category} ${story.source}`
              .toLowerCase()
              .includes(q);
          })
        : [];

    return { resources, news };
  }, [activeTab, effectiveQuery]);

  const resetFilters = () => {
    setQuery('');
    setDebouncedQuery('');
    setActiveTab('All');
    setSourceFilter('all');
    setDateFilter('all');
    setSearchParams({});
  };

  const handleSubmit = (submitted: string) => {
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
          <div>
            <p className="text-xs font-medium text-[#547D68] dark:text-[#8EB79A]">
              Unified Discovery · Wikipedia + Research + Books + Videos + Internet Archive + RSS
            </p>
            <h1 className="mt-1 font-serif text-3xl font-semibold text-[#242822] dark:text-[#F1F3EF]">
              Explore Topics &amp; Resources
            </h1>
          </div>
          <p className="text-xs text-[#777970] dark:text-[#B0B9B1] font-mono tabular-nums">
            {isLoading
              ? 'Searching feeds...'
              : `${liveItems.length} live ${liveItems.length === 1 ? 'result' : 'results'}${
                  sourcesUsed.length > 0 ? ` · ${sourcesUsed.length} feeds` : ''
                }${cached ? ' · cached' : ''}`}
          </p>
        </div>

        {lastVoiceSearch && lastVoiceSearch.query && (
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-xl bg-[#E5EEE7]/70 dark:bg-[#26312A] border border-[#547D68]/30 dark:border-[#8EB79A]/40 text-xs">
            <span className="text-[#242822] dark:text-[#F1F3EF]">
              Voice search context: <strong>{lastVoiceSearch.query}</strong>
              {lastVoiceSearch.items.length > 0
                ? ` · ${lastVoiceSearch.items.length} results retrieved`
                : ''}
            </span>
            <Link
              to={`/voice?topic=${encodeURIComponent(lastVoiceSearch.query)}`}
              className="inline-flex items-center gap-1.5 font-semibold text-[#23483C] dark:text-[#A8C9B1] hover:underline"
            >
              <Mic className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Resume Voice Mode</span>
            </Link>
          </div>
        )}

        <GlobalSearch
          value={query}
          onChange={(next) => {
            setQuery(next);
          }}
          onSubmit={handleSubmit}
          placeholder="Search or dictate: 'Quantum computing', 'Machine learning', 'Astronomy'..."
          ariaLabel="Search Wikipedia, academic papers, Google Books, videos, Internet Archive, and RSS feeds"
        />

        {effectiveQuery && effectiveQuery.toLowerCase() !== debouncedQuery.toLowerCase() && (
          <p className="text-xs text-[#547D68] dark:text-[#8EB79A]">
            Voice query topic: <span className="font-semibold">&ldquo;{effectiveQuery}&rdquo;</span>
          </p>
        )}

        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs text-[#777970] dark:text-[#B0B9B1]">Suggestions:</span>
          {SEARCH_SUGGESTIONS.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => handleSubmit(item)}
              className="min-h-[36px] px-2.5 py-1 rounded-lg bg-white dark:bg-[#1D2520] border border-[#E5E3DA] dark:border-[#344239] text-xs text-[#242822] dark:text-[#F1F3EF] hover:border-[#547D68] dark:hover:border-[#8EB79A] transition-colors text-left"
            >
              {item}
            </button>
          ))}
          <button
            type="button"
            onClick={() =>
              openAiAssistant({
                topic: effectiveQuery,
                action: 'explain',
                level: 'Beginner',
              })
            }
            className="min-h-[36px] px-3 py-1 rounded-lg bg-[#E5EEE7] dark:bg-[#26312A] border border-[#547D68]/30 dark:border-[#8EB79A]/40 text-xs font-medium text-[#23483C] dark:text-[#A8C9B1] hover:bg-[#D7E6DB] dark:hover:bg-[#1D2520] transition-colors inline-flex items-center gap-1.5"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#547D68] dark:text-[#8EB79A]" aria-hidden="true" />
            <span>
              {effectiveQuery ? `Explain "${effectiveQuery}" with AI` : 'Ask AI Learning Assistant'}
            </span>
          </button>
        </div>

        {effectiveQuery && (
          <nav
            aria-label="Unified search source coverage"
            className="bg-white dark:bg-[#1D2520] border border-[#E5E3DA] dark:border-[#344239] rounded-xl p-3 flex flex-wrap items-center gap-2"
          >
            <span className="text-xs font-medium text-[#777970] dark:text-[#B0B9B1] mr-1">Sources:</span>
            {[
              {
                href: '#knowledge-discovery-heading',
                label: 'Wikipedia',
                status: isLoadingWiki
                  ? 'Searching...'
                  : wikiError
                    ? 'Unavailable'
                    : `${wikiResults.length}`,
              },
              {
                href: '#academic-research-heading',
                label: 'Research',
                status: isLoadingResearch
                  ? 'Searching...'
                  : researchError
                    ? 'Unavailable'
                    : `${researchResults.length}`,
              },
              {
                href: '#books-discovery-heading',
                label: 'Books',
                status: isLoadingBooks
                  ? 'Searching...'
                  : bookError
                    ? 'Unavailable'
                    : `${bookResults.length}`,
              },
              {
                href: '#educational-videos-heading',
                label: 'Videos',
                status: isLoadingVideos
                  ? 'Searching...'
                  : videoError
                    ? 'Unavailable'
                    : `${videoResults.length}`,
              },
              {
                href: '#archive-discovery-heading',
                label: 'Internet Archive',
                status: isLoadingArchive
                  ? 'Searching...'
                  : archiveError
                    ? 'Unavailable'
                    : `${archiveResults.length}`,
              },
              {
                href: '#rss-discovery-heading',
                label: 'RSS & News',
                status: isLoading
                  ? 'Searching...'
                  : fetchError || mode === 'unavailable'
                    ? 'Unavailable'
                    : `${liveItems.length}`,
              },
            ].map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="min-h-[34px] px-2.5 py-1 rounded-lg border border-[#E5E3DA] dark:border-[#344239] bg-[#FAF8F3] dark:bg-[#141916] hover:border-[#547D68] dark:hover:border-[#8EB79A] text-xs inline-flex items-center gap-1.5 transition-colors"
              >
                <span className="font-medium text-[#242822] dark:text-[#F1F3EF]">{item.label}</span>
                <span className="font-mono tabular-nums text-[#547D68] dark:text-[#8EB79A]">{item.status}</span>
              </a>
            ))}
          </nav>
        )}
      </section>

      {/* Phase 2.2: Wikipedia Knowledge Discovery Section */}
      <section aria-labelledby="knowledge-discovery-heading" className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2 border-b border-[#E5E3DA] dark:border-[#344239] pb-3">
          <div>
            <h2
              id="knowledge-discovery-heading"
              className="font-serif text-xl font-semibold text-[#242822] dark:text-[#F1F3EF] inline-flex items-center gap-2"
            >
              <BookOpen className="w-5 h-5 text-[#547D68] dark:text-[#8EB79A]" aria-hidden="true" />
              <span>Knowledge Discovery · Wikipedia</span>
            </h2>
            <p className="text-xs text-[#777970] dark:text-[#B0B9B1] mt-0.5">
              {effectiveQuery
                ? `Encyclopedia overviews and connected concept trails for "${effectiveQuery}"`
                : 'Pick a subject below or search above to open a topic overview and follow connected concepts'}
            </p>
          </div>
          {effectiveQuery && !isLoadingWiki && !wikiError && (
            <span className="text-xs font-mono tabular-nums text-[#777970] dark:text-[#B0B9B1]">
              {wikiResults.length} {wikiResults.length === 1 ? 'topic' : 'topics'}
            </span>
          )}
        </div>

        {!effectiveQuery ? (
          <div className="flex items-center gap-2.5 flex-wrap">
            {STARTER_KNOWLEDGE_TOPICS.map((topicName) => (
              <button
                key={topicName}
                type="button"
                onClick={() => openKnowledgeTopic(topicName)}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-white dark:bg-[#1D2520] border border-[#E5E3DA] dark:border-[#344239] text-sm font-medium text-[#23483C] dark:text-[#A8C9B1] hover:border-[#547D68] dark:hover:border-[#8EB79A] hover:bg-[#E5EEE7]/45 dark:hover:bg-[#26312A] transition-colors inline-flex items-center gap-2"
              >
                <BookOpen className="w-3.5 h-3.5 text-[#547D68] dark:text-[#8EB79A]" aria-hidden="true" />
                <span>{topicName}</span>
              </button>
            ))}
          </div>
        ) : isLoadingWiki ? (
          <LoadingState count={3} label="Searching Wikipedia knowledge topics" />
        ) : wikiError ? (
          <div className="bg-white dark:bg-[#1D2520] border border-[#E5E3DA] dark:border-[#344239] rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-[#9A5B13] dark:text-[#E9B965] shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p className="text-sm font-semibold text-[#242822] dark:text-[#F1F3EF]">
                  Wikipedia topics are temporarily unavailable
                </p>
                <p className="text-xs text-[#777970] dark:text-[#B0B9B1] mt-0.5">{wikiError}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void fetchWikipediaSearch(0, false)}
              className="min-h-[44px] px-4 py-2 rounded-lg border border-[#E5E3DA] dark:border-[#344239] bg-[#FAF8F3] dark:bg-[#141916] text-xs font-medium text-[#23483C] dark:text-[#A8C9B1] hover:border-[#547D68] dark:hover:border-[#8EB79A] inline-flex items-center gap-1.5 shrink-0"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Retry Wikipedia</span>
            </button>
          </div>
        ) : wikiResults.length === 0 ? (
          <div className="bg-white dark:bg-[#1D2520] border border-[#E5E3DA] dark:border-[#344239] rounded-xl p-5 text-sm text-[#777970] dark:text-[#B0B9B1]">
            No Wikipedia knowledge topics matched &ldquo;{effectiveQuery}&rdquo;. Try a broader
            subject name or explore live RSS coverage below.
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
              {wikiResults.map((topicItem) => (
                <KnowledgeTopicCard
                  key={topicItem.id}
                  item={topicItem}
                  onExplore={openKnowledgeTopic}
                />
              ))}
            </div>

            {typeof wikiNextOffset === 'number' && (
              <div className="flex justify-center">
                <button
                  type="button"
                  disabled={isLoadingMoreWiki}
                  onClick={() => void fetchWikipediaSearch(wikiNextOffset, true)}
                  className="min-h-[44px] px-5 py-2 rounded-xl bg-white dark:bg-[#1D2520] border border-[#E5E3DA] dark:border-[#344239] text-xs font-medium text-[#23483C] dark:text-[#A8C9B1] hover:border-[#547D68] dark:hover:border-[#8EB79A] transition-colors disabled:opacity-60"
                >
                  {isLoadingMoreWiki ? 'Loading more topics...' : 'Load more Wikipedia topics'}
                </button>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Phase 2.3: Academic Research Discovery Section */}
      <section
        aria-labelledby="academic-research-heading"
        className="space-y-4 pt-4 border-t border-[#E5E3DA] dark:border-[#344239]"
      >
        <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2 border-b border-[#E5E3DA] dark:border-[#344239] pb-3">
          <div>
            <h2
              id="academic-research-heading"
              className="font-serif text-xl font-semibold text-[#242822] dark:text-[#F1F3EF] inline-flex items-center gap-2"
            >
              <GraduationCap className="w-5 h-5 text-[#547D68] dark:text-[#8EB79A]" aria-hidden="true" />
              <span>Academic Research</span>
            </h2>
            <p className="text-xs text-[#777970] dark:text-[#B0B9B1] mt-0.5">
              {effectiveQuery
                ? `Peer-reviewed papers and scholarly studies from OpenAlex, Crossref & Semantic Scholar for "${effectiveQuery}"`
                : 'Search any subject or try a topic below to explore scholarly papers, DOIs, and abstracts'}
            </p>
          </div>
          {effectiveQuery && !isLoadingResearch && !researchError && (
            <span className="text-xs font-mono tabular-nums text-[#777970] dark:text-[#B0B9B1]">
              {researchResults.length} {researchResults.length === 1 ? 'paper' : 'papers'}
              {researchProvidersUsed.length > 0
                ? ` · ${researchProvidersUsed.map(formatResearchProviderName).join(' & ')}`
                : ''}
            </span>
          )}
        </div>

        {researchMode === 'partial' && researchFailedProviders.length > 0 && !isLoadingResearch && (
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-lg bg-[#E5EEE7]/55 dark:bg-[#26312A] border border-[#E5E3DA] dark:border-[#344239] text-xs text-[#242822] dark:text-[#F1F3EF]">
            <span className="inline-flex items-center gap-1.5">
              <AlertCircle className="w-4 h-4 text-[#547D68] dark:text-[#8EB79A] shrink-0" aria-hidden="true" />
              {researchFailedProviders.map((f) => f.providerName).join(', ')} could not be
              reached. Showing verified results from{' '}
              {researchProvidersUsed.map(formatResearchProviderName).join(', ')}.
            </span>
            <button
              type="button"
              onClick={() => void fetchResearchPapers(1, false)}
              className="font-medium text-[#23483C] dark:text-[#A8C9B1] hover:underline inline-flex items-center gap-1"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Retry</span>
            </button>
          </div>
        )}

        {!effectiveQuery ? (
          <div className="flex items-center gap-2.5 flex-wrap">
            {STARTER_RESEARCH_TOPICS.map((topicName) => (
              <button
                key={topicName}
                type="button"
                onClick={() => handleSubmit(topicName)}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-white dark:bg-[#1D2520] border border-[#E5E3DA] dark:border-[#344239] text-sm font-medium text-[#23483C] dark:text-[#A8C9B1] hover:border-[#547D68] dark:hover:border-[#8EB79A] hover:bg-[#E5EEE7]/45 dark:hover:bg-[#26312A] transition-colors inline-flex items-center gap-2"
              >
                <GraduationCap className="w-3.5 h-3.5 text-[#547D68] dark:text-[#8EB79A]" aria-hidden="true" />
                <span>Research {topicName}</span>
              </button>
            ))}
          </div>
        ) : isLoadingResearch ? (
          <LoadingState
            count={3}
            label="Searching OpenAlex, Crossref, and Semantic Scholar papers"
          />
        ) : researchError ? (
          <div className="bg-white dark:bg-[#1D2520] border border-[#E5E3DA] dark:border-[#344239] rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-[#9A5B13] dark:text-[#E9B965] shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p className="text-sm font-semibold text-[#242822] dark:text-[#F1F3EF]">
                  Academic research providers are temporarily unavailable
                </p>
                <p className="text-xs text-[#777970] dark:text-[#B0B9B1] mt-0.5">
                  {researchError} Wikipedia overviews, live RSS articles, and saved papers remain
                  accessible.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void fetchResearchPapers(1, false)}
              className="min-h-[44px] px-4 py-2 rounded-lg border border-[#E5E3DA] dark:border-[#344239] bg-[#FAF8F3] dark:bg-[#141916] text-xs font-medium text-[#23483C] dark:text-[#A8C9B1] hover:border-[#547D68] dark:hover:border-[#8EB79A] inline-flex items-center gap-1.5 shrink-0"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Retry Research</span>
            </button>
          </div>
        ) : researchResults.length === 0 ? (
          <div className="bg-white dark:bg-[#1D2520] border border-[#E5E3DA] dark:border-[#344239] rounded-xl p-5 text-sm text-[#777970] dark:text-[#B0B9B1]">
            No scholarly papers matched &ldquo;{effectiveQuery}&rdquo;. Try broader academic terms
            or inspect Wikipedia and RSS articles below.
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
              {researchResults.map((paper) => (
                <ResearchPaperCard
                  key={paper.id}
                  paper={paper}
                  onOpenDetails={setSelectedPaper}
                />
              ))}
            </div>

            {researchHasMore && (
              <div className="flex justify-center">
                <button
                  type="button"
                  disabled={isLoadingMoreResearch}
                  onClick={() => void fetchResearchPapers(researchPage + 1, true)}
                  className="min-h-[44px] px-5 py-2 rounded-xl bg-white dark:bg-[#1D2520] border border-[#E5E3DA] dark:border-[#344239] text-xs font-medium text-[#23483C] dark:text-[#A8C9B1] hover:border-[#547D68] dark:hover:border-[#8EB79A] transition-colors disabled:opacity-60"
                >
                  {isLoadingMoreResearch ? 'Loading more papers...' : 'Load more papers'}
                </button>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Phase 2.7: Google Books Discovery Section */}
      <section
        aria-labelledby="books-discovery-heading"
        className="space-y-4 pt-4 border-t border-[#E5E3DA] dark:border-[#344239]"
      >
        <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2 border-b border-[#E5E3DA] dark:border-[#344239] pb-3">
          <div>
            <h2
              id="books-discovery-heading"
              className="font-serif text-xl font-semibold text-[#242822] dark:text-[#F1F3EF] inline-flex items-center gap-2"
            >
              <BookMarked className="w-5 h-5 text-[#547D68] dark:text-[#8EB79A]" aria-hidden="true" />
              <span>Books · Google Books</span>
            </h2>
            <p className="text-xs text-[#777970] dark:text-[#B0B9B1] mt-0.5">
              {effectiveQuery
                ? `Published books, textbooks, ISBNs, and previews from Google Books for "${effectiveQuery}"`
                : 'Search any subject or try a topic below to discover textbooks, monographs, and Google Books previews'}
            </p>
          </div>
          {effectiveQuery && !isLoadingBooks && !bookError && (
            <span className="text-xs font-mono tabular-nums text-[#777970] dark:text-[#B0B9B1]">
              {bookResults.length} {bookResults.length === 1 ? 'book' : 'books'}
            </span>
          )}
        </div>

        {!effectiveQuery ? (
          <div className="flex items-center gap-2.5 flex-wrap">
            {STARTER_BOOK_TOPICS.map((topicName) => (
              <button
                key={topicName}
                type="button"
                onClick={() => handleSubmit(topicName)}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-white dark:bg-[#1D2520] border border-[#E5E3DA] dark:border-[#344239] text-sm font-medium text-[#23483C] dark:text-[#A8C9B1] hover:border-[#547D68] dark:hover:border-[#8EB79A] hover:bg-[#E5EEE7]/45 dark:hover:bg-[#26312A] transition-colors inline-flex items-center gap-2"
              >
                <BookMarked className="w-3.5 h-3.5 text-[#547D68] dark:text-[#8EB79A]" aria-hidden="true" />
                <span>Books on {topicName}</span>
              </button>
            ))}
          </div>
        ) : isLoadingBooks ? (
          <LoadingState count={3} label="Searching Google Books" />
        ) : bookError ? (
          <div className="bg-white dark:bg-[#1D2520] border border-[#E5E3DA] dark:border-[#344239] rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-[#9A5B13] dark:text-[#E9B965] shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p className="text-sm font-semibold text-[#242822] dark:text-[#F1F3EF]">
                  Google Books discovery is temporarily unavailable
                </p>
                <p className="text-xs text-[#777970] dark:text-[#B0B9B1] mt-0.5">{bookError}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void fetchBooks(1, false)}
              className="min-h-[44px] px-4 py-2 rounded-lg border border-[#E5E3DA] dark:border-[#344239] bg-[#FAF8F3] dark:bg-[#141916] text-xs font-medium text-[#23483C] dark:text-[#A8C9B1] hover:border-[#547D68] dark:hover:border-[#8EB79A] inline-flex items-center gap-1.5 shrink-0"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Retry Books</span>
            </button>
          </div>
        ) : bookResults.length === 0 ? (
          <div className="bg-white dark:bg-[#1D2520] border border-[#E5E3DA] dark:border-[#344239] rounded-xl p-5 text-sm text-[#777970] dark:text-[#B0B9B1]">
            No Google Books records matched &ldquo;{effectiveQuery}&rdquo;. Try another topic or
            explore open archive texts below.
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
              {bookResults.map((book) => (
                <BookCard
                  key={book.id}
                  book={book}
                  onOpenDetails={setSelectedBook}
                />
              ))}
            </div>

            {bookHasMore && (
              <div className="flex justify-center">
                <button
                  type="button"
                  disabled={isLoadingMoreBooks}
                  onClick={() => void fetchBooks(bookPage + 1, true)}
                  className="min-h-[44px] px-5 py-2 rounded-xl bg-white dark:bg-[#1D2520] border border-[#E5E3DA] dark:border-[#344239] text-xs font-medium text-[#23483C] dark:text-[#A8C9B1] hover:border-[#547D68] dark:hover:border-[#8EB79A] transition-colors disabled:opacity-60"
                >
                  {isLoadingMoreBooks ? 'Loading more books...' : 'Load more books'}
                </button>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Phase 2.4: Educational Video & Learning Resource Discovery Section */}
      <section
        aria-labelledby="educational-videos-heading"
        className="space-y-4 pt-4 border-t border-[#E5E3DA] dark:border-[#344239]"
      >
        <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2 border-b border-[#E5E3DA] dark:border-[#344239] pb-3">
          <div>
            <h2
              id="educational-videos-heading"
              className="font-serif text-xl font-semibold text-[#242822] dark:text-[#F1F3EF] inline-flex items-center gap-2"
            >
              <Video className="w-5 h-5 text-[#547D68] dark:text-[#8EB79A]" aria-hidden="true" />
              <span>Educational Videos</span>
            </h2>
            <p className="text-xs text-[#777970] dark:text-[#B0B9B1] mt-0.5">
              {effectiveQuery
                ? videoMode === 'live'
                  ? `Lectures, tutorials, explainers, and courses from YouTube for "${effectiveQuery}"`
                  : `Curated ELIO learning resources related to "${effectiveQuery}"`
                : 'Explore university lectures, tutorials, documentaries, and curated learning series'}
            </p>
          </div>
          {!isLoadingVideos && !videoError && (
            <span className="text-xs font-mono tabular-nums text-[#777970] dark:text-[#B0B9B1]">
              {videoResults.length} {videoResults.length === 1 ? 'resource' : 'resources'}
              {videoMode === 'live' ? ' · YouTube' : ' · Curated collection'}
            </span>
          )}
        </div>

        {/* Topic suggestions */}
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs text-[#777970] dark:text-[#B0B9B1]">Video topics:</span>
          {VIDEO_TOPIC_SUGGESTIONS.map((topicName) => (
            <button
              key={topicName}
              type="button"
              onClick={() => handleSubmit(topicName)}
              className="min-h-[38px] px-3 py-1.5 rounded-lg bg-white dark:bg-[#1D2520] border border-[#E5E3DA] dark:border-[#344239] text-xs font-medium text-[#23483C] dark:text-[#A8C9B1] hover:border-[#547D68] dark:hover:border-[#8EB79A] hover:bg-[#E5EEE7]/45 dark:hover:bg-[#26312A] transition-colors whitespace-nowrap"
            >
              {topicName}
            </button>
          ))}
        </div>

        {/* Honest fallback banner when YOUTUBE_API_KEY is missing */}
        {!isLoadingVideos && !videoError && !videoApiConfigured && (
          <div className="bg-[#FAF8F3] dark:bg-[#1D2520] border border-[#E5E3DA] dark:border-[#344239] rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5 text-xs text-[#242822] dark:text-[#F1F3EF]">
              <AlertCircle className="w-4 h-4 text-[#9A5B13] dark:text-[#E9B965] shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p className="font-semibold">
                  {effectiveQuery
                    ? 'Live YouTube video search is unavailable'
                    : 'Showing ELIO Curated Learning Collection'}
                </p>
                <p className="text-[#777970] dark:text-[#B0B9B1] mt-0.5">
                  {videoMessage ??
                    'Configure YOUTUBE_API_KEY on the server to enable live YouTube search results. Below are verified curated learning resources known to ELIO.'}
                </p>
              </div>
            </div>
            {videoYoutubeSearchUrl && (
              <a
                href={videoYoutubeSearchUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[42px] px-3.5 py-2 rounded-lg bg-[#23483C] dark:bg-[#A8C9B1] text-white dark:text-[#141916] text-xs font-medium hover:bg-[#1B382F] dark:hover:bg-[#8EB79A] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <span>
                  {effectiveQuery
                    ? `Search YouTube for "${effectiveQuery}"`
                    : 'Search on YouTube'}
                </span>
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
            )}
          </div>
        )}

        {isLoadingVideos ? (
          <LoadingState count={3} label="Searching educational videos" />
        ) : videoError ? (
          <div className="space-y-4">
            <div className="bg-white dark:bg-[#1D2520] border border-[#E5E3DA] dark:border-[#344239] rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-[#9A5B13] dark:text-[#E9B965] shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <p className="text-sm font-semibold text-[#242822] dark:text-[#F1F3EF]">
                    Live video search is temporarily unavailable
                  </p>
                  <p className="text-xs text-[#777970] dark:text-[#B0B9B1] mt-0.5">{videoError}</p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => void fetchEducationalVideos(undefined, false)}
                  className="min-h-[44px] px-4 py-2 rounded-lg border border-[#E5E3DA] dark:border-[#344239] bg-[#FAF8F3] dark:bg-[#141916] text-xs font-medium text-[#23483C] dark:text-[#A8C9B1] hover:border-[#547D68] dark:hover:border-[#8EB79A] inline-flex items-center gap-1.5"
                >
                  <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Retry Videos</span>
                </button>
                {videoYoutubeSearchUrl && (
                  <a
                    href={videoYoutubeSearchUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[44px] px-4 py-2 rounded-lg bg-[#23483C] dark:bg-[#A8C9B1] text-white dark:text-[#141916] text-xs font-medium hover:bg-[#1B382F] dark:hover:bg-[#8EB79A] inline-flex items-center gap-1.5"
                  >
                    <span>Search on YouTube</span>
                    <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                  </a>
                )}
              </div>
            </div>

            {videoResults.length > 0 && (
              <div className="space-y-3">
                <p className="text-xs font-medium text-[#777970] dark:text-[#B0B9B1]">
                  Curated Learning Collection (Offline Reference)
                </p>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
                  {videoResults.map((video) => (
                    <VideoResourceCard
                      key={video.id}
                      video={video}
                      onOpenDetails={setSelectedVideo}
                    />
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : videoResults.length === 0 ? (
          <div className="bg-white dark:bg-[#1D2520] border border-[#E5E3DA] dark:border-[#344239] rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm text-[#777970] dark:text-[#B0B9B1]">
            <span>
              No educational videos matched &ldquo;{effectiveQuery}&rdquo;. Try another subject or
              search directly on YouTube.
            </span>
            {videoYoutubeSearchUrl && (
              <a
                href={videoYoutubeSearchUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[40px] px-3.5 py-2 rounded-lg border border-[#E5E3DA] dark:border-[#344239] text-xs font-medium text-[#23483C] dark:text-[#A8C9B1] hover:border-[#547D68] dark:hover:border-[#8EB79A] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <span>Search on YouTube</span>
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
              {videoResults.map((video) => (
                <VideoResourceCard
                  key={video.id}
                  video={video}
                  onOpenDetails={setSelectedVideo}
                />
              ))}
            </div>

            {videoNextPageToken && (
              <div className="flex justify-center">
                <button
                  type="button"
                  disabled={isLoadingMoreVideos}
                  onClick={() => void fetchEducationalVideos(videoNextPageToken, true)}
                  className="min-h-[44px] px-5 py-2 rounded-xl bg-white dark:bg-[#1D2520] border border-[#E5E3DA] dark:border-[#344239] text-xs font-medium text-[#23483C] dark:text-[#A8C9B1] hover:border-[#547D68] dark:hover:border-[#8EB79A] transition-colors disabled:opacity-60"
                >
                  {isLoadingMoreVideos ? 'Loading more videos...' : 'Load more videos'}
                </button>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Phase 2.7: Internet Archive Open Knowledge Discovery Section */}
      <section
        aria-labelledby="archive-discovery-heading"
        className="space-y-4 pt-4 border-t border-[#E5E3DA] dark:border-[#344239]"
      >
        <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2 border-b border-[#E5E3DA] dark:border-[#344239] pb-3">
          <div>
            <h2
              id="archive-discovery-heading"
              className="font-serif text-xl font-semibold text-[#242822] dark:text-[#F1F3EF] inline-flex items-center gap-2"
            >
              <Archive className="w-5 h-5 text-[#547D68] dark:text-[#8EB79A]" aria-hidden="true" />
              <span>Open Educational Archive · Internet Archive</span>
            </h2>
            <p className="text-xs text-[#777970] dark:text-[#B0B9B1] mt-0.5">
              {effectiveQuery
                ? `Digitized books, historical texts, lectures, and recordings from Internet Archive for "${effectiveQuery}"`
                : 'Search open educational texts, historical documents, audio recordings, and archived lectures'}
            </p>
          </div>
          {effectiveQuery && !isLoadingArchive && !archiveError && (
            <span className="text-xs font-mono tabular-nums text-[#777970] dark:text-[#B0B9B1]">
              {archiveResults.length} {archiveResults.length === 1 ? 'item' : 'items'}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 overflow-x-auto scrollbar-hide pb-1">
          <span className="text-xs text-[#777970] dark:text-[#B0B9B1] shrink-0">Format:</span>
          {ARCHIVE_MEDIA_FILTERS.map((mf) => {
            const selected = archiveMediaFilter === mf.id;
            return (
              <button
                key={mf.id}
                type="button"
                onClick={() => setArchiveMediaFilter(mf.id)}
                className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  selected
                    ? 'bg-[#E5EEE7] dark:bg-[#26312A] text-[#23483C] dark:text-[#A8C9B1]'
                    : 'bg-white dark:bg-[#1D2520] border border-[#E5E3DA] dark:border-[#344239] text-[#777970] dark:text-[#B0B9B1] hover:text-[#242822] dark:hover:text-[#F1F3EF]'
                }`}
              >
                {mf.label}
              </button>
            );
          })}
        </div>

        {!effectiveQuery ? (
          <div className="flex items-center gap-2.5 flex-wrap">
            {STARTER_ARCHIVE_TOPICS.map((topicName) => (
              <button
                key={topicName}
                type="button"
                onClick={() => handleSubmit(topicName)}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-white dark:bg-[#1D2520] border border-[#E5E3DA] dark:border-[#344239] text-sm font-medium text-[#23483C] dark:text-[#A8C9B1] hover:border-[#547D68] dark:hover:border-[#8EB79A] hover:bg-[#E5EEE7]/45 dark:hover:bg-[#26312A] transition-colors inline-flex items-center gap-2"
              >
                <Archive className="w-3.5 h-3.5 text-[#547D68] dark:text-[#8EB79A]" aria-hidden="true" />
                <span>Archive: {topicName}</span>
              </button>
            ))}
          </div>
        ) : isLoadingArchive ? (
          <LoadingState count={3} label="Searching Internet Archive metadata" />
        ) : archiveError ? (
          <div className="bg-white dark:bg-[#1D2520] border border-[#E5E3DA] dark:border-[#344239] rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-[#9A5B13] dark:text-[#E9B965] shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p className="text-sm font-semibold text-[#242822] dark:text-[#F1F3EF]">
                  Internet Archive search is temporarily unavailable
                </p>
                <p className="text-xs text-[#777970] dark:text-[#B0B9B1] mt-0.5">{archiveError}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void fetchArchiveItems(1, false)}
              className="min-h-[44px] px-4 py-2 rounded-lg border border-[#E5E3DA] dark:border-[#344239] bg-[#FAF8F3] dark:bg-[#141916] text-xs font-medium text-[#23483C] dark:text-[#A8C9B1] hover:border-[#547D68] dark:hover:border-[#8EB79A] inline-flex items-center gap-1.5 shrink-0"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Retry Archive</span>
            </button>
          </div>
        ) : archiveResults.length === 0 ? (
          <div className="bg-white dark:bg-[#1D2520] border border-[#E5E3DA] dark:border-[#344239] rounded-xl p-5 text-sm text-[#777970] dark:text-[#B0B9B1]">
            No Internet Archive items matched &ldquo;{effectiveQuery}&rdquo; for this format filter.
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
              {archiveResults.map((archiveItem) => (
                <ArchiveResourceCard
                  key={archiveItem.id}
                  item={archiveItem}
                  onOpenDetails={setSelectedArchiveItem}
                />
              ))}
            </div>

            {archiveHasMore && (
              <div className="flex justify-center">
                <button
                  type="button"
                  disabled={isLoadingMoreArchive}
                  onClick={() => void fetchArchiveItems(archivePage + 1, true)}
                  className="min-h-[44px] px-5 py-2 rounded-xl bg-white dark:bg-[#1D2520] border border-[#E5E3DA] dark:border-[#344239] text-xs font-medium text-[#23483C] dark:text-[#A8C9B1] hover:border-[#547D68] dark:hover:border-[#8EB79A] transition-colors disabled:opacity-60"
                >
                  {isLoadingMoreArchive ? 'Loading more items...' : 'Load more archive items'}
                </button>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Phase 2.1: Live Articles, Research & News Section */}
      <section aria-label="Filter controls" className="space-y-4 pt-4 border-t border-[#E5E3DA] dark:border-[#344239]">
        <div>
          <h2 id="rss-discovery-heading" className="font-serif text-xl font-semibold text-[#242822] dark:text-[#F1F3EF]">
            Articles, Research &amp; News Feeds
          </h2>
          <p className="text-xs text-[#777970] dark:text-[#B0B9B1] mt-0.5">
            Filter publisher RSS feeds and Google News by format, date window, and publication
          </p>
        </div>

        <CategoryTabs
          options={TYPE_TABS}
          active={activeTab}
          onChange={setActiveTab}
          ariaLabel="Filter by resource format"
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
              aria-label="Filter by publication source"
              className="min-h-[40px] px-3 py-1.5 rounded-lg bg-white dark:bg-[#1D2520] border border-[#E5E3DA] dark:border-[#344239] text-xs font-medium text-[#242822] dark:text-[#F1F3EF] focus:outline-none focus:border-[#547D68] dark:focus:border-[#8EB79A]"
            >
              <option value="all">All publications</option>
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
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-lg bg-[#E5EEE7]/55 dark:bg-[#26312A] border border-[#E5E3DA] dark:border-[#344239] text-xs text-[#242822] dark:text-[#F1F3EF]">
          <span className="inline-flex items-center gap-1.5">
            <AlertCircle className="w-4 h-4 text-[#547D68] dark:text-[#8EB79A] shrink-0" aria-hidden="true" />
            Some feeds timed out ({failedSources.map((f) => f.sourceName).join(', ')}). Showing
            results from {sourcesUsed.length} active sources.
          </span>
          <button
            type="button"
            onClick={() => void fetchDiscovery()}
            className="font-medium text-[#23483C] dark:text-[#A8C9B1] hover:underline inline-flex items-center gap-1"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Retry</span>
          </button>
        </div>
      )}

      {isLoading ? (
        <LoadingState count={6} label="Searching live RSS feeds" />
      ) : fetchError || mode === 'unavailable' ? (
        <div className="bg-white dark:bg-[#1D2520] border border-[#E5E3DA] dark:border-[#344239] rounded-xl p-8 text-center max-w-lg mx-auto space-y-4">
          <h2 className="font-serif text-lg font-semibold text-[#242822] dark:text-[#F1F3EF]">
            Live RSS feeds are currently unavailable
          </h2>
          <p className="text-sm text-[#777970] dark:text-[#B0B9B1] leading-relaxed">
            {fetchError ??
              'None of the selected publisher feeds responded in time. You can retry or inspect the clearly labelled demo archive below.'}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => void fetchDiscovery()}
              className="min-h-[44px] px-4 py-2 rounded-lg bg-[#23483C] dark:bg-[#A8C9B1] text-white dark:text-[#141916] text-sm font-medium hover:bg-[#1B382F] dark:hover:bg-[#8EB79A] transition-colors inline-flex items-center gap-2"
            >
              <RefreshCw className="w-4 h-4" aria-hidden="true" />
              <span>Retry live feeds</span>
            </button>
            <button
              type="button"
              onClick={() => setShowDemoArchive(true)}
              className="min-h-[44px] px-4 py-2 rounded-lg border border-[#E5E3DA] dark:border-[#344239] text-sm font-medium text-[#23483C] dark:text-[#A8C9B1] hover:border-[#547D68] dark:hover:border-[#8EB79A] transition-colors"
            >
              View demo archive
            </button>
          </div>
        </div>
      ) : liveItems.length === 0 ? (
        <EmptyState
          title="No matching live articles found"
          description={
            activeTab === 'Videos' || activeTab === 'Podcasts' || activeTab === 'Courses'
              ? `Our current RSS sources primarily publish articles, research briefs, and news. Switch to All, Articles, or Research, or inspect the Demo Learning Archive below.`
              : 'Try broadening your keywords, changing the date window, or switching back to All publications.'
          }
          actionLabel="Reset filters"
          onAction={resetFilters}
        />
      ) : (
        <section aria-label="Live discovery results" className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
            {liveItems.map((resource) => (
              <ResourceCard key={resource.id} resource={resource} />
            ))}
          </div>
        </section>
      )}

      {/* Clearly separated Demo Archive toggle */}
      <section className="pt-4 border-t border-[#E5E3DA] dark:border-[#344239] space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="font-serif text-xl font-semibold text-[#242822] dark:text-[#F1F3EF]">
              Demo Learning Archive (Sample Dataset)
            </h2>
            <p className="text-xs text-[#777970] dark:text-[#B0B9B1] mt-0.5">
              Offline reference resources included for voice &amp; layout demonstration — clearly
              separated from live Wikipedia and RSS discovery
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowDemoArchive((prev) => !prev)}
            aria-expanded={showDemoArchive}
            className="min-h-[44px] px-4 py-2 rounded-lg border border-[#E5E3DA] dark:border-[#344239] bg-white dark:bg-[#1D2520] text-xs font-medium text-[#23483C] dark:text-[#A8C9B1] hover:border-[#547D68] dark:hover:border-[#8EB79A] transition-colors self-start sm:self-auto shrink-0"
          >
            {showDemoArchive ? 'Hide demo archive' : 'Show demo archive'}
          </button>
        </div>

        {showDemoArchive && (
          <div className="space-y-6">
            {demoMatches.resources.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
                {demoMatches.resources.map((resource) => (
                  <ResourceCard key={resource.id} resource={resource} />
                ))}
              </div>
            )}
            {demoMatches.news.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
                {demoMatches.news.map((story) => (
                  <NewsCard key={story.id} story={story} />
                ))}
              </div>
            )}
            {demoMatches.resources.length === 0 && demoMatches.news.length === 0 && (
              <p className="text-sm text-[#777970] dark:text-[#B0B9B1]">
                No sample demo entries match &ldquo;{effectiveQuery}&rdquo;.
              </p>
            )}
          </div>
        )}
      </section>

      {!effectiveQuery && (
        <section
          aria-labelledby="explore-trending-heading"
          className="pt-4 border-t border-[#E5E3DA] dark:border-[#344239] space-y-4"
        >
          <h2
            id="explore-trending-heading"
            className="font-serif text-xl font-semibold text-[#242822] dark:text-[#F1F3EF]"
          >
            Trending Topics
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {TRENDING_TOPICS.map((topic) => (
              <TopicCard key={topic.id} topic={topic} />
            ))}
          </div>
        </section>
      )}

      <KnowledgeTopicModal
        isOpen={topicTrail.length > 0}
        trail={topicTrail}
        activeTitle={activeTopicTitle}
        isLoading={isExploringTopic}
        error={exploreError}
        data={exploreData}
        onClose={closeKnowledgeModal}
        onSelectTopic={advanceKnowledgeTrail}
        onNavigateTrail={navigateTrailTo}
        onRetry={() => {
          if (activeTopicTitle) {
            void loadTopicOverview(activeTopicTitle);
          }
        }}
        onSearchResources={(topicTitle) => {
          closeKnowledgeModal();
          handleSubmit(topicTitle);
        }}
      />

      <ResearchPaperModal
        paper={selectedPaper}
        onClose={() => setSelectedPaper(null)}
      />

      <VideoDetailModal
        video={selectedVideo}
        onClose={() => setSelectedVideo(null)}
        onSelectVideo={setSelectedVideo}
      />

      <BookDetailModal
        book={selectedBook}
        onClose={() => setSelectedBook(null)}
      />

      <ArchiveDetailModal
        item={selectedArchiveItem}
        onClose={() => setSelectedArchiveItem(null)}
      />
    </div>
  );
}
