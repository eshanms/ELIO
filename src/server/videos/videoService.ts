import type {
  EducationalVideo,
  VideoDetailResponse,
  VideoFeaturedResponse,
  VideoSearchResponse,
} from '../../types/elio.ts';
import { extractVoiceSearchTopic } from '../../utils/voiceQuery.ts';
import {
  buildYouTubeSearchUrl,
  buildYouTubeWatchUrl,
  getCuratedLearningVideos,
  validateVideoId,
} from './normalizer.ts';
import type { VideoServiceConfig } from './types.ts';
import { YouTubeProviderError, YouTubeService } from './youtubeService.ts';

const DEFAULT_CACHE_TTL_MS = 5 * 60 * 1000;
const MAX_CACHE_ENTRIES = 80;

interface CacheEntry<T> {
  expiresAt: number;
  value: T;
}

export class VideoService {
  private readonly youtube: YouTubeService;
  private readonly cacheTtlMs: number;
  private readonly nowFn: () => number;

  private readonly searchCache = new Map<string, CacheEntry<VideoSearchResponse>>();
  private readonly featuredCache = new Map<string, CacheEntry<VideoFeaturedResponse>>();
  private readonly detailCache = new Map<string, CacheEntry<VideoDetailResponse>>();

  constructor(config: VideoServiceConfig = {}, youtubeService?: YouTubeService) {
    this.youtube =
      youtubeService ??
      new YouTubeService({
        apiKey: config.youtubeApiKey,
        fetchFn: config.fetchFn,
        timeoutMs: config.timeoutMs,
      });
    this.cacheTtlMs = config.cacheTtlMs ?? DEFAULT_CACHE_TTL_MS;
    this.nowFn = config.nowFn ?? (() => Date.now());
  }

  private getCached<T>(cache: Map<string, CacheEntry<T>>, key: string): T | null {
    const entry = cache.get(key);
    if (!entry) return null;
    if (this.nowFn() > entry.expiresAt) {
      cache.delete(key);
      return null;
    }
    return entry.value;
  }

  private setCached<T>(cache: Map<string, CacheEntry<T>>, key: string, value: T): void {
    if (cache.size >= MAX_CACHE_ENTRIES) {
      const oldestKey = cache.keys().next().value;
      if (oldestKey) cache.delete(oldestKey);
    }
    cache.set(key, {
      expiresAt: this.nowFn() + this.cacheTtlMs,
      value,
    });
  }

  async searchVideos(
    rawQuery: string,
    options: { limit?: number; pageToken?: string } = {}
  ): Promise<{ statusCode: number; body: VideoSearchResponse }> {
    const trimmedQuery = rawQuery.trim().slice(0, 160);
    const normalizedQuery = extractVoiceSearchTopic(trimmedQuery) || trimmedQuery;
    const limit = Math.min(Math.max(1, options.limit ?? 12), 20);
    const pageToken = options.pageToken?.trim() || undefined;
    const youtubeSearchUrl = buildYouTubeSearchUrl(normalizedQuery);
    const apiKeyConfigured = this.youtube.isConfigured();
    const fetchedAt = new Date(this.nowFn()).toISOString();

    if (!apiKeyConfigured) {
      const curated = getCuratedLearningVideos(normalizedQuery).slice(0, limit);
      return {
        statusCode: 200,
        body: {
          mode: 'curated_fallback',
          apiKeyConfigured: false,
          query: trimmedQuery,
          normalizedQuery,
          limit,
          count: curated.length,
          items: curated,
          youtubeSearchUrl,
          cached: false,
          fetchedAt,
          message:
            'Live YouTube video search is unavailable because YOUTUBE_API_KEY is not configured on the server. Showing curated ELIO learning resources instead.',
        },
      };
    }

    const cacheKey = `${normalizedQuery.toLowerCase()}::${limit}::${pageToken ?? 'p1'}`;
    const cached = this.getCached(this.searchCache, cacheKey);
    if (cached) {
      return {
        statusCode: 200,
        body: {
          ...cached,
          query: trimmedQuery,
          cached: true,
        },
      };
    }

    try {
      const result = await this.youtube.searchEducationalVideos(normalizedQuery, {
        limit,
        pageToken,
      });

      const response: VideoSearchResponse = {
        mode: 'live',
        apiKeyConfigured: true,
        query: trimmedQuery,
        normalizedQuery,
        limit,
        count: result.items.length,
        ...(result.nextPageToken ? { nextPageToken: result.nextPageToken } : {}),
        ...(result.prevPageToken ? { prevPageToken: result.prevPageToken } : {}),
        ...(typeof result.totalResults === 'number'
          ? { totalResults: result.totalResults }
          : {}),
        items: result.items,
        youtubeSearchUrl,
        cached: false,
        fetchedAt,
      };

      this.setCached(this.searchCache, cacheKey, response);
      return { statusCode: 200, body: response };
    } catch (err) {
      const providerErr =
        err instanceof YouTubeProviderError
          ? err
          : new YouTubeProviderError(
              'unavailable',
              'Unable to search educational videos right now.',
              503
            );

      const curatedFallbackItems = getCuratedLearningVideos(normalizedQuery).slice(0, 4);
      return {
        statusCode: providerErr.statusCode,
        body: {
          mode: 'unavailable',
          apiKeyConfigured: true,
          query: trimmedQuery,
          normalizedQuery,
          limit,
          count: 0,
          items: [],
          curatedFallbackItems,
          youtubeSearchUrl,
          cached: false,
          fetchedAt,
          message: providerErr.message,
        },
      };
    }
  }

