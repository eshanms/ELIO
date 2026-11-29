import type {
  BookDetailResponse,
  BookResource,
  BookSearchResponse,
} from '../../types/elio.ts';
import { extractVoiceSearchTopic } from '../../utils/voiceQuery.ts';
import { normalizeGoogleBookVolume, validateBookVolumeId } from './normalizer.ts';
import type {
  BookSearchOptions,
  BooksFetchLike,
  GoogleBooksServiceOptions,
} from './types.ts';

const DEFAULT_TIMEOUT_MS = 7000;
const DEFAULT_CACHE_TTL_MS = 10 * 60 * 1000;
const DEFAULT_MAX_CACHE_ENTRIES = 80;
const DEFAULT_USER_AGENT =
  'ELIO-Knowledge-Companion/1.0 (https://github.com/elio-knowledge; educational-book-discovery)';

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

export class GoogleBooksProviderError extends Error {
  readonly reason:
    | 'invalid_input'
    | 'rate_limited'
    | 'not_found'
    | 'timeout'
    | 'invalid_response'
    | 'unavailable';
  readonly statusCode: number;

  constructor(
    reason: GoogleBooksProviderError['reason'],
    message: string,
    statusCode = 503
  ) {
    super(message);
    this.reason = reason;
    this.statusCode = statusCode;
  }
}

export class GoogleBooksService {
  private readonly apiKey?: string;
  private readonly fetchFn: BooksFetchLike;
  private readonly timeoutMs: number;
  private readonly cacheTtlMs: number;
  private readonly maxCacheEntries: number;
  private readonly nowFn: () => number;
  private readonly userAgent: string;

  private readonly searchCache = new Map<string, CacheEntry<BookSearchResponse>>();
  private readonly detailCache = new Map<string, CacheEntry<BookDetailResponse>>();

  constructor(options: GoogleBooksServiceOptions = {}) {
    this.apiKey = options.apiKey?.trim() || undefined;
    this.fetchFn = options.fetchFn ?? ((url, init) => fetch(url, init));
    this.timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.cacheTtlMs = options.cacheTtlMs ?? DEFAULT_CACHE_TTL_MS;
    this.maxCacheEntries = options.maxCacheEntries ?? DEFAULT_MAX_CACHE_ENTRIES;
    this.nowFn = options.nowFn ?? (() => Date.now());
    this.userAgent = options.userAgent ?? DEFAULT_USER_AGENT;
  }

  clearCache(): void {
    this.searchCache.clear();
    this.detailCache.clear();
  }

