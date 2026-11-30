import type { AcademicResearchPaper } from '../../types/elio.ts';
import {
  extractSemanticScholarId,
  normalizeDoi,
  normalizeSemanticScholarPaper,
} from './normalizer.ts';
import {
  SemanticScholarRateLimiter,
  sharedSemanticScholarRateLimiter,
} from './semanticScholarRateLimiter.ts';
import type {
  ProviderSearchResult,
  ResearchFetchLike,
  ResearchProviderConfig,
} from './types.ts';

const DEFAULT_TIMEOUT_MS = 7000;
const DEFAULT_USER_AGENT =
  'ELIO-Knowledge-Companion/1.0 (https://github.com/elio-knowledge; educational-research-discovery)';

const S2_FIELDS = [
  'paperId',
  'title',
  'abstract',
  'authors',
  'year',
  'publicationDate',
  'venue',
  'publicationTypes',
  'citationCount',
  'isOpenAccess',
  'openAccessPdf',
  'url',
  'externalIds',
  'fieldsOfStudy',
].join(',');

export class SemanticScholarProviderError extends Error {
  readonly reason: 'timeout' | 'rate_limited' | 'not_found' | 'invalid_response' | 'unavailable';
  readonly statusCode: number;

  constructor(
    reason: SemanticScholarProviderError['reason'],
    message: string,
    statusCode = 503
  ) {
    super(message);
    this.reason = reason;
    this.statusCode = statusCode;
  }
}

export interface SemanticScholarServiceConfig extends ResearchProviderConfig {
  rateLimiter?: SemanticScholarRateLimiter;
}

export class SemanticScholarService {
  private readonly fetchFn: ResearchFetchLike;
  private readonly timeoutMs: number;
  private readonly userAgent: string;
  private readonly apiKey?: string;
  private readonly rateLimiter: SemanticScholarRateLimiter;

  constructor(config: SemanticScholarServiceConfig = {}) {
    this.fetchFn = config.fetchFn ?? ((url, init) => fetch(url, init));
    this.timeoutMs = config.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.userAgent = config.userAgent ?? DEFAULT_USER_AGENT;
    this.apiKey = config.apiKey?.trim() || undefined;
    this.rateLimiter = config.rateLimiter ?? sharedSemanticScholarRateLimiter;
  }

  private async fetchJson(url: string): Promise<unknown> {
    return this.rateLimiter.schedule(async () => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);

      try {
        const headers: Record<string, string> = {
          Accept: 'application/json',
          'User-Agent': this.userAgent,
        };
        if (this.apiKey) {
          headers['x-api-key'] = this.apiKey;
        }

        const res = await this.fetchFn(url, {
          signal: controller.signal,
          headers,
        });

        if (res.status === 404) {
          throw new SemanticScholarProviderError(
            'not_found',
            'Paper was not found in Semantic Scholar.',
            404
          );
        }
        if (res.status === 429) {
          throw new SemanticScholarProviderError(
            'rate_limited',
            'Semantic Scholar rate limit reached. Configure SEMANTIC_SCHOLAR_API_KEY or retry shortly.',
            429
          );
        }
        if (res.status === 401 || res.status === 403) {
          throw new SemanticScholarProviderError(
            'unavailable',
            'Semantic Scholar API key was rejected or lacks access.',
            res.status
          );
        }
        if (!res.ok) {
          throw new SemanticScholarProviderError(
            'unavailable',
            `Semantic Scholar returned status ${res.status}.`,
            res.status
          );
        }

        return await res.json();
      } catch (err) {
        if (err instanceof SemanticScholarProviderError) {
          throw err;
        }
        if (err instanceof Error && err.name === 'AbortError') {
          throw new SemanticScholarProviderError(
            'timeout',
            'Semantic Scholar request timed out.',
            504
          );
        }
        throw new SemanticScholarProviderError(
          'unavailable',
          'Semantic Scholar could not be reached.',
          503
        );
      } finally {
        clearTimeout(timer);
      }
    });
  }

  async searchPapers(
    query: string,
    options: { limit?: number; page?: number } = {}
  ): Promise<ProviderSearchResult> {
    const limit = Math.min(Math.max(1, options.limit ?? 10), 20);
    const page = Math.min(Math.max(1, options.page ?? 1), 20);
    const offset = (page - 1) * limit;

    const params = new URLSearchParams({
      query,
      limit: String(limit),
      offset: String(offset),
      fields: S2_FIELDS,
    });

    const url = `https://api.semanticscholar.org/graph/v1/paper/search?${params.toString()}`;
    const raw = await this.fetchJson(url);

    if (!raw || typeof raw !== 'object') {
      throw new SemanticScholarProviderError(
        'invalid_response',
        'Invalid Semantic Scholar search response.',
        502
      );
    }

    const rawResults = (raw as { data?: unknown }).data;
    if (!Array.isArray(rawResults)) {
      throw new SemanticScholarProviderError(
        'invalid_response',
        'Missing Semantic Scholar data array.',
        502
      );
    }

    const items: AcademicResearchPaper[] = [];
    for (const entry of rawResults) {
      const normalized = normalizeSemanticScholarPaper(entry);
      if (normalized) {
        items.push(normalized);
      }
    }

    const total = (raw as { total?: unknown }).total;
    const totalResults =
      typeof total === 'number' && Number.isFinite(total) ? total : undefined;

    return {
      provider: 'semanticscholar',
      providerName: 'Semantic Scholar',
      items,
      ...(typeof totalResults === 'number' ? { totalResults } : {}),
    };
  }

  async getPaper(idOrDoi: string): Promise<AcademicResearchPaper | null> {
    const s2Id = extractSemanticScholarId(idOrDoi);
    const doi = s2Id ? undefined : normalizeDoi(idOrDoi);
    if (!s2Id && !doi) return null;

    const identifier = s2Id ? s2Id : `DOI:${doi}`;
    const params = new URLSearchParams({ fields: S2_FIELDS });
    const url = `https://api.semanticscholar.org/graph/v1/paper/${encodeURIComponent(identifier)}?${params.toString()}`;
    const raw = await this.fetchJson(url);
    return normalizeSemanticScholarPaper(raw);
  }
}
