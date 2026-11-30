import type {
  DiscoveryResponse,
  FeedIssue,
  LearningResource,
  NewsCategory,
  NewsDiscoveryResponse,
  NewsStory,
  ResourceType,
} from '../../types/elio.ts';
import {
  parseRssOrAtomFeed,
  pickVisualMotif,
  type ParsedFeedItem,
  type ParseFeedOptions,
} from './parser.ts';
import {
  buildGoogleNewsCategoryUrl,
  buildGoogleNewsSearchUrl,
  CURATED_RSS_SOURCES,
  type CuratedRssSource,
} from './sources.ts';

export type FetchLike = (
  input: string,
  init?: { signal?: AbortSignal; headers?: Record<string, string> }
) => Promise<{ ok: boolean; status: number; text: () => Promise<string> }>;

interface CacheEntry {
  items: ParsedFeedItem[];
  expiresAt: number;
}

export interface RssServiceOptions {
  fetchFn?: FetchLike;
  nowFn?: () => number;
  cacheTtlMs?: number;
  timeoutMs?: number;
  maxCacheEntries?: number;
  sources?: CuratedRssSource[];
}

export interface DiscoverQueryParams {
  q?: string;
  type?: string;
  category?: string;
  source?: string;
  date?: 'all' | '24h' | '7d' | '30d' | string;
  limit?: number;
}

const DEFAULT_CACHE_TTL_MS = 5 * 60 * 1000;
const DEFAULT_TIMEOUT_MS = 6000;
const DEFAULT_MAX_CACHE_ENTRIES = 60;
const DEFAULT_MAX_LIMIT = 40;

const VALID_NEWS_CATEGORIES: NewsCategory[] = [
  'Technology',
  'Science',
  'Education',
  'India',
  'World',
  'Environment',
];

function asNewsCategory(value: string): NewsCategory {
  const matched = VALID_NEWS_CATEGORIES.find(
    (c) => c.toLowerCase() === value.trim().toLowerCase()
  );
  return matched ?? 'World';
}

export class RssDiscoveryService {
  private readonly fetchFn: FetchLike;
  private readonly nowFn: () => number;
  private readonly cacheTtlMs: number;
  private readonly timeoutMs: number;
  private readonly maxCacheEntries: number;
  private readonly sources: CuratedRssSource[];
  private readonly feedCache = new Map<string, CacheEntry>();

  constructor(options: RssServiceOptions = {}) {
    this.fetchFn = options.fetchFn ?? ((url, init) => fetch(url, init));
    this.nowFn = options.nowFn ?? (() => Date.now());
    this.cacheTtlMs = options.cacheTtlMs ?? DEFAULT_CACHE_TTL_MS;
    this.timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.maxCacheEntries = options.maxCacheEntries ?? DEFAULT_MAX_CACHE_ENTRIES;
    this.sources = options.sources ?? CURATED_RSS_SOURCES;
  }

  clearCache(): void {
    this.feedCache.clear();
  }

  private setCache(key: string, items: ParsedFeedItem[]): void {
    if (this.feedCache.size >= this.maxCacheEntries) {
      const oldestKey = this.feedCache.keys().next().value;
      if (oldestKey) {
        this.feedCache.delete(oldestKey);
      }
    }
    this.feedCache.set(key, {
      items,
      expiresAt: this.nowFn() + this.cacheTtlMs,
    });
  }

