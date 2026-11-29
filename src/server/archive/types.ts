export interface ArchiveFetchResponseLike {
  ok: boolean;
  status: number;
  json: () => Promise<unknown>;
}

export type ArchiveFetchLike = (
  url: string,
  init?: RequestInit
) => Promise<ArchiveFetchResponseLike>;

export interface ArchiveServiceOptions {
  fetchFn?: ArchiveFetchLike;
  timeoutMs?: number;
  cacheTtlMs?: number;
  maxCacheEntries?: number;
  nowFn?: () => number;
  userAgent?: string;
}

export interface ArchiveSearchOptions {
  limit?: number;
  page?: number;
  mediatype?: 'all' | 'texts' | 'audio' | 'movies' | 'education';
}
