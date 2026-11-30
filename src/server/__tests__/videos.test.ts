import { describe, expect, it } from 'vitest';
import { extractVoiceSearchTopic } from '../../utils/voiceQuery.ts';
import {
  buildYouTubeSearchUrl,
  classifyVideoResourceType,
  deduplicateVideos,
  normalizeYouTubeItem,
  parseIsoDuration,
  sanitizeVideoUrl,
  validatePageToken,
  validateVideoId,
} from '../videos/normalizer.ts';
import { VideoService } from '../videos/videoService.ts';
import type { VideoFetchLike } from '../videos/types.ts';

describe('Video Discovery — Normalization, URL Safety, Caching, Errors & Voice', () => {
  it('parses ISO-8601 YouTube durations accurately without fabricating missing durations', () => {
    expect(parseIsoDuration('PT18M42S')).toEqual({
      duration: '18:42',
      durationSeconds: 1122,
    });
    expect(parseIsoDuration('PT1H04M05S')).toEqual({
      duration: '1:04:05',
      durationSeconds: 3845,
    });
    expect(parseIsoDuration('PT45S')).toEqual({
      duration: '0:45',
      durationSeconds: 45,
    });
    expect(parseIsoDuration(undefined)).toEqual({});
    expect(parseIsoDuration('invalid')).toEqual({});
  });

  it('validates video IDs, pageTokens, and blocks unsafe or local URLs', () => {
    expect(validateVideoId('dQw4w9WgXcQ')).toEqual({
      kind: 'youtube',
      videoId: 'dQw4w9WgXcQ',
      id: 'yt-dQw4w9WgXcQ',
    });
    expect(validateVideoId('yt-abcDEF12345')).toEqual({
      kind: 'youtube',
      videoId: 'abcDEF12345',
      id: 'yt-abcDEF12345',
    });
    expect(validateVideoId('curated-vid-res-spaced-retrieval')?.kind).toBe('curated');
    expect(validateVideoId('../etc/passwd')).toBeNull();
    expect(validateVideoId('<script>')).toBeNull();

    expect(validatePageToken('CAoQAA')).toBe('CAoQAA');
    expect(validatePageToken('bad token!')).toBeNull();

    expect(sanitizeVideoUrl('https://www.youtube.com/watch?v=abc12345678')).toBe(
      'https://www.youtube.com/watch?v=abc12345678'
    );
    expect(sanitizeVideoUrl('javascript:alert(1)')).toBeUndefined();
    expect(sanitizeVideoUrl('data:text/html,<script>')).toBeUndefined();
    expect(sanitizeVideoUrl('http://localhost:3000/video')).toBeUndefined();
    expect(sanitizeVideoUrl('http://127.0.0.1/video')).toBeUndefined();
    expect(sanitizeVideoUrl('http://169.254.169.254/latest')).toBeUndefined();
  });

  it('normalizes YouTube video records, respects embed restrictions, skips private/deleted items, and deduplicates', () => {
    const embeddable = normalizeYouTubeItem({
      id: 'abc12345678',
      snippet: {
        title: 'MIT Lecture: Introduction to Machine Learning &amp; Neural Nets',
        description: 'Full university lecture covering gradient descent.',
        channelTitle: 'MIT OpenCourseWare',
        channelId: 'UC123',
        publishedAt: '2025-02-10T12:00:00Z',
        thumbnails: {
          high: { url: 'https://i.ytimg.com/vi/abc12345678/hqdefault.jpg' },
        },
      },
      contentDetails: { duration: 'PT48M10S' },
      status: { embeddable: true, privacyStatus: 'public' },
    });

    expect(embeddable).not.toBeNull();
    expect(embeddable?.title).toBe(
      'MIT Lecture: Introduction to Machine Learning & Neural Nets'
    );
    expect(embeddable?.resourceType).toBe('Lecture');
    expect(embeddable?.duration).toBe('48:10');
    expect(embeddable?.embeddable).toBe(true);
    expect(embeddable?.embedUrl).toBe('https://www.youtube-nocookie.com/embed/abc12345678');

    const restricted = normalizeYouTubeItem({
      id: 'xyz98765432',
      snippet: {
        title: 'Quantum Mechanics Documentary',
        description: 'External playback only.',
        channelTitle: 'Physics Archive',
      },
      status: { embeddable: false, privacyStatus: 'public' },
    });
    expect(restricted?.embeddable).toBe(false);
    expect(restricted?.embedUrl).toBeUndefined();
    expect(restricted?.thumbnail).toBeUndefined();
    expect(restricted?.resourceType).toBe('Documentary');

    const privateVideo = normalizeYouTubeItem({
      id: 'prv12345678',
      snippet: { title: 'Private video' },
      status: { privacyStatus: 'private' },
    });
    expect(privateVideo).toBeNull();

    const deduped = deduplicateVideos([embeddable!, embeddable!, restricted!]);
    expect(deduped).toHaveLength(2);
    expect(classifyVideoResourceType('Beginner Tutorial for React', '')).toBe('Tutorial');
    expect(buildYouTubeSearchUrl('machine learning')).toBe(
      'https://www.youtube.com/results?search_query=machine%20learning'
    );
  });

  it('returns clearly labelled curated fallback and YouTube search URL when YOUTUBE_API_KEY is absent', async () => {
    const service = new VideoService({ youtubeApiKey: undefined });
    const { statusCode, body } = await service.searchVideos('machine learning', { limit: 6 });

    expect(statusCode).toBe(200);
    expect(body.mode).toBe('curated_fallback');
    expect(body.apiKeyConfigured).toBe(false);
    expect(body.items.length).toBeGreaterThan(0);
    expect(body.items.every((item) => item.source === 'curated' && item.isLive === false)).toBe(
      true
    );
    expect(body.youtubeSearchUrl).toContain('youtube.com/results?search_query=machine%20learning');
    expect(body.message).toContain('YOUTUBE_API_KEY');
  });

  it('handles live search, pagination, caching, and never leaks YOUTUBE_API_KEY', async () => {
    let fetchCount = 0;
    const fetchMock: VideoFetchLike = async (url) => {
      fetchCount += 1;
      if (url.includes('/search?')) {
        const isPage2 = url.includes('pageToken=PAGE2TOKEN');
        return {
          ok: true,
          status: 200,
          json: async () => ({
            nextPageToken: isPage2 ? undefined : 'PAGE2TOKEN',
            prevPageToken: isPage2 ? 'PAGE1TOKEN' : undefined,
            pageInfo: { totalResults: 20 },
            items: [
              {
                id: { videoId: isPage2 ? 'vidpage2001' : 'vidpage1001' },
                snippet: {
                  title: isPage2 ? 'Deep Learning Part 2' : 'Machine Learning Crash Course',
                  description: 'Educational lecture series.',
                  channelTitle: 'OpenEdu',
                  publishedAt: '2025-05-01T00:00:00Z',
                },
              },
            ],
          }),
        };
      }
      return {
        ok: true,
        status: 200,
        json: async () => ({
          items: [
            {
              id: url.includes('vidpage2001') ? 'vidpage2001' : 'vidpage1001',
              snippet: {
                title: url.includes('vidpage2001')
                  ? 'Deep Learning Part 2'
                  : 'Machine Learning Crash Course',
                description: 'Educational lecture series.',
                channelTitle: 'OpenEdu',
                publishedAt: '2025-05-01T00:00:00Z',
                thumbnails: { medium: { url: 'https://i.ytimg.com/vi/vidpage1001/mqdefault.jpg' } },
              },
              contentDetails: { duration: 'PT15M30S' },
              status: { embeddable: true, privacyStatus: 'public' },
            },
          ],
        }),
      };
    };

    const secretKey = 'test-secret-yt-key-999';
    const service = new VideoService({
      youtubeApiKey: secretKey,
      fetchFn: fetchMock,
      nowFn: () => Date.parse('2026-11-29T00:00:00Z'),
    });

    const p1 = await service.searchVideos('Find videos about machine learning.', { limit: 5 });
    expect(p1.statusCode).toBe(200);
    expect(p1.body.mode).toBe('live');
    expect(p1.body.normalizedQuery).toBe('machine learning');
    expect(p1.body.nextPageToken).toBe('PAGE2TOKEN');
    expect(p1.body.cached).toBe(false);
    expect(p1.body.items[0].duration).toBe('15:30');
    expect(JSON.stringify(p1.body)).not.toContain(secretKey);

    // Repeat request uses cache without calling fetch again
    const countAfterFirst = fetchCount;
    const p1Cached = await service.searchVideos('machine learning', { limit: 5 });
    expect(p1Cached.body.cached).toBe(true);
    expect(fetchCount).toBe(countAfterFirst);

    // Page 2 fetches new pageToken cleanly
    const p2 = await service.searchVideos('machine learning', {
      limit: 5,
      pageToken: 'PAGE2TOKEN',
    });
    expect(p2.body.items[0].videoId).toBe('vidpage2001');
    expect(p2.body.prevPageToken).toBe('PAGE1TOKEN');
  });

  it('handles quota exceeded (403/429), provider failure (503), and timeouts (504) gracefully', async () => {
    const quotaService = new VideoService({
      youtubeApiKey: 'key-1',
      fetchFn: async () => ({
        ok: false,
        status: 403,
        json: async () => ({
          error: { errors: [{ reason: 'quotaExceeded' }] },
        }),
      }),
    });
    const quotaRes = await quotaService.searchVideos('quantum computing');
    expect(quotaRes.statusCode).toBe(429);
    expect(quotaRes.body.mode).toBe('unavailable');
    expect(quotaRes.body.message?.toLowerCase()).toContain('quota');
    expect(quotaRes.body.curatedFallbackItems?.length).toBeGreaterThan(0);

    const outageService = new VideoService({
      youtubeApiKey: 'key-2',
      fetchFn: async () => {
        throw new Error('ECONNRESET');
      },
    });
    const outageRes = await outageService.searchVideos('physics');
    expect(outageRes.statusCode).toBe(503);
    expect(outageRes.body.mode).toBe('unavailable');

    const timeoutService = new VideoService({
      youtubeApiKey: 'key-3',
      fetchFn: async () => {
        const abortErr = new Error('The operation was aborted');
        abortErr.name = 'AbortError';
        throw abortErr;
      },
    });
    const timeoutRes = await timeoutService.searchVideos('space');
    expect(timeoutRes.statusCode).toBe(504);
    expect(timeoutRes.body.mode).toBe('unavailable');
    expect(timeoutRes.body.message?.toLowerCase()).toContain('timed out');
  });

  it('normalizes natural educational video and learning voice queries without breaking earlier phrases', () => {
    expect(extractVoiceSearchTopic('Find videos about machine learning.')).toBe(
      'machine learning'
    );
    expect(extractVoiceSearchTopic('Show me lectures on quantum physics.')).toBe(
      'quantum physics'
    );
    expect(extractVoiceSearchTopic('Find beginner tutorials for React.')).toBe('React');
    expect(extractVoiceSearchTopic('I want to learn Python.')).toBe('Python');
    expect(extractVoiceSearchTopic('Search educational videos about climate change.')).toBe(
      'climate change'
    );
    // Preserve earlier phases
    expect(extractVoiceSearchTopic('Find research papers about artificial intelligence.')).toBe(
      'artificial intelligence'
    );
    expect(extractVoiceSearchTopic('Explain quantum computing.')).toBe('quantum computing');
  });
});
