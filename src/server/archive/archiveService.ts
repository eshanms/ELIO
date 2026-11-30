import type { ArchiveResource, ArchiveSearchResponse } from '../../types/elio.ts';
import { extractVoiceSearchTopic } from '../../utils/voiceQuery.ts';
import { normalizeArchiveDoc } from './normalizer.ts';
import type {
  ArchiveFetchLike,
  ArchiveSearchOptions,
  ArchiveServiceOptions,
} from './types.ts';

const DEFAULT_TIMEOUT_MS = 7000;
const DEFAULT_CACHE_TTL_MS = 10 * 60 * 1000;
const DEFAULT_MAX_CACHE_ENTRIES = 80;
const DEFAULT_USER_AGENT =
  'ELIO-Knowledge-Companion/1.0 (https://github.com/elio-knowledge; educational-archive-discovery)';

const ARCHIVE_FIELDS = [
  'identifier',
  'title',
  'creator',
  'description',
  'mediatype',
  'year',
  'collection',
  'format',
  'licenseurl',
  'access-restricted-item',
];

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

export class ArchiveProviderError extends Error {
  readonly reason: 'timeout' | 'rate_limited' | 'invalid_response' | 'unavailable';
  readonly statusCode: number;

  constructor(
    reason: ArchiveProviderError['reason'],
    message: string,
    statusCode = 503
  ) {
    super(message);
    this.reason = reason;
    this.statusCode = statusCode;
  }
}

