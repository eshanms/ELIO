import type { EducationalVideo } from '../../types/elio.ts';

export interface VideoFetchResponseLike {
  ok: boolean;
  status: number;
  json: () => Promise<unknown>;
}

export type VideoFetchLike = (
  url: string,
  init?: RequestInit
) => Promise<VideoFetchResponseLike>;

export interface YouTubeServiceConfig {
  apiKey?: string;
  fetchFn?: VideoFetchLike;
  timeoutMs?: number;
}

export interface VideoServiceConfig {
  youtubeApiKey?: string;
  fetchFn?: VideoFetchLike;
  timeoutMs?: number;
  cacheTtlMs?: number;
  nowFn?: () => number;
}

export interface YouTubeSearchResult {
  items: EducationalVideo[];
  nextPageToken?: string;
  prevPageToken?: string;
  totalResults?: number;
}
