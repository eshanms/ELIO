export interface BooksFetchResponseLike {
  ok: boolean;
  status: number;
  json: () => Promise<unknown>;
}

export type BooksFetchLike = (
  url: string,
  init?: RequestInit
) => Promise<BooksFetchResponseLike>;

export interface GoogleBooksServiceOptions {
  apiKey?: string;
  fetchFn?: BooksFetchLike;
  timeoutMs?: number;
  cacheTtlMs?: number;
  maxCacheEntries?: number;
  nowFn?: () => number;
  userAgent?: string;
}

export interface BookSearchOptions {
  limit?: number;
  page?: number;
}