function buildArchiveQuery(
  topicQuery: string,
  mediatype: NonNullable<ArchiveSearchOptions['mediatype']>
): string {
  // Strip parentheses/boolean operators that could break Lucene query syntax
  const sanitizedTopic = topicQuery
    .replace(/[()[\]{}"^~*:]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const mediaClause =
    mediatype === 'texts'
      ? 'mediatype:(texts)'
      : mediatype === 'audio'
        ? 'mediatype:(audio)'
        : mediatype === 'movies'
          ? 'mediatype:(movies)'
          : mediatype === 'education'
            ? '(mediatype:(texts OR audio OR movies) AND (collection:(education OR mit_ocw OR opensource) OR subject:(education OR lecture OR textbook)))'
            : 'mediatype:(texts OR audio OR movies)';

  return `(${sanitizedTopic}) AND ${mediaClause}`;
}

export class ArchiveService {
  private readonly fetchFn: ArchiveFetchLike;
  private readonly timeoutMs: number;
  private readonly cacheTtlMs: number;
  private readonly maxCacheEntries: number;
  private readonly nowFn: () => number;
  private readonly userAgent: string;

  private readonly searchCache = new Map<string, CacheEntry<ArchiveSearchResponse>>();

  constructor(options: ArchiveServiceOptions = {}) {
    this.fetchFn = options.fetchFn ?? ((url, init) => fetch(url, init));
    this.timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.cacheTtlMs = options.cacheTtlMs ?? DEFAULT_CACHE_TTL_MS;
    this.maxCacheEntries = options.maxCacheEntries ?? DEFAULT_MAX_CACHE_ENTRIES;
    this.nowFn = options.nowFn ?? (() => Date.now());
    this.userAgent = options.userAgent ?? DEFAULT_USER_AGENT;
  }

  clearCache(): void {
    this.searchCache.clear();
  }

  private getCached(key: string): ArchiveSearchResponse | null {
    const entry = this.searchCache.get(key);
    if (!entry) return null;
    if (entry.expiresAt <= this.nowFn()) {
      this.searchCache.delete(key);
      return null;
    }
    return entry.value;
  }

  private setCached(key: string, value: ArchiveSearchResponse): void {
    if (this.searchCache.size >= this.maxCacheEntries) {
      const oldestKey = this.searchCache.keys().next().value;
      if (oldestKey) this.searchCache.delete(oldestKey);
    }
    this.searchCache.set(key, {
      value,
      expiresAt: this.nowFn() + this.cacheTtlMs,
    });
  }

  async searchItems(
    rawQuery: string,
    options: ArchiveSearchOptions = {}
  ): Promise<{ statusCode: number; body: ArchiveSearchResponse }> {
    const trimmed = rawQuery.trim().slice(0, 160);
    const normalizedQuery = extractVoiceSearchTopic(trimmed) || trimmed;
    const limit = Math.min(Math.max(1, options.limit ?? 9), 20);
    const page = Math.min(Math.max(1, options.page ?? 1), 20);
    const mediatype = options.mediatype ?? 'all';
    const fetchedAt = new Date(this.nowFn()).toISOString();

    if (!normalizedQuery) {
      return {
        statusCode: 400,
        body: {
          mode: 'unavailable',
          query: trimmed,
          normalizedQuery: '',
          page,
          limit,
          count: 0,
          hasMore: false,
          items: [],
          cached: false,
          fetchedAt,
          message: 'Search query parameter "q" is required.',
        },
      };
    }

    const cacheKey = `${normalizedQuery.toLowerCase()}::${mediatype}::${limit}::${page}`;
    const cached = this.getCached(cacheKey);
    if (cached) {
      return {
        statusCode: 200,
        body: {
          ...cached,
          query: trimmed,
          cached: true,
          fetchedAt,
        },
      };
    }

    const luceneQuery = buildArchiveQuery(normalizedQuery, mediatype);
    const params = new URLSearchParams({
      q: luceneQuery,
      rows: String(limit),
      page: String(page),
      output: 'json',
    });
    for (const field of ARCHIVE_FIELDS) {
      params.append('fl[]', field);
    }

    const url = `https://archive.org/advancedsearch.php?${params.toString()}`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const res = await this.fetchFn(url, {
        signal: controller.signal,
        headers: {
          Accept: 'application/json',
          'User-Agent': this.userAgent,
        },
      });

      if (res.status === 429) {
        throw new ArchiveProviderError(
          'rate_limited',
          'Internet Archive rate limit reached. Please retry shortly.',
          429
        );
      }
      if (!res.ok) {
        throw new ArchiveProviderError(
          'unavailable',
          `Internet Archive returned status ${res.status}.`,
          res.status >= 500 ? 503 : res.status
        );
      }

      const raw = await res.json();
      const responseObj =
        raw && typeof raw === 'object' && 'response' in raw
          ? (raw as { response?: unknown }).response
          : undefined;
      if (!responseObj || typeof responseObj !== 'object') {
        throw new ArchiveProviderError(
          'invalid_response',
          'Received an invalid response from Internet Archive.',
          502
        );
      }

      const docs = (responseObj as { docs?: unknown }).docs;
      const numFoundRaw = (responseObj as { numFound?: unknown }).numFound;
      if (!Array.isArray(docs)) {
        throw new ArchiveProviderError(
          'invalid_response',
          'Missing docs array in Internet Archive response.',
          502
        );
      }

      const items: ArchiveResource[] = [];
      for (const doc of docs) {
        const normalized = normalizeArchiveDoc(doc);
        if (normalized) {
          items.push(normalized);
        }
      }

      const totalFound =
        typeof numFoundRaw === 'number' && Number.isFinite(numFoundRaw)
          ? Math.max(0, Math.floor(numFoundRaw))
          : undefined;

      const hasMore =
        typeof totalFound === 'number'
          ? page * limit < totalFound && items.length > 0
          : items.length >= limit;

      const body: ArchiveSearchResponse = {
        mode: 'live',
        query: trimmed,
        normalizedQuery,
        page,
        limit,
        count: items.length,
        ...(typeof totalFound === 'number' ? { totalFound } : {}),
        hasMore,
        items,
        cached: false,
        fetchedAt,
      };

      this.setCached(cacheKey, body);
      return { statusCode: 200, body };
    } catch (err) {
      const providerErr =
        err instanceof ArchiveProviderError
          ? err
          : err instanceof Error && err.name === 'AbortError'
            ? new ArchiveProviderError('timeout', 'Internet Archive request timed out.', 504)
            : new ArchiveProviderError(
                'unavailable',
                'Internet Archive could not be reached right now.',
                503
              );

      return {
        statusCode: providerErr.statusCode,
        body: {
          mode: 'unavailable',
          query: trimmed,
          normalizedQuery,
          page,
          limit,
          count: 0,
          hasMore: false,
          items: [],
          cached: false,
          fetchedAt,
          message: providerErr.message,
        },
      };
    } finally {
      clearTimeout(timer);
    }
  }
}