  isConfigured(): boolean {
    return Boolean(this.apiKey);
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
      if (oldestKey) map.delete(oldestKey);
    }
    map.set(key, {
      value,
      expiresAt: this.nowFn() + this.cacheTtlMs,
    });
  }

  private async fetchJson(url: string): Promise<unknown> {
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

      if (res.status === 404) {
        throw new GoogleBooksProviderError(
          'not_found',
          'Book volume was not found in Google Books.',
          404
        );
      }
      if (res.status === 429) {
        throw new GoogleBooksProviderError(
          'rate_limited',
          'Google Books API quota or rate limit was reached. Configure GOOGLE_BOOKS_API_KEY or retry shortly.',
          429
        );
      }

      const data = await res.json().catch(() => null);

      if (!res.ok) {
        const errorMsg =
          data &&
          typeof data === 'object' &&
          'error' in data &&
          data.error &&
          typeof data.error === 'object' &&
          'message' in data.error &&
          typeof data.error.message === 'string'
            ? data.error.message
            : '';

        if (res.status === 403 && /quota|rate|limit/i.test(errorMsg)) {
          throw new GoogleBooksProviderError(
            'rate_limited',
            'Google Books quota exceeded. Try again later or configure GOOGLE_BOOKS_API_KEY.',
            429
          );
        }
        if (res.status === 400 && /key/i.test(errorMsg)) {
          throw new GoogleBooksProviderError(
            'unavailable',
            'Configured Google Books API key was rejected.',
            503
          );
        }
        throw new GoogleBooksProviderError(
          'unavailable',
          `Google Books returned status ${res.status}.`,
          res.status >= 500 ? 503 : res.status
        );
      }

      if (!data || typeof data !== 'object') {
        throw new GoogleBooksProviderError(
          'invalid_response',
          'Received an invalid response from Google Books.',
          502
        );
      }

      return data;
    } catch (err) {
      if (err instanceof GoogleBooksProviderError) {
        throw err;
      }
      if (err instanceof Error && err.name === 'AbortError') {
        throw new GoogleBooksProviderError('timeout', 'Google Books request timed out.', 504);
      }
      throw new GoogleBooksProviderError(
        'unavailable',
        'Google Books could not be reached right now.',
        503
      );
    } finally {
      clearTimeout(timer);
    }
  }

  async searchBooks(
    rawQuery: string,
    options: BookSearchOptions = {}
  ): Promise<{ statusCode: number; body: BookSearchResponse }> {
    const trimmed = rawQuery.trim().slice(0, 160);
    const normalizedQuery = extractVoiceSearchTopic(trimmed) || trimmed;
    const limit = Math.min(Math.max(1, options.limit ?? 12), 20);
    const page = Math.min(Math.max(1, options.page ?? 1), 20);
    const fetchedAt = new Date(this.nowFn()).toISOString();
    const apiKeyConfigured = this.isConfigured();

    if (!normalizedQuery) {
      return {
        statusCode: 400,
        body: {
          mode: 'unavailable',
          apiKeyConfigured,
          query: trimmed,
          normalizedQuery: '',
          page,
          limit,
          count: 0,
          hasMore: false,
          items: [],
          cached: false,
          fetchedAt,
          message: 'A search query parameter "q" is required.',
        },
      };
    }

    const cacheKey = `${normalizedQuery.toLowerCase()}::${limit}::${page}`;
    const cached = this.getCached(this.searchCache, cacheKey);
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

    const startIndex = (page - 1) * limit;
    const params = new URLSearchParams({
      q: normalizedQuery,
      startIndex: String(startIndex),
      maxResults: String(limit),
      printType: 'books',
    });
    if (this.apiKey) {
      params.set('key', this.apiKey);
    }

    try {
      const raw = await this.fetchJson(
        `https://www.googleapis.com/books/v1/volumes?${params.toString()}`
      );
      const record = raw as { totalItems?: unknown; items?: unknown };
      const rawItems = Array.isArray(record.items) ? record.items : [];
      const items: BookResource[] = [];
      for (const entry of rawItems) {
        const normalized = normalizeGoogleBookVolume(entry);
        if (normalized) {
          items.push(normalized);
        }
      }

      const totalItems =
        typeof record.totalItems === 'number' && Number.isFinite(record.totalItems)
          ? Math.max(0, Math.floor(record.totalItems))
          : undefined;

      const hasMore =
        typeof totalItems === 'number'
          ? startIndex + items.length < totalItems && items.length > 0
          : items.length >= limit;

      const response: BookSearchResponse = {
        mode: 'live',
        apiKeyConfigured,
        query: trimmed,
        normalizedQuery,
        page,
        limit,
        count: items.length,
        ...(typeof totalItems === 'number' ? { totalItems } : {}),
        hasMore,
        items,
        cached: false,
        fetchedAt,
      };

      this.setCached(this.searchCache, cacheKey, response);
      return { statusCode: 200, body: response };
    } catch (err) {
      const providerErr =
        err instanceof GoogleBooksProviderError
          ? err
          : new GoogleBooksProviderError(
              'unavailable',
              'Google Books search is temporarily unavailable.',
              503
            );

      return {
        statusCode: providerErr.statusCode,
        body: {
          mode: 'unavailable',
          apiKeyConfigured,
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
    }
  }

  async getBookById(
    rawId: string
  ): Promise<{ statusCode: number; body: BookDetailResponse }> {
    const volumeId = validateBookVolumeId(rawId);
    const fetchedAt = new Date(this.nowFn()).toISOString();
    const apiKeyConfigured = this.isConfigured();

    if (!volumeId) {
      return {
        statusCode: 400,
        body: {
          mode: 'not_found',
          apiKeyConfigured,
          book: null,
          cached: false,
          fetchedAt,
          message: 'A valid Google Books volume ID is required.',
        },
      };
    }

    const cached = this.getCached(this.detailCache, volumeId);
    if (cached) {
      return {
        statusCode: 200,
        body: {
          ...cached,
          cached: true,
          fetchedAt,
        },
      };
    }

    const params = new URLSearchParams();
    if (this.apiKey) {
      params.set('key', this.apiKey);
    }
    const queryStr = params.toString();
    const url = `https://www.googleapis.com/books/v1/volumes/${encodeURIComponent(volumeId)}${
      queryStr ? `?${queryStr}` : ''
    }`;

    try {
      const raw = await this.fetchJson(url);
      const book = normalizeGoogleBookVolume(raw);
      if (!book) {
        return {
          statusCode: 404,
          body: {
            mode: 'not_found',
            apiKeyConfigured,
            book: null,
            cached: false,
            fetchedAt,
            message: 'Book metadata was not available.',
          },
        };
      }

      const response: BookDetailResponse = {
        mode: 'live',
        apiKeyConfigured,
        book,
        cached: false,
        fetchedAt,
      };
      this.setCached(this.detailCache, volumeId, response);
      return { statusCode: 200, body: response };
    } catch (err) {
      const providerErr =
        err instanceof GoogleBooksProviderError
          ? err
          : new GoogleBooksProviderError(
              'unavailable',
              'Unable to load Google Books details right now.',
              503
            );

      return {
        statusCode: providerErr.statusCode,
        body: {
          mode: providerErr.reason === 'not_found' ? 'not_found' : 'unavailable',
          apiKeyConfigured,
          book: null,
          cached: false,
          fetchedAt,
          message: providerErr.message,
        },
      };
    }
  }
}
