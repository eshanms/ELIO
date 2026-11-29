import type { AcademicResearchPaper, ResearchProvider } from '../../types/elio.ts';

export interface ResearchFetchResponseLike {
  ok: boolean;
  status: number;
  json: () => Promise<unknown>;
}

export type ResearchFetchLike = (
  url: string,
  init?: RequestInit
) => Promise<ResearchFetchResponseLike>;

export interface ResearchProviderConfig {
  fetchFn?: ResearchFetchLike;
  timeoutMs?: number;
  userAgent?: string;
  mailto?: string;
  apiKey?: string;
}

export interface ProviderSearchResult {
  provider: ResearchProvider;
  providerName: string;
  items: AcademicResearchPaper[];
  totalResults?: number;
}

export interface ResearchSearchOptions {
  limit?: number;
  page?: number;
}

export interface ResearchServiceOptions {
  fetchFn?: ResearchFetchLike;
  nowFn?: () => number;
  cacheTtlMs?: number;
  timeoutMs?: number;
  maxCacheEntries?: number;
  openAlexApiKey?: string;
  crossrefMailto?: string;
  semanticScholarApiKey?: string;
  userAgent?: string;
}
