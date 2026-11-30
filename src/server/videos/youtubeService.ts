import type { EducationalVideo } from '../../types/elio.ts';
import {
  deduplicateVideos,
  normalizeYouTubeItem,
  normalizeYouTubeSearchOnlyItem,
  type RawYouTubeSearchItem,
  type RawYouTubeVideoItem,
} from './normalizer.ts';
import type {
  VideoFetchLike,
  YouTubeSearchResult,
  YouTubeServiceConfig,
} from './types.ts';

const DEFAULT_TIMEOUT_MS = 7000;
const YOUTUBE_API_BASE = 'https://www.googleapis.com/youtube/v3';

export type YouTubeErrorReason =
  | 'missing_api_key'
  | 'quota_exceeded'
  | 'rate_limited'
  | 'timeout'
  | 'not_found'
  | 'invalid_request'
  | 'invalid_response'
  | 'unavailable';

export class YouTubeProviderError extends Error {
  readonly reason: YouTubeErrorReason;
  readonly statusCode: number;

  constructor(reason: YouTubeErrorReason, message: string, statusCode = 503) {
    super(message);
    this.reason = reason;
    this.statusCode = statusCode;
  }
}

export class YouTubeService {
  private readonly apiKey?: string;
  private readonly fetchFn: VideoFetchLike;
  private readonly timeoutMs: number;

  constructor(config: YouTubeServiceConfig = {}) {
    this.apiKey = config.apiKey?.trim() || undefined;
    this.fetchFn = config.fetchFn ?? ((url, init) => fetch(url, init));
    this.timeoutMs = config.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  }

  isConfigured(): boolean {
    return Boolean(this.apiKey);
  }

  private async fetchJson(url: string): Promise<unknown> {
    if (!this.apiKey) {
      throw new YouTubeProviderError(
        'missing_api_key',
        'Live video search requires a server-side YOUTUBE_API_KEY.',
        503
      );
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const res = await this.fetchFn(url, {
        signal: controller.signal,
        headers: {
          Accept: 'application/json',
        },
      });

      let payload: unknown = null;
      try {
        payload = await res.json();
      } catch {
        payload = null;
      }

      if (!res.ok) {
        const apiErr = (
          payload as {
            error?: {
              message?: string;
              errors?: Array<{ reason?: string }>;
            };
          } | null
        )?.error;
        const apiReason = apiErr?.errors?.[0]?.reason?.toLowerCase() ?? '';

        if (
          res.status === 403 &&
          (apiReason.includes('quota') ||
            apiReason.includes('dailylimit') ||
            apiReason.includes('ratelimit'))
        ) {
          throw new YouTubeProviderError(
            'quota_exceeded',
            'YouTube Data API daily quota has been reached. Try again later or search directly on YouTube.',
            429
          );
        }
        if (res.status === 429) {
          throw new YouTubeProviderError(
            'rate_limited',
            'YouTube API rate limit reached. Please wait a moment and retry.',
            429
          );
        }
        if (res.status === 400) {
          throw new YouTubeProviderError(
            'invalid_request',
            'Invalid search or pagination parameter for YouTube search.',
            400
          );
        }
        if (res.status === 404) {
          throw new YouTubeProviderError('not_found', 'Video was not found on YouTube.', 404);
        }

        throw new YouTubeProviderError(
          'unavailable',
          'YouTube Data API could not complete this request right now.',
          503
        );
      }

      if (!payload || typeof payload !== 'object') {
        throw new YouTubeProviderError(
          'invalid_response',
          'Received an invalid response from YouTube.',
          502
        );
      }

      return payload;
    } catch (err) {
      if (err instanceof YouTubeProviderError) {
        throw err;
      }
      if (err instanceof Error && err.name === 'AbortError') {
        throw new YouTubeProviderError(
          'timeout',
          'YouTube search timed out before completing.',
          504
        );
      }
      throw new YouTubeProviderError(
        'unavailable',
        'YouTube service could not be reached.',
        503
      );
    } finally {
      clearTimeout(timer);
    }
  }

  private buildEducationalSearchQuery(query: string): string {
    const clean = query.trim();
    const hasFormatHint = /\b(lecture|tutorial|course|documentary|explained|explainer|lesson|seminar)\b/i.test(
      clean
    );
    return hasFormatHint ? clean : `${clean} (lecture OR tutorial OR course OR explained)`;
  }

