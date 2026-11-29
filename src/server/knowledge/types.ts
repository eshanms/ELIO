import type {
  KnowledgeExploreResponse,
  KnowledgeRelatedResponse,
  KnowledgeSearchItem,
  KnowledgeSearchResponse,
  KnowledgeTopicOverview,
  KnowledgeTopicResponse,
  RelatedKnowledgeTopic,
} from '../../types/elio.ts';

export type {
  KnowledgeExploreResponse,
  KnowledgeRelatedResponse,
  KnowledgeSearchItem,
  KnowledgeSearchResponse,
  KnowledgeTopicOverview,
  KnowledgeTopicResponse,
  RelatedKnowledgeTopic,
};

export type KnowledgeFetchLike = (
  input: string,
  init?: { signal?: AbortSignal; headers?: Record<string, string> }
) => Promise<{
  ok: boolean;
  status: number;
  json: () => Promise<unknown>;
}>;

export interface WikipediaServiceOptions {
  fetchFn?: KnowledgeFetchLike;
  nowFn?: () => number;
  cacheTtlMs?: number;
  timeoutMs?: number;
  maxCacheEntries?: number;
  userAgent?: string;
}

export interface SearchTopicsOptions {
  limit?: number;
  offset?: number;
}
