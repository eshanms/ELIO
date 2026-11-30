import { extractVoiceSearchTopic } from '../../utils/voiceQuery.ts';
import type {
  KnowledgeExploreResponse,
  KnowledgeFetchLike,
  KnowledgeRelatedResponse,
  KnowledgeSearchResponse,
  KnowledgeTopicResponse,
  RelatedKnowledgeTopic,
  SearchTopicsOptions,
  WikipediaServiceOptions,
} from './types.ts';
import {
  parseWikipediaLinksFallbackResponse,
  parseWikipediaRelatedRestResponse,
  parseWikipediaSearchResponse,
  parseWikipediaSummaryResponse,
} from './wikipediaParser.ts';

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const DEFAULT_CACHE_TTL_MS = 10 * 60 * 1000;
const DEFAULT_TIMEOUT_MS = 6000;
const DEFAULT_MAX_CACHE_ENTRIES = 80;
const DEFAULT_USER_AGENT =
  'ELIO-Knowledge-Companion/1.0 (https://github.com/elio-knowledge; educational-discovery)';

export class WikipediaService {
  private readonly fetchFn: KnowledgeFetchLike;
  private readonly nowFn: () => number;
  private readonly cacheTtlMs: number;
  private readonly timeoutMs: number;
  private readonly maxCacheEntries: number;
  private readonly userAgent: string;

  private readonly searchCache = new Map<string, CacheEntry<KnowledgeSearchResponse>>();
  private readonly topicCache = new Map<string, CacheEntry<KnowledgeTopicResponse>>();
  private readonly relatedCache = new Map<string, CacheEntry<KnowledgeRelatedResponse>>();

  constructor(options: WikipediaServiceOptions = {}) {
    this.fetchFn = options.fetchFn ?? ((url, init) => fetch(url, init));
    this.nowFn = options.nowFn ?? (() => Date.now());
    this.cacheTtlMs = options.cacheTtlMs ?? DEFAULT_CACHE_TTL_MS;
    this.timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.maxCacheEntries = options.maxCacheEntries ?? DEFAULT_MAX_CACHE_ENTRIES;
    this.userAgent = options.userAgent ?? DEFAULT_USER_AGENT;
  }

  clearCache(): void {
    this.searchCache.clear();
    this.topicCache.clear();
    this.relatedCache.clear();
  }

  private getCached<T>(map: Map<string, CacheEntry<T>>, key: string): T | null {
    const entry = map.get(key);
    if (!entry) return null;
    if (entry.expiresAt <= this.nowFn()) {
      map.delete(key);
      return null;
    }
    return entry.value;
  }

  private setCached<T>(map: Map<string, CacheEntry<T>>, key: string, value: T): void {
    if (map.size >= this.maxCacheEntries) {
      const oldestKey = map.keys().next().value;
      if (oldestKey) {
        map.delete(oldestKey);
      }
    }
    map.set(key, {
      value,
      expiresAt: this.nowFn() + this.cacheTtlMs,
    });
  }