  private async fetchSingleFeed(
    url: string,
    parseOptions: ParseFeedOptions
  ): Promise<{ items: ParsedFeedItem[]; fromCache: boolean }> {
    const cached = this.feedCache.get(url);
    if (cached && cached.expiresAt > this.nowFn()) {
      return { items: cached.items, fromCache: true };
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const response = await this.fetchFn(url, {
        signal: controller.signal,
        headers: {
          Accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml',
          'User-Agent': 'ELIO-Knowledge-Companion/1.0',
        },
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const xml = await response.text();
      const parsed = parseRssOrAtomFeed(xml, parseOptions);
      this.setCache(url, parsed);
      return { items: parsed, fromCache: false };
    } finally {
      clearTimeout(timer);
    }
  }

  private deduplicateItems(items: ParsedFeedItem[]): ParsedFeedItem[] {
    const seen = new Map<string, ParsedFeedItem>();
    for (const item of items) {
      const existing = seen.get(item.normalizedUrl);
      if (!existing) {
        seen.set(item.normalizedUrl, item);
      } else {
        // Keep the item with richer metadata (description, image, or author)
        const existingScore =
          (existing.description ? 2 : 0) +
          (existing.imageUrl ? 2 : 0) +
          (existing.author ? 1 : 0);
        const candidateScore =
          (item.description ? 2 : 0) + (item.imageUrl ? 2 : 0) + (item.author ? 1 : 0);
        if (candidateScore > existingScore) {
          seen.set(item.normalizedUrl, item);
        }
      }
    }
    return Array.from(seen.values());
  }

  private filterAndSort(items: ParsedFeedItem[], params: DiscoverQueryParams): ParsedFeedItem[] {
    const q = (params.q ?? '').trim().toLowerCase();
    const type = (params.type ?? 'All').trim();
    const category = (params.category ?? 'All').trim();
    const sourceFilter = (params.source ?? '').trim().toLowerCase();
    const dateFilter = (params.date ?? 'all').trim().toLowerCase();

    let minTimestamp = 0;
    const now = this.nowFn();
    if (dateFilter === '24h') minTimestamp = now - 24 * 60 * 60 * 1000;
    else if (dateFilter === '7d') minTimestamp = now - 7 * 24 * 60 * 60 * 1000;
    else if (dateFilter === '30d') minTimestamp = now - 30 * 24 * 60 * 60 * 1000;

    const filtered = items.filter((item) => {
      if (type && type !== 'All') {
        const singular =
          type === 'Articles'
            ? 'Article'
            : type === 'Videos'
              ? 'Video'
              : type === 'Podcasts'
                ? 'Podcast'
                : type === 'Courses'
                  ? 'Course'
                  : type;
        if (item.type.toLowerCase() !== singular.toLowerCase()) {
          return false;
        }
      }

      if (category && category !== 'All') {
        if (
          item.category.toLowerCase() !== category.toLowerCase() &&
          item.topic.toLowerCase() !== category.toLowerCase()
        ) {
          return false;
        }
      }

      if (sourceFilter && sourceFilter !== 'all') {
        const matchesSource =
          item.sourceId.toLowerCase() === sourceFilter ||
          item.publisher.toLowerCase().includes(sourceFilter);
        if (!matchesSource) {
          return false;
        }
      }

      if (minTimestamp > 0) {
        if (!item.publishedAt) return false;
        const ts = Date.parse(item.publishedAt);
        if (!Number.isFinite(ts) || ts < minTimestamp) return false;
      }

      if (q) {
        const topicText = item.topic.toLowerCase() === q ? '' : item.topic;
        const haystack =
          `${item.title} ${item.description} ${item.publisher} ${topicText} ${item.category} ${item.author}`.toLowerCase();
        const tokens = q.split(/\s+/).filter((t) => t.length > 1);
        if (tokens.length > 0) {
          const anyMatch = tokens.some((tok) => haystack.includes(tok));
          if (!anyMatch) return false;
        } else if (!haystack.includes(q)) {
          return false;
        }
      }

      return true;
    });

    filtered.sort((a, b) => {
      const ta = a.publishedAt ? Date.parse(a.publishedAt) : 0;
      const tb = b.publishedAt ? Date.parse(b.publishedAt) : 0;
      return tb - ta;
    });

    const limit = Math.min(
      Math.max(1, Number.isFinite(params.limit) ? Number(params.limit) : 18),
      DEFAULT_MAX_LIMIT
    );

    return filtered.slice(0, limit);
  }

  private toLearningResource(item: ParsedFeedItem): LearningResource {
    return {
      id: item.id,
      title: item.title,
      description: item.description || `Published by ${item.publisher}.`,
      summary:
        item.description ||
        `Open the original publication from ${item.publisher} to read the full article.`,
      keyTakeaways: [],
      source: item.publisher,
      sourceId: item.sourceId,
      author: item.author,
      type: item.type,
      topic: item.topic,
      publishedLabel: item.publishedLabel,
      publishedAt: item.publishedAt,
      url: item.url,
      imageUrl: item.imageUrl,
      isDemo: false,
      isLive: true,
      visualMotif: pickVisualMotif(item.id),
    };
  }

  private toNewsStory(item: ParsedFeedItem, isLead: boolean): NewsStory {
    return {
      id: item.id,
      headline: item.title,
      description: item.description || `Coverage from ${item.publisher}.`,
      briefingText:
        item.description ||
        `Open the original report from ${item.publisher} to read the full story.`,
      source: item.publisher,
      sourceId: item.sourceId,
      author: item.author || undefined,
      publishedDate: item.publishedLabel,
      publishedAt: item.publishedAt,
      category: item.category,
      topic: item.topic,
      url: item.url,
      imageUrl: item.imageUrl,
      isSample: false,
      isLive: true,
      lead: isLead,
    };
  }

  async discoverResources(params: DiscoverQueryParams = {}): Promise<DiscoveryResponse> {
    const q = (params.q ?? '').trim();
    const categoryFilter = (params.category ?? 'All').trim();
    const sourceFilter = (params.source ?? '').trim().toLowerCase();

    const activeCurated = this.sources.filter((src) => {
      if (!src.enabled) return false;
      if (sourceFilter && sourceFilter !== 'all') {
        return (
          src.id.toLowerCase() === sourceFilter ||
          src.name.toLowerCase().includes(sourceFilter)
        );
      }
      if (categoryFilter && categoryFilter !== 'All') {
        return src.defaultCategory.toLowerCase() === categoryFilter.toLowerCase();
      }
      return true;
    });

    const feedTasks: Array<{
      id: string;
      name: string;
      url: string;
      parseOptions: ParseFeedOptions;
    }> = activeCurated.map((src) => ({
      id: src.id,
      name: src.name,
      url: src.url,
      parseOptions: {
        sourceId: src.id,
        sourceName: src.name,
        defaultCategory: src.defaultCategory,
        defaultType: src.defaultType,
      },
    }));

    const includeGoogleNews =
      !sourceFilter || sourceFilter === 'all' || sourceFilter === 'google-news-rss';
    if (includeGoogleNews && q) {
      feedTasks.push({
        id: 'google-news-rss',
        name: 'Google News RSS',
        url: buildGoogleNewsSearchUrl(q),
        parseOptions: {
          sourceId: 'google-news-rss',
          sourceName: 'Google News',
          defaultCategory: categoryFilter !== 'All' ? asNewsCategory(categoryFilter) : 'World',
          defaultType: 'News',
          isGoogleNews: true,
          topicOverride: q,
        },
      });
    } else if (includeGoogleNews && !q) {
      feedTasks.push({
        id: 'google-news-rss',
        name: 'Google News RSS',
        url: buildGoogleNewsCategoryUrl(
          categoryFilter !== 'All' ? asNewsCategory(categoryFilter) : 'Technology'
        ),
        parseOptions: {
          sourceId: 'google-news-rss',
          sourceName: 'Google News',
          defaultCategory: categoryFilter !== 'All' ? asNewsCategory(categoryFilter) : 'Technology',
          defaultType: 'News',
          isGoogleNews: true,
        },
      });
    }

    const settled = await Promise.allSettled(
      feedTasks.map(async (task) => {
        const res = await this.fetchSingleFeed(task.url, task.parseOptions);
        return { task, ...res };
      })
    );

    const rawItems: ParsedFeedItem[] = [];
    const sourcesUsed: string[] = [];
    const failedSources: FeedIssue[] = [];
    let anyCached = false;

    settled.forEach((outcome, idx) => {
      const task = feedTasks[idx];
      if (outcome.status === 'fulfilled') {
        rawItems.push(...outcome.value.items);
        sourcesUsed.push(task.name);
        if (outcome.value.fromCache) anyCached = true;
      } else {
        failedSources.push({
          sourceId: task.id,
          sourceName: task.name,
          reason: 'Feed temporarily unavailable',
        });
      }
    });

    const deduplicated = this.deduplicateItems(rawItems);
    const filtered = this.filterAndSort(deduplicated, params);
    const resources = filtered.map((item) => this.toLearningResource(item));

    const mode: DiscoveryResponse['mode'] =
      sourcesUsed.length === 0
        ? 'unavailable'
        : failedSources.length > 0
          ? 'partial'
          : 'live';

    return {
      mode,
      count: resources.length,
      items: resources,
      sourcesUsed,
      failedSources,
      cached: anyCached,
      fetchedAt: new Date(this.nowFn()).toISOString(),
    };
  }

  async discoverNews(params: DiscoverQueryParams = {}): Promise<NewsDiscoveryResponse> {
    const q = (params.q ?? '').trim();
    const category = (params.category ?? 'All').trim();
    const sourceFilter = (params.source ?? '').trim().toLowerCase();

    const newsCurated = this.sources.filter((src) => {
      if (!src.enabled) return false;
      if (sourceFilter && sourceFilter !== 'all') {
        return (
          src.id.toLowerCase() === sourceFilter ||
          src.name.toLowerCase().includes(sourceFilter)
        );
      }
      if (category && category !== 'All') {
        return src.defaultCategory.toLowerCase() === category.toLowerCase();
      }
      return true;
    });

    const feedTasks: Array<{
      id: string;
      name: string;
      url: string;
      parseOptions: ParseFeedOptions;
    }> = [];

    const includeGoogleNews =
      !sourceFilter || sourceFilter === 'all' || sourceFilter === 'google-news-rss';

    if (includeGoogleNews) {
      const googleUrl = q
        ? buildGoogleNewsSearchUrl(category !== 'All' ? `${q} ${category}` : q)
        : buildGoogleNewsCategoryUrl(category !== 'All' ? asNewsCategory(category) : 'All');

      feedTasks.push({
        id: 'google-news-rss',
        name: 'Google News RSS',
        url: googleUrl,
        parseOptions: {
          sourceId: 'google-news-rss',
          sourceName: 'Google News',
          defaultCategory: category !== 'All' ? asNewsCategory(category) : 'World',
          defaultType: 'News',
          isGoogleNews: true,
          topicOverride: q || undefined,
        },
      });
    }

    for (const src of newsCurated) {
      feedTasks.push({
        id: src.id,
        name: src.name,
        url: src.url,
        parseOptions: {
          sourceId: src.id,
          sourceName: src.name,
          defaultCategory: src.defaultCategory,
          defaultType: 'News',
        },
      });
    }

    const settled = await Promise.allSettled(
      feedTasks.map(async (task) => {
        const res = await this.fetchSingleFeed(task.url, task.parseOptions);
        return { task, ...res };
      })
    );

    const rawItems: ParsedFeedItem[] = [];
    const sourcesUsed: string[] = [];
    const failedSources: FeedIssue[] = [];
    let anyCached = false;

    settled.forEach((outcome, idx) => {
      const task = feedTasks[idx];
      if (outcome.status === 'fulfilled') {
        rawItems.push(...outcome.value.items);
        sourcesUsed.push(task.name);
        if (outcome.value.fromCache) anyCached = true;
      } else {
        failedSources.push({
          sourceId: task.id,
          sourceName: task.name,
          reason: 'Feed temporarily unavailable',
        });
      }
    });

    const deduplicated = this.deduplicateItems(rawItems);
    const filtered = this.filterAndSort(deduplicated, {
      ...params,
      type: 'All',
      limit: params.limit ?? 18,
    });

    const stories = filtered.map((item, idx) => this.toNewsStory(item, idx === 0));

    const mode: NewsDiscoveryResponse['mode'] =
      sourcesUsed.length === 0
        ? 'unavailable'
        : failedSources.length > 0
          ? 'partial'
          : 'live';

    return {
      mode,
      count: stories.length,
      items: stories,
      sourcesUsed,
      failedSources,
      cached: anyCached,
      fetchedAt: new Date(this.nowFn()).toISOString(),
    };
  }
}