  async getFeaturedVideos(limit = 6): Promise<VideoFeaturedResponse> {
    const safeLimit = Math.min(Math.max(1, limit), 12);
    const apiKeyConfigured = this.youtube.isConfigured();
    const fetchedAt = new Date(this.nowFn()).toISOString();

    if (!apiKeyConfigured) {
      const curated = getCuratedLearningVideos('').slice(0, safeLimit);
      return {
        mode: 'curated',
        apiKeyConfigured: false,
        count: curated.length,
        items: curated,
        cached: false,
        fetchedAt,
        message:
          'Showing ELIO curated learning resources. Add a server-side YOUTUBE_API_KEY to enable live YouTube search.',
      };
    }

    const cacheKey = `featured::${safeLimit}`;
    const cached = this.getCached(this.featuredCache, cacheKey);
    if (cached) {
      return { ...cached, cached: true };
    }

    try {
      const result = await this.youtube.searchEducationalVideos(
        'university lectures science artificial intelligence explainers',
        { limit: safeLimit }
      );
      const response: VideoFeaturedResponse = {
        mode: 'live',
        apiKeyConfigured: true,
        count: result.items.length,
        items: result.items,
        cached: false,
        fetchedAt,
      };
      this.setCached(this.featuredCache, cacheKey, response);
      return response;
    } catch {
      const curated = getCuratedLearningVideos('').slice(0, safeLimit);
      return {
        mode: 'curated',
        apiKeyConfigured: true,
        count: curated.length,
        items: curated,
        cached: false,
        fetchedAt,
        message:
          'Live featured videos could not be loaded from YouTube right now. Showing ELIO curated learning resources instead.',
      };
    }
  }

  async getVideoDetails(
    rawId: string
  ): Promise<{ statusCode: number; body: VideoDetailResponse }> {
    const parsed = validateVideoId(rawId);
    const fetchedAt = new Date(this.nowFn()).toISOString();
    const apiKeyConfigured = this.youtube.isConfigured();
    const transcriptNotice =
      'No transcript is available from the video metadata provider. ELIO can read the video title and description aloud.';

    if (!parsed) {
      return {
        statusCode: 400,
        body: {
          mode: 'not_found',
          apiKeyConfigured,
          video: null,
          related: [],
          transcriptAvailable: false,
          transcriptNotice,
          cached: false,
          fetchedAt,
          message: 'Invalid video identifier.',
        },
      };
    }

    if (parsed.kind === 'curated') {
      const allCurated = getCuratedLearningVideos('');
      const found =
        allCurated.find((item) => item.id === parsed.id || item.id === `curated-vid-${parsed.id}`) ??
        null;
      if (!found) {
        return {
          statusCode: 404,
          body: {
            mode: 'not_found',
            apiKeyConfigured,
            video: null,
            related: [],
            transcriptAvailable: false,
            transcriptNotice,
            cached: false,
            fetchedAt,
            message: 'Curated learning resource was not found.',
          },
        };
      }

      const related = allCurated.filter((item) => item.id !== found.id).slice(0, 3);
      return {
        statusCode: 200,
        body: {
          mode: 'curated',
          apiKeyConfigured,
          video: found,
          related,
          transcriptAvailable: false,
          transcriptNotice,
          cached: false,
          fetchedAt,
        },
      };
    }

    const cacheKey = parsed.id;
    const cached = this.getCached(this.detailCache, cacheKey);
    if (cached) {
      return {
        statusCode: 200,
        body: { ...cached, cached: true },
      };
    }

    if (!apiKeyConfigured) {
      return {
        statusCode: 503,
        body: {
          mode: 'unavailable',
          apiKeyConfigured: false,
          video: null,
          related: [],
          transcriptAvailable: false,
          transcriptNotice,
          cached: false,
          fetchedAt,
          message: `Live video metadata is unavailable without YOUTUBE_API_KEY. Watch directly on YouTube at ${buildYouTubeWatchUrl(parsed.videoId)}.`,
        },
      };
    }

    try {
      const video = await this.youtube.getVideoById(parsed.videoId);
      if (!video) {
        return {
          statusCode: 404,
          body: {
            mode: 'not_found',
            apiKeyConfigured: true,
            video: null,
            related: [],
            transcriptAvailable: false,
            transcriptNotice,
            cached: false,
            fetchedAt,
            message: 'Video was not found or is private/unavailable on YouTube.',
          },
        };
      }

      let related: EducationalVideo[] = [];
      try {
        const searchTopic = video.title.split(/\s+/).slice(0, 6).join(' ');
        const relRes = await this.youtube.searchEducationalVideos(searchTopic, { limit: 4 });
        related = relRes.items.filter((item) => item.videoId !== video.videoId).slice(0, 3);
      } catch {
        related = [];
      }

      const response: VideoDetailResponse = {
        mode: 'live',
        apiKeyConfigured: true,
        video,
        related,
        transcriptAvailable: false,
        transcriptNotice,
        cached: false,
        fetchedAt,
      };
      this.setCached(this.detailCache, cacheKey, response);
      return { statusCode: 200, body: response };
    } catch (err) {
      const providerErr =
        err instanceof YouTubeProviderError
          ? err
          : new YouTubeProviderError(
              'unavailable',
              'Unable to load YouTube video details right now.',
              503
            );

      return {
        statusCode: providerErr.statusCode,
        body: {
          mode: 'unavailable',
          apiKeyConfigured: true,
          video: null,
          related: [],
          transcriptAvailable: false,
          transcriptNotice,
          cached: false,
          fetchedAt,
          message: providerErr.message,
        },
      };
    }
  }
}
