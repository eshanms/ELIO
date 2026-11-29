import type { AcademicResearchPaper } from '../../types/elio.ts';
import {
  extractOpenAlexShortId,
  normalizeDoi,
  normalizeOpenAlexWork,
} from './normalizer.ts';
import type {
  ProviderSearchResult,
  ResearchFetchLike,
  ResearchProviderConfig,
} from './types.ts';

const DEFAULT_TIMEOUT_MS = 7000;
const DEFAULT_USER_AGENT =
  'ELIO-Knowledge-Companion/1.0 (https://github.com/elio-knowledge; educational-research-discovery)';

const OPENALEX_SELECT_FIELDS = [
  'id',
  'doi',
  'title',
  'display_name',
  'publication_year',
  'publication_date',
  'type',
  'cited_by_count',
  'open_access',
  'best_oa_location',
  'primary_location',
  'authorships',
  'abstract_inverted_index',
  'topics',
  'concepts',
].join(',');

export class OpenAlexProviderError extends Error {
  readonly reason: 'timeout' | 'rate_limited' | 'not_found' | 'invalid_response' | 'unavailable';
  readonly statusCode: number;

  constructor(
    reason: 'timeout' | 'rate_limited' | 'not_found' | 'invalid_response' | 'unavailable',
    message: string,
    statusCode = 503
  ) {
    super(message);
    this.reason = reason;
    this.statusCode = statusCode;
  }
}

export class OpenAlexService {
  private readonly fetchFn: ResearchFetchLike;
  private readonly timeoutMs: number;
  private readonly userAgent: string;
  private readonly apiKey?: string;
  private readonly mailto?: string;

  constructor(config: ResearchProviderConfig = {}) {
    this.fetchFn = config.fetchFn ?? ((url, init) => fetch(url, init));
    this.timeoutMs = config.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.userAgent = config.userAgent ?? DEFAULT_USER_AGENT;
    this.apiKey = config.apiKey?.trim() || undefined;
    this.mailto = config.mailto?.trim() || undefined;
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
        throw new OpenAlexProviderError('not_found', 'Paper was not found in OpenAlex.', 404);
      }
      if (res.status === 429) {
        throw new OpenAlexProviderError(
          'rate_limited',
          'OpenAlex daily credit or rate limit reached.',
          429
        );
      }
      if (res.status === 401 || res.status === 403) {
        throw new OpenAlexProviderError(
          'unavailable',
          'OpenAlex access requires an active API key or tier.',
          res.status
        );
      }
      if (!res.ok) {
        throw new OpenAlexProviderError(
          'unavailable',
          `OpenAlex returned status ${res.status}.`,
          res.status
        );
      }

      return await res.json();
    } catch (err) {
      if (err instanceof OpenAlexProviderError) {
        throw err;
      }
      if (err instanceof Error && err.name === 'AbortError') {
        throw new OpenAlexProviderError('timeout', 'OpenAlex request timed out.', 504);
      }
      throw new OpenAlexProviderError('unavailable', 'OpenAlex could not be reached.', 503);
    } finally {
      clearTimeout(timer);
    }
  }

  async searchWorks(
    query: string,
    options: { limit?: number; page?: number } = {}
  ): Promise<ProviderSearchResult> {
    const limit = Math.min(Math.max(1, options.limit ?? 10), 20);
    const page = Math.min(Math.max(1, options.page ?? 1), 20);

    const params = new URLSearchParams({
      search: query,
      per_page: String(limit),
      page: String(page),
      select: OPENALEX_SELECT_FIELDS,
    });
    if (this.apiKey) {
      params.set('api_key', this.apiKey);
    }
    if (this.mailto) {
      params.set('mailto', this.mailto);
    }

    const url = `https://api.openalex.org/works?${params.toString()}`;
    const raw = await this.fetchJson(url);

    if (!raw || typeof raw !== 'object') {
      throw new OpenAlexProviderError('invalid_response', 'Invalid OpenAlex search response.', 502);
    }
    const rawResults = (raw as { results?: unknown }).results;
    if (!Array.isArray(rawResults)) {
      throw new OpenAlexProviderError('invalid_response', 'Missing OpenAlex results array.', 502);
    }

    const items: AcademicResearchPaper[] = [];
    for (const entry of rawResults) {
      const normalized = normalizeOpenAlexWork(entry);
      if (normalized) {
        items.push(normalized);
      }
    }

    const meta = (raw as { meta?: { count?: unknown } }).meta;
    const totalResults =
      typeof meta?.count === 'number' && Number.isFinite(meta.count) ? meta.count : undefined;

    return {
      provider: 'openalex',
      providerName: 'OpenAlex',
      items,
      ...(typeof totalResults === 'number' ? { totalResults } : {}),
    };
  }

  async getWork(idOrDoi: string): Promise<AcademicResearchPaper | null> {
    const shortId = extractOpenAlexShortId(idOrDoi);
    const doi = shortId ? undefined : normalizeDoi(idOrDoi);
    if (!shortId && !doi) return null;

    const identifier = shortId
      ? shortId
      : `https://doi.org/${doi}`;

    const params = new URLSearchParams({
      select: OPENALEX_SELECT_FIELDS,
    });
    if (this.apiKey) {
      params.set('api_key', this.apiKey);
    }
    if (this.mailto) {
      params.set('mailto', this.mailto);
    }

    const url = `https://api.openalex.org/works/${encodeURIComponent(identifier)}?${params.toString()}`;
    const raw = await this.fetchJson(url);
    return normalizeOpenAlexWork(raw);
  }
}
