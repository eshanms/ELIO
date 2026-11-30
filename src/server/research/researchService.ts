import type {
  AcademicResearchPaper,
  ResearchPaperResponse,
  ResearchProvider,
  ResearchProviderIssue,
  ResearchSearchResponse,
} from '../../types/elio.ts';
import { extractVoiceSearchTopic } from '../../utils/voiceQuery.ts';
import { CrossrefProviderError, CrossrefService } from './crossrefService.ts';
import {
  deduplicateAndMergePapers,
  extractOpenAlexShortId,
  extractSemanticScholarId,
  mergeResearchPapers,
  normalizeDoi,
} from './normalizer.ts';
import { OpenAlexProviderError, OpenAlexService } from './openalexService.ts';
import {
  SemanticScholarProviderError,
  SemanticScholarService,
} from './semanticScholarService.ts';
import type { ResearchSearchOptions, ResearchServiceOptions } from './types.ts';

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const DEFAULT_CACHE_TTL_MS = 10 * 60 * 1000;
const DEFAULT_MAX_CACHE_ENTRIES = 80;
const DEFAULT_MAX_PAPER_CACHE = 300;

export class ResearchService {
  private readonly openAlex: OpenAlexService;
  private readonly crossref: CrossrefService;
  private readonly semanticScholar: SemanticScholarService;
  private readonly nowFn: () => number;
  private readonly cacheTtlMs: number;
  private readonly maxCacheEntries: number;

  private readonly searchCache = new Map<string, CacheEntry<ResearchSearchResponse>>();
  private readonly paperCache = new Map<string, CacheEntry<AcademicResearchPaper>>();

  constructor(options: ResearchServiceOptions = {}) {
    this.nowFn = options.nowFn ?? (() => Date.now());
    this.cacheTtlMs = options.cacheTtlMs ?? DEFAULT_CACHE_TTL_MS;
    this.maxCacheEntries = options.maxCacheEntries ?? DEFAULT_MAX_CACHE_ENTRIES;

    this.openAlex = new OpenAlexService({
      fetchFn: options.fetchFn,
      timeoutMs: options.timeoutMs,
      apiKey: options.openAlexApiKey,
      mailto: options.crossrefMailto,
      userAgent: options.userAgent,
    });

    this.crossref = new CrossrefService({
      fetchFn: options.fetchFn,
      timeoutMs: options.timeoutMs,
      mailto: options.crossrefMailto,
      userAgent: options.userAgent,
    });

    this.semanticScholar = new SemanticScholarService({
      fetchFn: options.fetchFn,
      timeoutMs: options.timeoutMs,
      apiKey: options.semanticScholarApiKey,
      userAgent: options.userAgent,
    });
  }

