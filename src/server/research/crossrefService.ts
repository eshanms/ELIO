import type { AcademicResearchPaper } from '../../types/elio.ts';
import { normalizeCrossrefWork, normalizeDoi } from './normalizer.ts';
import type {
  ProviderSearchResult,
  ResearchFetchLike,
  ResearchProviderConfig,
} from './types.ts';

const DEFAULT_TIMEOUT_MS = 7000;
const DEFAULT_USER_AGENT =
  'ELIO-Knowledge-Companion/1.0 (https://github.com/elio-knowledge; educational-research-discovery)';

export class CrossrefProviderError extends Error {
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

export class CrossrefService {
  private readonly fetchFn: ResearchFetchLike;
  private readonly timeoutMs: number;
  private readonly userAgent: string;
  private readonly mailto?: string;

  constructor(config: ResearchProviderConfig = {}) {
    this.fetchFn = config.fetchFn ?? ((url, init) => fetch(url, init));
    this.timeoutMs = config.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.mailto = config.mailto?.trim() || undefined;
    this.userAgent =
      config.userAgent ??
      (this.mailto ? `${DEFAULT_USER_AGENT.slice(0, -1)}; mailto:${this.mailto})` : DEFAULT_USER_AGENT);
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
        throw new CrossrefProviderError('not_found', 'Paper was not found in Crossref.', 404);
      }
      if (res.status === 429) {
        throw new CrossrefProviderError(
          'rate_limited',
          'Crossref is temporarily rate limiting requests.',
          429
        );
      }
      if (!res.ok) {
        throw new CrossrefProviderError(
          'unavailable',
          `Crossref returned status ${res.status}.`,
          res.status
        );
      }

      return await res.json();
    } catch (err) {
      if (err instanceof CrossrefProviderError) {
        throw err;
      }
      if (err instanceof Error && err.name === 'AbortError') {
        throw new CrossrefProviderError('timeout', 'Crossref request timed out.', 504);
      }
      throw new CrossrefProviderError('unavailable', 'Crossref could not be reached.', 503);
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
    const offset = (page - 1) * limit;

    const params = new URLSearchParams({
      query,
      rows: String(limit),
      offset: String(offset),
      select:
        'DOI,title,author,published,published-print,published-online,issued,container-title,publisher,abstract,URL,type,subject,is-referenced-by-count,license,link',
    });
    if (this.mailto) {
      params.set('mailto', this.mailto);
    }

    const url = `https://api.crossref.org/works?${params.toString()}`;
    const raw = await this.fetchJson(url);

    if (!raw || typeof raw !== 'object') {
      throw new CrossrefProviderError('invalid_response', 'Invalid Crossref search response.', 502);
    }
    const message = (raw as { message?: unknown }).message;
    if (!message || typeof message !== 'object') {
      throw new CrossrefProviderError('invalid_response', 'Missing Crossref message payload.', 502);
    }

    const rawItems = (message as { items?: unknown }).items;
    if (!Array.isArray(rawItems)) {
      throw new CrossrefProviderError('invalid_response', 'Missing Crossref items array.', 502);
    }

    const items: AcademicResearchPaper[] = [];
    for (const entry of rawItems) {
      const normalized = normalizeCrossrefWork(entry);
      if (normalized) {
        items.push(normalized);
      }
    }

    const totalResults =
      typeof (message as { 'total-results'?: unknown })['total-results'] === 'number'
        ? ((message as { 'total-results': number })['total-results'])
        : undefined;

    return {
      provider: 'crossref',
      providerName: 'Crossref',
      items,
      ...(typeof totalResults === 'number' ? { totalResults } : {}),
    };
  }

  async getWorkByDoi(rawDoi: string): Promise<AcademicResearchPaper | null> {
    const doi = normalizeDoi(rawDoi);
    if (!doi) return null;

    const params = new URLSearchParams();
    if (this.mailto) {
      params.set('mailto', this.mailto);
    }
    const querySuffix = params.toString() ? `?${params.toString()}` : '';
    const url = `https://api.crossref.org/works/${encodeURIComponent(doi)}${querySuffix}`;

    const raw = await this.fetchJson(url);
    if (!raw || typeof raw !== 'object') {
      throw new CrossrefProviderError('invalid_response', 'Invalid Crossref work response.', 502);
    }
    const message = (raw as { message?: unknown }).message;
    return normalizeCrossrefWork(message);
  }
}