  async searchEducationalVideos(
    query: string,
    options: { limit?: number; pageToken?: string } = {}
  ): Promise<YouTubeSearchResult> {
    if (!this.apiKey) {
      throw new YouTubeProviderError(
        'missing_api_key',
        'Live video search requires YOUTUBE_API_KEY.',
        503
      );
    }

    const limit = Math.min(Math.max(1, options.limit ?? 12), 20);
    const params = new URLSearchParams({
      key: this.apiKey,
      part: 'snippet',
      type: 'video',
      q: this.buildEducationalSearchQuery(query),
      maxResults: String(limit),
      relevanceLanguage: 'en',
      safeSearch: 'moderate',
    });
    if (options.pageToken) {
      params.set('pageToken', options.pageToken);
    }

    const searchRaw = (await this.fetchJson(
      `${YOUTUBE_API_BASE}/search?${params.toString()}`
    )) as {
      items?: unknown;
      nextPageToken?: unknown;
      prevPageToken?: unknown;
      pageInfo?: { totalResults?: unknown };
    };

    const rawSearchItems = Array.isArray(searchRaw.items)
      ? (searchRaw.items as RawYouTubeSearchItem[])
      : [];

    const videoIds = rawSearchItems
      .map((item) => (typeof item.id?.videoId === 'string' ? item.id.videoId.trim() : ''))
      .filter((id) => /^[a-zA-Z0-9_-]{11}$/.test(id));

    let items: EducationalVideo[] = [];

    if (videoIds.length > 0) {
      try {
        const detailMap = await this.fetchVideoDetailsBatch(videoIds);
        for (let i = 0; i < rawSearchItems.length; i++) {
          const searchItem = rawSearchItems[i];
          const vid =
            typeof searchItem.id?.videoId === 'string' ? searchItem.id.videoId.trim() : '';
          const detailed = detailMap.get(vid);
          const relevance = `Relevant educational result #${i + 1} for "${query}"`;
          if (detailed) {
            items.push({
              ...detailed,
              topic: query,
              relevance,
            });
          } else {
            const fallbackNormalized = normalizeYouTubeSearchOnlyItem(searchItem, {
              topic: query,
              relevance,
            });
            if (fallbackNormalized) items.push(fallbackNormalized);
          }
        }
      } catch {
        // If videos.list enrichment fails transiently, still normalize verified search snippets
        items = rawSearchItems
          .map((item, idx) =>
            normalizeYouTubeSearchOnlyItem(item, {
              topic: query,
              relevance: `Relevant educational result #${idx + 1} for "${query}"`,
            })
          )
          .filter((entry): entry is EducationalVideo => entry !== null);
      }
    }

    const nextPageToken =
      typeof searchRaw.nextPageToken === 'string' && searchRaw.nextPageToken.trim()
        ? searchRaw.nextPageToken.trim()
        : undefined;
    const prevPageToken =
      typeof searchRaw.prevPageToken === 'string' && searchRaw.prevPageToken.trim()
        ? searchRaw.prevPageToken.trim()
        : undefined;
    const totalResults =
      typeof searchRaw.pageInfo?.totalResults === 'number' &&
      Number.isFinite(searchRaw.pageInfo.totalResults)
        ? searchRaw.pageInfo.totalResults
        : undefined;

    return {
      items: deduplicateVideos(items),
      ...(nextPageToken ? { nextPageToken } : {}),
      ...(prevPageToken ? { prevPageToken } : {}),
      ...(typeof totalResults === 'number' ? { totalResults } : {}),
    };
  }

  private async fetchVideoDetailsBatch(
    videoIds: string[]
  ): Promise<Map<string, EducationalVideo>> {
    const map = new Map<string, EducationalVideo>();
    if (!this.apiKey || videoIds.length === 0) return map;

    const params = new URLSearchParams({
      key: this.apiKey,
      part: 'snippet,contentDetails,status',
      id: videoIds.slice(0, 25).join(','),
    });

    const raw = (await this.fetchJson(
      `${YOUTUBE_API_BASE}/videos?${params.toString()}`
    )) as { items?: unknown };

    const list = Array.isArray(raw.items) ? (raw.items as RawYouTubeVideoItem[]) : [];
    for (const entry of list) {
      const normalized = normalizeYouTubeItem(entry);
      if (normalized) {
        map.set(normalized.videoId, normalized);
      }
    }
    return map;
  }

  async getVideoById(videoId: string): Promise<EducationalVideo | null> {
    if (!this.apiKey) {
      throw new YouTubeProviderError(
        'missing_api_key',
        'Live video details require YOUTUBE_API_KEY.',
        503
      );
    }

    const map = await this.fetchVideoDetailsBatch([videoId]);
    return map.get(videoId) ?? null;
  }
}