  clearCache(): void {
    this.searchCache.clear();
    this.paperCache.clear();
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

  private setCached<T>(
    map: Map<string, CacheEntry<T>>,
    key: string,
    value: T,
    maxEntries = this.maxCacheEntries
  ): void {
    if (map.size >= maxEntries) {
      const oldestKey = map.keys().next().value;
      if (oldestKey) map.delete(oldestKey);
    }
    map.set(key, {
      value,
      expiresAt: this.nowFn() + this.cacheTtlMs,
    });
  }

  private indexPapers(papers: AcademicResearchPaper[]): void {
    for (const paper of papers) {
      this.setCached(this.paperCache, paper.id, paper, DEFAULT_MAX_PAPER_CACHE);
      if (paper.doi) {
        this.setCached(this.paperCache, `doi:${paper.doi}`, paper, DEFAULT_MAX_PAPER_CACHE);
      }
    }
  }

  async searchPapers(
    rawQuery: string,
    options: ResearchSearchOptions = {}
  ): Promise<ResearchSearchResponse> {
    const trimmed = rawQuery.trim();
    const normalizedQuery = extractVoiceSearchTopic(trimmed) || trimmed;
    const limit = Math.min(Math.max(1, options.limit ?? 10), 20);
    const page = Math.min(Math.max(1, options.page ?? 1), 20);
    const fetchedAt = new Date(this.nowFn()).toISOString();

    if (!normalizedQuery) {
      return {
        mode: 'live',
        query: trimmed,
        normalizedQuery: '',
        page,
        limit,
        count: 0,
        hasMore: false,
        items: [],
        providersUsed: [],
        failedProviders: [],
        cached: false,
        fetchedAt,
      };
    }

    const cacheKey = `${normalizedQuery.toLowerCase()}::${limit}::${page}`;
    const cached = this.getCached(this.searchCache, cacheKey);
    if (cached) {
      return {
        ...cached,
        query: trimmed,
        cached: true,
        fetchedAt,
      };
    }

    const perProviderLimit = Math.min(20, Math.max(limit, 8));
    const [openAlexSettled, crossrefSettled, semanticScholarSettled] = await Promise.allSettled([
      this.openAlex.searchWorks(normalizedQuery, { limit: perProviderLimit, page }),
      this.crossref.searchWorks(normalizedQuery, { limit: perProviderLimit, page }),
      this.semanticScholar.searchPapers(normalizedQuery, { limit: perProviderLimit, page }),
    ]);

    const collected: AcademicResearchPaper[] = [];
    const providersUsed: ResearchProvider[] = [];
    const failedProviders: ResearchProviderIssue[] = [];
    let hasMore = false;

    if (openAlexSettled.status === 'fulfilled') {
      providersUsed.push('openalex');
      collected.push(...openAlexSettled.value.items);
      if (
        typeof openAlexSettled.value.totalResults === 'number' &&
        page * perProviderLimit < openAlexSettled.value.totalResults
      ) {
        hasMore = true;
      } else if (openAlexSettled.value.items.length >= perProviderLimit) {
        hasMore = true;
      }
    } else {
      const reason =
        openAlexSettled.reason instanceof OpenAlexProviderError
          ? openAlexSettled.reason.message
          : 'OpenAlex search is temporarily unavailable.';
      failedProviders.push({
        provider: 'openalex',
        providerName: 'OpenAlex',
        reason,
      });
    }

    if (crossrefSettled.status === 'fulfilled') {
      providersUsed.push('crossref');
      collected.push(...crossrefSettled.value.items);
      if (
        typeof crossrefSettled.value.totalResults === 'number' &&
        page * perProviderLimit < crossrefSettled.value.totalResults
      ) {
        hasMore = true;
      } else if (crossrefSettled.value.items.length >= perProviderLimit) {
        hasMore = true;
      }
    } else {
      const reason =
        crossrefSettled.reason instanceof CrossrefProviderError
          ? crossrefSettled.reason.message
          : 'Crossref search is temporarily unavailable.';
      failedProviders.push({
        provider: 'crossref',
        providerName: 'Crossref',
        reason,
      });
    }

    if (semanticScholarSettled.status === 'fulfilled') {
      providersUsed.push('semanticscholar');
      collected.push(...semanticScholarSettled.value.items);
      if (
        typeof semanticScholarSettled.value.totalResults === 'number' &&
        page * perProviderLimit < semanticScholarSettled.value.totalResults
      ) {
        hasMore = true;
      } else if (semanticScholarSettled.value.items.length >= perProviderLimit) {
        hasMore = true;
      }
    } else {
      const reason =
        semanticScholarSettled.reason instanceof SemanticScholarProviderError
          ? semanticScholarSettled.reason.message
          : 'Semantic Scholar search is temporarily unavailable.';
      failedProviders.push({
        provider: 'semanticscholar',
        providerName: 'Semantic Scholar',
        reason,
      });
    }

    if (providersUsed.length === 0) {
      return {
        mode: 'unavailable',
        query: trimmed,
        normalizedQuery,
        page,
        limit,
        count: 0,
        hasMore: false,
        items: [],
        providersUsed: [],
        failedProviders,
        cached: false,
        fetchedAt,
        message: 'Academic research providers are temporarily unavailable. Please retry shortly.',
      };
    }

    const deduplicated = deduplicateAndMergePapers(collected);

    // Prioritize items corroborated by multiple providers or containing abstracts, then keep limit
    const sorted = [...deduplicated].sort((a, b) => {
      const aScore =
        (a.providers.length > 1 ? 4 : 0) +
        (a.abstract ? 2 : 0) +
        (a.openAccess ? 1 : 0);
      const bScore =
        (b.providers.length > 1 ? 4 : 0) +
        (b.abstract ? 2 : 0) +
        (b.openAccess ? 1 : 0);
      return bScore - aScore;
    });

    const items = sorted.slice(0, limit);
    this.indexPapers(items);

    const mode: ResearchSearchResponse['mode'] =
      failedProviders.length > 0 ? 'partial' : 'live';

    const response: ResearchSearchResponse = {
      mode,
      query: trimmed,
      normalizedQuery,
      page,
      limit,
      count: items.length,
      hasMore,
      items,
      providersUsed,
      failedProviders,
      cached: false,
      fetchedAt,
    };

    if (mode === 'live') {
      this.setCached(this.searchCache, cacheKey, response);
    }
    return response;
  }

  async getPaperById(rawId: string): Promise<ResearchPaperResponse> {
    const cleanId = rawId.trim();
    const fetchedAt = new Date(this.nowFn()).toISOString();

    if (!cleanId) {
      return {
        mode: 'not_found',
        paper: null,
        cached: false,
        fetchedAt,
        message: 'A valid paper identifier or DOI is required.',
      };
    }

    const directCached = this.getCached(this.paperCache, cleanId);
    if (directCached) {
      return {
        mode: 'live',
        paper: directCached,
        cached: true,
        fetchedAt,
      };
    }

    const doi = normalizeDoi(cleanId);
    if (doi) {
      const doiCached = this.getCached(this.paperCache, `doi:${doi}`);
      if (doiCached) {
        return {
          mode: 'live',
          paper: doiCached,
          cached: true,
          fetchedAt,
        };
      }
    }

    // Check OpenAlex ID format (W12345 or paper-oa-w12345) or Semantic Scholar ID (paper-s2-<hex>)
    const oaMatch = cleanId.match(/^paper-oa-(w\d+)$/i);
    const oaId = oaMatch ? oaMatch[1].toUpperCase() : extractOpenAlexShortId(cleanId);
    const s2Id = oaId ? undefined : extractSemanticScholarId(cleanId);

    if (!doi && !oaId && !s2Id) {
      return {
        mode: 'not_found',
        paper: null,
        cached: false,
        fetchedAt,
        message: `Paper "${cleanId}" was not found. Search for the topic or look up by DOI, OpenAlex ID, or Semantic Scholar ID.`,
      };
    }

    const tasks: Array<Promise<AcademicResearchPaper | null>> = [];
    if (oaId) {
      tasks.push(this.openAlex.getWork(oaId));
    } else if (s2Id) {
      tasks.push(this.semanticScholar.getPaper(s2Id));
    } else if (doi) {
      tasks.push(this.openAlex.getWork(doi));
      tasks.push(this.crossref.getWorkByDoi(doi));
      tasks.push(this.semanticScholar.getPaper(doi));
    }

    const settled = await Promise.allSettled(tasks);
    const foundPapers: AcademicResearchPaper[] = [];
    let anyNotFound = false;
    let anyError = false;

    for (const outcome of settled) {
      if (outcome.status === 'fulfilled') {
        if (outcome.value) {
          foundPapers.push(outcome.value);
        } else {
          anyNotFound = true;
        }
      } else {
        const err = outcome.reason;
        if (
          (err instanceof OpenAlexProviderError && err.reason === 'not_found') ||
          (err instanceof CrossrefProviderError && err.reason === 'not_found') ||
          (err instanceof SemanticScholarProviderError && err.reason === 'not_found')
        ) {
          anyNotFound = true;
        } else {
          anyError = true;
        }
      }
    }

    if (foundPapers.length === 0) {
      if (anyNotFound && !anyError) {
        return {
          mode: 'not_found',
          paper: null,
          cached: false,
          fetchedAt,
          message: `No scholarly record matched "${cleanId}".`,
        };
      }
      return {
        mode: 'unavailable',
        paper: null,
        cached: false,
        fetchedAt,
        message: 'Academic providers could not be reached for this paper right now.',
      };
    }

    const paper = foundPapers.reduce((acc, next) => mergeResearchPapers(acc, next));

    this.indexPapers([paper]);
    return {
      mode: 'live',
      paper,
      cached: false,
      fetchedAt,
    };
  }
}