  private async fetchJson(
    url: string
  ): Promise<
    | { ok: true; status: number; data: unknown }
    | { ok: false; status: number; reason: 'not_found' | 'rate_limited' | 'unavailable' }
  > {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const res = await this.fetchFn(url, {
        signal: controller.signal,
        headers: {
          Accept: 'application/json',
          'Api-User-Agent': this.userAgent,
          'User-Agent': this.userAgent,
        },
      });

      if (res.status === 404) {
        return { ok: false, status: 404, reason: 'not_found' };
      }
      if (res.status === 429) {
        return { ok: false, status: 429, reason: 'rate_limited' };
      }
      if (!res.ok) {
        return { ok: false, status: res.status, reason: 'unavailable' };
      }

      const data = await res.json();
      return { ok: true, status: res.status, data };
    } catch {
      return { ok: false, status: 503, reason: 'unavailable' };
    } finally {
      clearTimeout(timer);
    }
  }

  async searchTopics(
    rawQuery: string,
    options: SearchTopicsOptions = {}
  ): Promise<KnowledgeSearchResponse> {
    const trimmed = rawQuery.trim();
    const normalizedQuery = extractVoiceSearchTopic(trimmed) || trimmed;
    const limit = Math.min(Math.max(1, options.limit ?? 8), 20);
    const offset = Math.min(Math.max(0, options.offset ?? 0), 200);
    const fetchedAt = new Date(this.nowFn()).toISOString();

    if (!normalizedQuery) {
      return {
        mode: 'live',
        query: trimmed,
        normalizedQuery: '',
        count: 0,
        items: [],
        cached: false,
        fetchedAt,
      };
    }

    const cacheKey = `${normalizedQuery.toLowerCase()}::${limit}::${offset}`;
    const cached = this.getCached(this.searchCache, cacheKey);
    if (cached) {
      return {
        ...cached,
        query: trimmed,
        cached: true,
        fetchedAt,
      };
    }

    const params = new URLSearchParams({
      action: 'query',
      format: 'json',
      formatversion: '2',
      generator: 'search',
      gsrsearch: normalizedQuery,
      gsrlimit: String(limit),
      gsroffset: String(offset),
      gsrnamespace: '0',
      prop: 'pageimages|description|extracts|info',
      exintro: '1',
      explaintext: '1',
      exsentences: '2',
      piprop: 'thumbnail',
      pithumbsize: '320',
      inprop: 'url',
    });

    const url = `https://en.wikipedia.org/w/api.php?${params.toString()}`;
    const response = await this.fetchJson(url);

    if (!response.ok) {
      return {
        mode: 'unavailable',
        query: trimmed,
        normalizedQuery,
        count: 0,
        items: [],
        cached: false,
        fetchedAt,
        message:
          response.reason === 'rate_limited'
            ? 'Wikipedia is temporarily rate limiting requests. Please try again shortly.'
            : 'Wikipedia search is temporarily unavailable.',
      };
    }

    try {
      const parsed = parseWikipediaSearchResponse(response.data);
      const result: KnowledgeSearchResponse = {
        mode: 'live',
        query: trimmed,
        normalizedQuery,
        count: parsed.items.length,
        ...(typeof parsed.totalHits === 'number' ? { totalHits: parsed.totalHits } : {}),
        ...(typeof parsed.nextOffset === 'number' ? { nextOffset: parsed.nextOffset } : {}),
        items: parsed.items,
        cached: false,
        fetchedAt,
      };
      this.setCached(this.searchCache, cacheKey, result);
      return result;
    } catch {
      return {
        mode: 'unavailable',
        query: trimmed,
        normalizedQuery,
        count: 0,
        items: [],
        cached: false,
        fetchedAt,
        message: 'Wikipedia returned an unexpected response format.',
      };
    }
  }

  async getTopicOverview(rawTitle: string): Promise<KnowledgeTopicResponse> {
    const cleanTitle = extractVoiceSearchTopic(rawTitle) || rawTitle.trim();
    const fetchedAt = new Date(this.nowFn()).toISOString();

    if (!cleanTitle) {
      return {
        mode: 'not_found',
        topic: null,
        cached: false,
        fetchedAt,
        message: 'A topic title is required.',
      };
    }

    const cacheKey = cleanTitle.toLowerCase();
    const cached = this.getCached(this.topicCache, cacheKey);
    if (cached) {
      return {
        ...cached,
        cached: true,
        fetchedAt,
      };
    }

    const slug = cleanTitle.replace(/\s+/g, '_');
    const url = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(slug)}`;
    const response = await this.fetchJson(url);

    if (!response.ok) {
      if (response.reason === 'not_found') {
        const notFoundResult: KnowledgeTopicResponse = {
          mode: 'not_found',
          topic: null,
          cached: false,
          fetchedAt,
          message: `No Wikipedia article was found for "${cleanTitle}".`,
        };
        return notFoundResult;
      }

      return {
        mode: 'unavailable',
        topic: null,
        cached: false,
        fetchedAt,
        message:
          response.reason === 'rate_limited'
            ? 'Wikipedia is temporarily rate limiting requests. Please try again shortly.'
            : 'Unable to load topic overview from Wikipedia right now.',
      };
    }

    try {
      const topic = parseWikipediaSummaryResponse(response.data);
      const result: KnowledgeTopicResponse = {
        mode: 'live',
        topic,
        cached: false,
        fetchedAt,
      };
      this.setCached(this.topicCache, cacheKey, result);
      return result;
    } catch {
      return {
        mode: 'unavailable',
        topic: null,
        cached: false,
        fetchedAt,
        message: 'Wikipedia returned an unexpected topic summary format.',
      };
    }
  }

  async getRelatedTopics(rawTitle: string, limit = 8): Promise<KnowledgeRelatedResponse> {
    const cleanTitle = extractVoiceSearchTopic(rawTitle) || rawTitle.trim();
    const safeLimit = Math.min(Math.max(1, limit), 16);
    const fetchedAt = new Date(this.nowFn()).toISOString();

    if (!cleanTitle) {
      return {
        mode: 'not_found',
        title: '',
        count: 0,
        items: [],
        cached: false,
        fetchedAt,
        message: 'A topic title is required.',
      };
    }

    const cacheKey = `${cleanTitle.toLowerCase()}::${safeLimit}`;
    const cached = this.getCached(this.relatedCache, cacheKey);
    if (cached) {
      return {
        ...cached,
        cached: true,
        fetchedAt,
      };
    }

    const slug = cleanTitle.replace(/\s+/g, '_');
    const restUrl = `https://en.wikipedia.org/api/rest_v1/page/related/${encodeURIComponent(slug)}`;
    const restResponse = await this.fetchJson(restUrl);

    if (restResponse.ok) {
      try {
        const restItems = parseWikipediaRelatedRestResponse(
          restResponse.data,
          cleanTitle,
          safeLimit
        );
        if (restItems.length > 0) {
          const result: KnowledgeRelatedResponse = {
            mode: 'live',
            title: cleanTitle,
            count: restItems.length,
            items: restItems,
            cached: false,
            fetchedAt,
          };
          this.setCached(this.relatedCache, cacheKey, result);
          return result;
        }
      } catch {
        // Fall through to links API fallback below
      }
    } else if (restResponse.reason === 'not_found') {
      return {
        mode: 'not_found',
        title: cleanTitle,
        count: 0,
        items: [],
        cached: false,
        fetchedAt,
        message: `No related Wikipedia topics found for "${cleanTitle}".`,
      };
    } else if (restResponse.reason === 'rate_limited') {
      return {
        mode: 'unavailable',
        title: cleanTitle,
        count: 0,
        items: [],
        cached: false,
        fetchedAt,
        message: 'Wikipedia is temporarily rate limiting requests.',
      };
    }

    // Fallback to MediaWiki CirrusSearch morelike (returns semantically related Wikipedia topics)
    const fallbackParams = new URLSearchParams({
      action: 'query',
      format: 'json',
      formatversion: '2',
      generator: 'search',
      gsrsearch: `morelike:${cleanTitle}`,
      gsrlimit: String(Math.min(safeLimit + 4, 20)),
      gsrnamespace: '0',
      prop: 'description|pageimages|info',
      piprop: 'thumbnail',
      pithumbsize: '160',
      inprop: 'url',
    });
    const fallbackUrl = `https://en.wikipedia.org/w/api.php?${fallbackParams.toString()}`;
    const fallbackRes = await this.fetchJson(fallbackUrl);

    if (!fallbackRes.ok) {
      if (!restResponse.ok && restResponse.reason === 'unavailable') {
        return {
          mode: 'unavailable',
          title: cleanTitle,
          count: 0,
          items: [],
          cached: false,
          fetchedAt,
          message: 'Related topics are temporarily unavailable.',
        };
      }
      return {
        mode: 'live',
        title: cleanTitle,
        count: 0,
        items: [],
        cached: false,
        fetchedAt,
      };
    }

    const fallbackItems: RelatedKnowledgeTopic[] = parseWikipediaLinksFallbackResponse(
      fallbackRes.data,
      cleanTitle,
      safeLimit
    );

    const result: KnowledgeRelatedResponse = {
      mode: 'live',
      title: cleanTitle,
      count: fallbackItems.length,
      items: fallbackItems,
      cached: false,
      fetchedAt,
    };
    this.setCached(this.relatedCache, cacheKey, result);
    return result;
  }

  async exploreTopic(rawTitle: string, relatedLimit = 8): Promise<KnowledgeExploreResponse> {
    const cleanTitle = extractVoiceSearchTopic(rawTitle) || rawTitle.trim();
    const fetchedAt = new Date(this.nowFn()).toISOString();

    if (!cleanTitle) {
      return {
        mode: 'not_found',
        topic: null,
        related: [],
        cached: false,
        fetchedAt,
        message: 'A topic title is required.',
      };
    }

    const [topicRes, relatedRes] = await Promise.all([
      this.getTopicOverview(cleanTitle),
      this.getRelatedTopics(cleanTitle, relatedLimit),
    ]);

    if (topicRes.mode === 'not_found') {
      return {
        mode: 'not_found',
        topic: null,
        related: [],
        cached: topicRes.cached,
        fetchedAt,
        message: topicRes.message,
      };
    }

    if (topicRes.mode === 'unavailable') {
      return {
        mode: 'unavailable',
        topic: null,
        related: [],
        cached: false,
        fetchedAt,
        message: topicRes.message,
      };
    }

    return {
      mode: 'live',
      topic: topicRes.topic,
      related: relatedRes.mode === 'live' ? relatedRes.items : [],
      cached: topicRes.cached && relatedRes.cached,
      fetchedAt,
    };
  }
}
