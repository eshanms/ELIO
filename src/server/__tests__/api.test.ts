import fs from 'fs';
import path from 'path';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AIProviderError, createAIProvider, type AIProvider } from '../ai/provider.ts';
import { createApp } from '../app.ts';
import type { AppConfig } from '../config.ts';
import { initializeDatabase, type ElioDatabase } from '../db.ts';
import type { KnowledgeFetchLike } from '../knowledge/types.ts';
import { WikipediaService } from '../knowledge/wikipediaService.ts';
import { ResearchService } from '../research/researchService.ts';
import type { ResearchFetchLike } from '../research/types.ts';
import { RssDiscoveryService, type FetchLike } from '../rss/service.ts';
import type { CuratedRssSource } from '../rss/sources.ts';
import { VideoService } from '../videos/videoService.ts';
import type { VideoFetchLike } from '../videos/types.ts';

const MOCK_FEED_XML = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:media="http://search.yahoo.com/mrss/">
  <channel>
    <title>Science Daily Test</title>
    <item>
      <title>Perovskite Tandems Pass 2,000-Hour Stability Benchmark</title>
      <link>https://science.example.org/perovskite-2000h?utm_source=test</link>
      <description>Researchers encapsulated tandem solar cells to prevent moisture ingress.</description>
      <pubDate>Sat, 28 Nov 2026 09:00:00 GMT</pubDate>
      <media:thumbnail url="https://science.example.org/thumb.jpg" />
    </item>
  </channel>
</rss>`;

const MOCK_GOOGLE_XML = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>Google News</title>
    <item>
      <title>India Expands Rural Fiber Learning Hubs - The Hindu</title>
      <link>https://news.google.com/rss/articles/hub1</link>
      <pubDate>Sat, 28 Nov 2026 11:00:00 GMT</pubDate>
      <source url="https://www.thehindu.com">The Hindu</source>
    </item>
  </channel>
</rss>`;

const TEST_SOURCES: CuratedRssSource[] = [
  {
    id: 'mit-news',
    name: 'MIT News',
    url: 'https://feeds.example.test/mit.rss',
    domain: 'news.mit.edu',
    defaultCategory: 'Science',
    defaultType: 'Research',
    kind: 'curated-rss',
    enabled: true,
  },
  {
    id: 'bbc-world',
    name: 'BBC World News',
    url: 'https://feeds.example.test/bbc-down.rss',
    domain: 'bbc.co.uk',
    defaultCategory: 'World',
    defaultType: 'News',
    kind: 'curated-rss',
    enabled: true,
  },
];

function createMockRssService(): RssDiscoveryService {
  const fetchMock: FetchLike = async (url) => {
    if (url.includes('bbc-down.rss')) {
      return { ok: false, status: 502, text: async () => 'Upstream Error Stack' };
    }
    if (url.includes('news.google.com')) {
      return { ok: true, status: 200, text: async () => MOCK_GOOGLE_XML };
    }
    return { ok: true, status: 200, text: async () => MOCK_FEED_XML };
  };

  return new RssDiscoveryService({
    fetchFn: fetchMock,
    sources: TEST_SOURCES,
    nowFn: () => Date.parse('2026-11-29T00:00:00Z'),
  });
}

function createMockWikipediaService(): WikipediaService {
  const fetchMock: KnowledgeFetchLike = async (url) => {
    if (url.includes('UnavailableTopic')) {
      return { ok: false, status: 503, json: async () => ({ error: 'down' }) };
    }
    if (url.includes('/page/summary/UnknownTopicXYZ') || url.includes('/page/related/UnknownTopicXYZ')) {
      return { ok: false, status: 404, json: async () => ({ title: 'Not found' }) };
    }
    if (url.includes('/page/summary/')) {
      return {
        ok: true,
        status: 200,
        json: async () => ({
          pageid: 501,
          title: 'Kerala',
          description: 'State in southwestern India',
          extract: 'Kerala is a state on the Malabar Coast of India.',
          content_urls: { desktop: { page: 'https://en.wikipedia.org/wiki/Kerala' } },
        }),
      };
    }
    if (url.includes('/page/related/')) {
      return {
        ok: true,
        status: 200,
        json: async () => ({
          pages: [
            {
              title: 'Malabar_Coast',
              normalizedtitle: 'Malabar Coast',
              description: 'Coastline of southwestern India',
            },
          ],
        }),
      };
    }
    return {
      ok: true,
      status: 200,
      json: async () => ({
        query: {
          pages: [
            {
              index: 1,
              pageid: 501,
              title: 'Kerala',
              description: 'State in southwestern India',
              extract: 'Kerala is a state on the Malabar Coast of India.',
              fullurl: 'https://en.wikipedia.org/wiki/Kerala',
            },
          ],
        },
      }),
    };
  };

  return new WikipediaService({
    fetchFn: fetchMock,
    nowFn: () => Date.parse('2026-11-29T00:00:00Z'),
  });
}

function createMockResearchService(mode: 'live' | 'partial' | 'unavailable' = 'live'): ResearchService {
  const fetchMock: ResearchFetchLike = async (url) => {
    if (mode === 'unavailable') {
      return { ok: false, status: 503, json: async () => ({ error: 'outage' }) };
    }
    if (url.includes('api.semanticscholar.org')) {
      if (mode === 'partial') {
        return { ok: false, status: 429, json: async () => ({ error: 'rate limit' }) };
      }
      if (url.includes('10.9999')) {
        return { ok: false, status: 404, json: async () => ({}) };
      }
      const s2Work = {
        paperId: '6453f6adaf0b8d5b8535a28c3cc95fa815616b77',
        title: 'Voice Interfaces for Scientific Discovery',
        abstract: 'Speech interfaces accelerate scientific literature reading.',
        year: 2024,
        venue: 'Nature Machine Intelligence',
        citationCount: 50,
        isOpenAccess: true,
        openAccessPdf: { url: 'https://arxiv.org/pdf/2409.00001' },
        externalIds: { DOI: '10.1038/s41586-024-00001-x' },
        authors: [{ name: 'Priya Nair' }],
        fieldsOfStudy: ['Computer Science'],
      };
      return {
        ok: true,
        status: 200,
        json: async () => (url.includes('/search?') ? { total: 1, data: [s2Work] } : s2Work),
      };
    }
    if (url.includes('api.openalex.org')) {
      if (mode === 'partial') {
        return { ok: false, status: 429, json: async () => ({ error: 'rate limit' }) };
      }
      if (url.includes('/works/10.9999%2Fmissing') || url.includes('/works/https%3A%2F%2Fdoi.org%2F10.9999%2Fmissing')) {
        return { ok: false, status: 404, json: async () => ({}) };
      }
      const oaWork = {
        id: 'https://openalex.org/W1001',
        doi: 'https://doi.org/10.1038/s41586-024-00001-x',
        title: 'Voice Interfaces for Scientific Discovery',
        publication_year: 2024,
        publication_date: '2024-09-01',
        type: 'article',
        cited_by_count: 44,
        open_access: { is_oa: true, oa_url: 'https://arxiv.org/pdf/2409.00001' },
        best_oa_location: { pdf_url: 'https://arxiv.org/pdf/2409.00001' },
        primary_location: {
          landing_page_url: 'https://www.nature.com/articles/s41586-024-00001-x',
          source: { display_name: 'Nature Machine Intelligence', host_organization_name: 'Springer Nature' },
        },
        authorships: [{ author: { display_name: 'Priya Nair' } }],
        abstract_inverted_index: { Speech: [0], 'interfaces': [1], accelerate: [2], 'reading.': [3] },
        topics: [{ display_name: 'Human-computer interaction' }],
      };
      return {
        ok: true,
        status: 200,
        json: async () => (url.includes('/works?') ? { meta: { count: 1 }, results: [oaWork] } : oaWork),
      };
    }

    if (url.includes('api.crossref.org/works/10.9999%2Fmissing')) {
      return { ok: false, status: 404, json: async () => ({}) };
    }
    const crWork = {
      DOI: '10.1038/s41586-024-00001-x',
      title: ['Voice Interfaces for Scientific Discovery'],
      author: [{ given: 'Priya', family: 'Nair' }],
      'published-print': { 'date-parts': [[2024, 9, 1]] },
      'container-title': ['Nature Machine Intelligence'],
      publisher: 'Springer Nature',
      abstract: '<jats:p>Speech interfaces accelerate scientific literature reading.</jats:p>',
      URL: 'https://doi.org/10.1038/s41586-024-00001-x',
      type: 'journal-article',
      'is-referenced-by-count': 48,
    };
    return {
      ok: true,
      status: 200,
      json: async () =>
        url.includes('/works?')
          ? { message: { 'total-results': 1, items: [crWork] } }
          : { message: crWork },
    };
  };

  return new ResearchService({
    fetchFn: fetchMock,
    nowFn: () => Date.parse('2026-11-29T00:00:00Z'),
  });
}

function createMockVideoService(apiKey?: string, failQuota = false): VideoService {
  const fetchMock: VideoFetchLike = async (url) => {
    if (failQuota) {
      return {
        ok: false,
        status: 403,
        json: async () => ({ error: { errors: [{ reason: 'quotaExceeded' }] } }),
      };
    }
    if (url.includes('/search?')) {
      return {
        ok: true,
        status: 200,
        json: async () => ({
          nextPageToken: 'NEXT_VIDEO_PAGE',
          pageInfo: { totalResults: 12 },
          items: [
            {
              id: { videoId: 'mlVideo1234' },
              snippet: {
                title: 'Stanford Lecture: Foundations of Machine Learning',
                description: 'Comprehensive lecture introducing supervised and unsupervised learning.',
                channelTitle: 'Stanford Online',
                channelId: 'UCStanford',
                publishedAt: '2025-04-02T10:00:00Z',
              },
            },
          ],
        }),
      };
    }
    if (url.includes('id=missingVid1')) {
      return { ok: true, status: 200, json: async () => ({ items: [] }) };
    }
    return {
      ok: true,
      status: 200,
      json: async () => ({
        items: [
          {
            id: 'mlVideo1234',
            snippet: {
              title: 'Stanford Lecture: Foundations of Machine Learning',
              description: 'Comprehensive lecture introducing supervised and unsupervised learning.',
              channelTitle: 'Stanford Online',
              channelId: 'UCStanford',
              publishedAt: '2025-04-02T10:00:00Z',
              thumbnails: {
                high: { url: 'https://i.ytimg.com/vi/mlVideo1234/hqdefault.jpg' },
              },
            },
            contentDetails: { duration: 'PT52M14S' },
            status: { embeddable: true, privacyStatus: 'public' },
          },
        ],
      }),
    };
  };

  return new VideoService({
    youtubeApiKey: apiKey,
    fetchFn: fetchMock,
    nowFn: () => Date.parse('2026-11-29T00:00:00Z'),
  });
}

describe('ELIO Backend API (sql.js + RSS + Wikipedia + Research + Videos)', () => {
  let elioDb: ElioDatabase;
  let app: ReturnType<typeof createApp>;

  const testConfig: AppConfig = {
    port: 3000,
    nodeEnv: 'test',
    dbPath: ':memory:',
    aiProvider: 'demo',
    hasGeminiKey: false,
    corsOrigins: ['http://localhost:3000'],
  };

  beforeAll(async () => {
    elioDb = await initializeDatabase(':memory:');
    const aiProvider = createAIProvider(testConfig.aiProvider, testConfig.hasGeminiKey);
    app = createApp(
      testConfig,
      elioDb,
      aiProvider,
      createMockRssService(),
      createMockWikipediaService(),
      createMockResearchService('live'),
      createMockVideoService('mock-yt-key')
    );
  });

  afterAll(() => {
    elioDb.close();
  });

  it('returns healthy status with database, AI, and demo mode metadata without secrets', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.database).toEqual({
      status: 'connected',
      driver: 'sqlite',
    });
    expect(res.body.ai).toMatchObject({
      provider: 'demo',
      configured: true,
      mode: 'demo',
    });
    expect(res.body.demoMode).toBe(true);
    expect(JSON.stringify(res.body)).not.toContain('GEMINI_API_KEY');
  });

  it('filters demo learning resources by type, difficulty, and query', async () => {
    const res = await request(app).get('/api/resources?type=Research&q=iron');
    expect(res.status).toBe(200);
    expect(res.body.demoMode).toBe(true);
    expect(res.body.items.length).toBe(1);
    expect(res.body.items[0].id).toBe('res-iron-air-storage');
  });

  it('returns clearly labelled sample news stories filtered by category', async () => {
    const res = await request(app).get('/api/news?category=India');
    expect(res.status).toBe(200);
    expect(res.body.items.length).toBeGreaterThanOrEqual(1);
    expect(res.body.items[0].isSample).toBe(true);
    expect(res.body.items[0].headline).toContain('Sample story:');
  });

  it('lists configured RSS and Google News sources via GET /api/sources', async () => {
    const res = await request(app).get('/api/sources');
    expect(res.status).toBe(200);
    expect(res.body.count).toBeGreaterThanOrEqual(2);
    expect(res.body.items.some((s: { id: string }) => s.id === 'google-news-rss')).toBe(true);
  });

  it('discovers live RSS resources via GET /api/discover with partial feed isolation', async () => {
    const res = await request(app).get('/api/discover?q=perovskite');
    expect(res.status).toBe(200);
    expect(res.body.mode).toBe('partial');
    expect(res.body.items).toHaveLength(1);
    expect(res.body.items[0].title).toContain('Perovskite Tandems');
    expect(res.body.items[0].isLive).toBe(true);
    expect(res.body.items[0].isDemo).toBe(false);
    expect(res.body.failedSources).toHaveLength(1);
    expect(JSON.stringify(res.body)).not.toContain('Upstream Error Stack');
  });

  it('fetches live news via GET /api/news/live with publisher attribution', async () => {
    const res = await request(app).get('/api/news/live?q=rural');
    expect(res.status).toBe(200);
    expect(res.body.items).toHaveLength(1);
    expect(res.body.items[0].headline).toBe('India Expands Rural Fiber Learning Hubs');
    expect(res.body.items[0].source).toBe('The Hindu');
    expect(res.body.items[0].isSample).toBe(false);
    expect(res.body.items[0].isLive).toBe(true);
  });

  it('serves normalized Wikipedia knowledge search, topic overview, related, and explore endpoints', async () => {
    const badSearch = await request(app).get('/api/knowledge/search?q=');
    expect(badSearch.status).toBe(400);

    const searchRes = await request(app).get('/api/knowledge/search?q=Explore+Kerala');
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.mode).toBe('live');
    expect(searchRes.body.normalizedQuery).toBe('Kerala');
    expect(searchRes.body.items[0].title).toBe('Kerala');

    const topicRes = await request(app).get('/api/knowledge/topic/Kerala');
    expect(topicRes.status).toBe(200);
    expect(topicRes.body.topic.summary).toContain('Malabar Coast');

    const relatedRes = await request(app).get('/api/knowledge/related/Kerala');
    expect(relatedRes.status).toBe(200);
    expect(relatedRes.body.items[0].title).toBe('Malabar Coast');

    const exploreRes = await request(app).get('/api/knowledge/explore/Kerala');
    expect(exploreRes.status).toBe(200);
    expect(exploreRes.body.topic.title).toBe('Kerala');
    expect(exploreRes.body.related).toHaveLength(1);

    const missingRes = await request(app).get('/api/knowledge/topic/UnknownTopicXYZ');
    expect(missingRes.status).toBe(404);
    expect(missingRes.body.mode).toBe('not_found');

    const unavailableRes = await request(app).get('/api/knowledge/topic/UnavailableTopic');
    expect(unavailableRes.status).toBe(503);
    expect(unavailableRes.body.mode).toBe('unavailable');
  });

  it('serves validated /api/research/search and /api/research/paper endpoints with partial and outage handling', async () => {
    const emptyQuery = await request(app).get('/api/research/search?q=');
    expect(emptyQuery.status).toBe(400);

    const invalidLimit = await request(app).get('/api/research/search?q=ai&limit=999');
    expect(invalidLimit.status).toBe(400);

    const invalidPage = await request(app).get('/api/research/search?q=ai&page=0');
    expect(invalidPage.status).toBe(400);

    const searchRes = await request(app).get(
      '/api/research/search?q=Find%20research%20papers%20about%20voice%20interfaces&limit=5&page=1'
    );
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.mode).toBe('live');
    expect(searchRes.body.normalizedQuery).toBe('voice interfaces');
    expect(searchRes.body.items).toHaveLength(1);
    expect(searchRes.body.items[0].doi).toBe('10.1038/s41586-024-00001-x');
    expect(searchRes.body.items[0].openAccess).toBe(true);

    const paperRes = await request(app).get(
      '/api/research/paper/10.1038/s41586-024-00001-x'
    );
    expect(paperRes.status).toBe(200);
    expect(paperRes.body.paper.title).toBe('Voice Interfaces for Scientific Discovery');

    const missingPaperRes = await request(app).get('/api/research/paper/10.9999/missing');
    expect(missingPaperRes.status).toBe(404);

    const partialApp = createApp(
      testConfig,
      elioDb,
      createAIProvider('demo', false),
      createMockRssService(),
      createMockWikipediaService(),
      createMockResearchService('partial')
    );
    const partialRes = await request(partialApp).get('/api/research/search?q=voice');
    expect(partialRes.status).toBe(200);
    expect(partialRes.body.mode).toBe('partial');
    expect(partialRes.body.providersUsed).toEqual(['crossref']);

    const unavailableApp = createApp(
      testConfig,
      elioDb,
      createAIProvider('demo', false),
      createMockRssService(),
      createMockWikipediaService(),
      createMockResearchService('unavailable')
    );
    const unavailableRes = await request(unavailableApp).get('/api/research/search?q=voice');
    expect(unavailableRes.status).toBe(503);
    expect(unavailableRes.body.mode).toBe('unavailable');
  });

  it('saves and persists academic research papers in SQLite Library without duplicates or unsafe URLs', async () => {
    const searchRes = await request(app).get('/api/research/search?q=voice&limit=5');
    const paper = searchRes.body.items[0];
    expect(paper).toBeDefined();

    const snapshotItem = {
      id: paper.id,
      title: paper.title,
      description: paper.abstract,
      summary: paper.abstract,
      keyTakeaways: [],
      source: paper.journal,
      author: paper.authors.join(', '),
      type: 'Research',
      topic: paper.topics[0] ?? 'Academic Research',
      publishedLabel: '2024-09-01',
      url: paper.openAccessUrl,
      isDemo: false,
      isLive: true,
      visualMotif: 'prism',
      researchMeta: {
        ...paper,
        url: 'javascript:alert(1)',
      },
    };

    const save1 = await request(app)
      .post('/api/library/save')
      .send({
        resourceId: paper.id,
        action: 'save',
        itemSnapshot: { kind: 'resource', item: snapshotItem },
      });
    expect(save1.status).toBe(200);
    expect(save1.body.saved).toBe(true);

    // Repeat save must not create duplicate entries
    const save2 = await request(app)
      .post('/api/library/save')
      .send({
        resourceId: paper.id,
        action: 'save',
        itemSnapshot: { kind: 'resource', item: snapshotItem },
      });
    expect(save2.status).toBe(200);
    expect(save2.body.savedIds.filter((id: string) => id === paper.id)).toHaveLength(1);

    const libRes = await request(app).get('/api/library');
    const savedMeta = libRes.body.savedItemsMeta[paper.id];
    expect(savedMeta.item.type).toBe('Research');
    expect(savedMeta.item.researchMeta.doi).toBe('10.1038/s41586-024-00001-x');
    expect(savedMeta.item.researchMeta.url).toBeUndefined();
  });

  it('serves validated /api/videos/search, /api/videos/featured, and /api/videos/:id with curated fallback and quota handling', async () => {
    const emptySearch = await request(app).get('/api/videos/search?q=');
    expect(emptySearch.status).toBe(400);

    const invalidLimit = await request(app).get('/api/videos/search?q=ai&limit=50');
    expect(invalidLimit.status).toBe(400);

    const invalidToken = await request(app).get('/api/videos/search?q=ai&pageToken=bad!token');
    expect(invalidToken.status).toBe(400);

    const invalidId = await request(app).get('/api/videos/not-a-valid-id!');
    expect(invalidId.status).toBe(400);

    const liveSearch = await request(app).get(
      '/api/videos/search?q=Find%20videos%20about%20machine%20learning&limit=6'
    );
    expect(liveSearch.status).toBe(200);
    expect(liveSearch.body.mode).toBe('live');
    expect(liveSearch.body.normalizedQuery).toBe('machine learning');
    expect(liveSearch.body.nextPageToken).toBe('NEXT_VIDEO_PAGE');
    expect(liveSearch.body.items[0].id).toBe('yt-mlVideo1234');
    expect(liveSearch.body.items[0].duration).toBe('52:14');
    expect(JSON.stringify(liveSearch.body)).not.toContain('mock-yt-key');

    const featured = await request(app).get('/api/videos/featured?limit=4');
    expect(featured.status).toBe(200);
    expect(featured.body.mode).toBe('live');

    const details = await request(app).get('/api/videos/yt-mlVideo1234');
    expect(details.status).toBe(200);
    expect(details.body.video.channelTitle).toBe('Stanford Online');
    expect(details.body.transcriptAvailable).toBe(false);

    const notFound = await request(app).get('/api/videos/missingVid1');
    expect(notFound.status).toBe(404);

    // Missing YOUTUBE_API_KEY falls back to clearly labelled curated resources
    const noKeyApp = createApp(
      testConfig,
      elioDb,
      createAIProvider('demo', false),
      createMockRssService(),
      createMockWikipediaService(),
      createMockResearchService('live'),
      createMockVideoService(undefined)
    );
    const noKeySearch = await request(noKeyApp).get('/api/videos/search?q=memory');
    expect(noKeySearch.status).toBe(200);
    expect(noKeySearch.body.mode).toBe('curated_fallback');
    expect(noKeySearch.body.apiKeyConfigured).toBe(false);
    expect(noKeySearch.body.youtubeSearchUrl).toContain('youtube.com/results');

    // Quota error surfaces 429 cleanly
    const quotaApp = createApp(
      testConfig,
      elioDb,
      createAIProvider('demo', false),
      createMockRssService(),
      createMockWikipediaService(),
      createMockResearchService('live'),
      createMockVideoService('key', true)
    );
    const quotaRes = await request(quotaApp).get('/api/videos/search?q=physics');
    expect(quotaRes.status).toBe(429);
    expect(quotaRes.body.mode).toBe('unavailable');
  });

  it('saves and persists educational videos in SQLite Library without duplicates or unsafe URLs', async () => {
    const videoRes = await request(app).get('/api/videos/yt-mlVideo1234');
    const video = videoRes.body.video;
    expect(video).toBeDefined();

    const snapshotItem = {
      id: video.id,
      title: video.title,
      description: video.description,
      summary: video.description,
      keyTakeaways: [],
      source: video.sourceLabel,
      author: video.channelTitle,
      type: 'Video',
      topic: 'Machine Learning',
      durationLabel: video.duration,
      publishedLabel: 'Apr 2, 2025',
      url: video.videoUrl,
      imageUrl: video.thumbnail,
      isDemo: false,
      isLive: true,
      visualMotif: 'orbit',
      videoMeta: {
        ...video,
        embedUrl: 'javascript:alert(1)',
      },
    };

    const save1 = await request(app)
      .post('/api/library/save')
      .send({
        resourceId: video.id,
        action: 'save',
        itemSnapshot: { kind: 'resource', item: snapshotItem },
      });
    expect(save1.status).toBe(200);
    expect(save1.body.saved).toBe(true);

    const save2 = await request(app)
      .post('/api/library/save')
      .send({
        resourceId: video.id,
        action: 'save',
        itemSnapshot: { kind: 'resource', item: snapshotItem },
      });
    expect(save2.status).toBe(200);
    expect(save2.body.savedIds.filter((id: string) => id === video.id)).toHaveLength(1);

    const libRes = await request(app).get('/api/library');
    const savedVideo = libRes.body.savedItemsMeta[video.id];
    expect(savedVideo.item.type).toBe('Video');
    expect(savedVideo.item.videoMeta.channelTitle).toBe('Stanford Online');
    expect(savedVideo.item.videoMeta.embedUrl).toBeUndefined();
    expect(savedVideo.item.videoMeta.embeddable).toBe(false);
  });

  it('persists library save, unsave, collections, and recent views in SQLite', async () => {
    const initial = await request(app).get('/api/library');
    expect(initial.status).toBe(200);
    expect(Array.isArray(initial.body.savedIds)).toBe(true);
    expect(initial.body.collections.length).toBeGreaterThanOrEqual(2);

    const saveRes = await request(app)
      .post('/api/library/save')
      .send({ resourceId: 'res-ocean-eddies', action: 'save' });
    expect(saveRes.status).toBe(200);
    expect(saveRes.body.saved).toBe(true);
    expect(saveRes.body.savedIds).toContain('res-ocean-eddies');

    const unsaveRes = await request(app).delete('/api/library/save/res-ocean-eddies');
    expect(unsaveRes.status).toBe(200);
    expect(unsaveRes.body.saved).toBe(false);
    expect(unsaveRes.body.savedIds).not.toContain('res-ocean-eddies');

    const colRes = await request(app)
      .post('/api/library/collections')
      .send({ name: 'Ocean & Earth', description: 'Marine and climate notes' });
    expect(colRes.status).toBe(201);
    expect(colRes.body.name).toBe('Ocean & Earth');
  });

  it('persists live RSS saved item snapshots across SQLite database reloads', async () => {
    const tmpDbPath = path.resolve(process.cwd(), 'data', 'test-persistence.db');
    if (fs.existsSync(tmpDbPath)) {
      fs.unlinkSync(tmpDbPath);
    }

    const discoverRes = await request(app).get('/api/discover?q=perovskite');
    const liveItem = discoverRes.body.items[0];
    expect(liveItem).toBeDefined();

    const db1 = await initializeDatabase(tmpDbPath);
    const app1 = createApp(
      testConfig,
      db1,
      createAIProvider('demo', false),
      createMockRssService(),
      createMockWikipediaService()
    );
    const saveRes = await request(app1)
      .post('/api/library/save')
      .send({
        resourceId: liveItem.id,
        action: 'save',
        itemSnapshot: { kind: 'resource', item: liveItem },
      });
    expect(saveRes.status).toBe(200);
    expect(saveRes.body.savedIds).toContain(liveItem.id);
    db1.close();

    // Reload from disk and verify both ID and snapshot metadata survive
    const db2 = await initializeDatabase(tmpDbPath);
    const app2 = createApp(
      testConfig,
      db2,
      createAIProvider('demo', false),
      createMockRssService(),
      createMockWikipediaService()
    );
    const libRes = await request(app2).get('/api/library');
    expect(libRes.status).toBe(200);
    expect(libRes.body.savedIds).toContain(liveItem.id);
    expect(libRes.body.savedItemsMeta[liveItem.id].item.title).toBe(liveItem.title);
    db2.close();

    if (fs.existsSync(tmpDbPath)) {
      fs.unlinkSync(tmpDbPath);
    }
  });

  it('validates invalid inputs and returns structured 400/404/502 errors without stack traces', async () => {
    const badSave = await request(app).post('/api/library/save').send({ resourceId: '' });
    expect(badSave.status).toBe(400);
    expect(badSave.body.error.message).toBeDefined();

    const missingResource = await request(app)
      .post('/api/library/save')
      .send({ resourceId: 'non-existent-id' });
    expect(missingResource.status).toBe(404);

    const notFound = await request(app).get('/api/unknown-route');
    expect(notFound.status).toBe(404);

    const brokenRssService = {
      discoverResources: async () => {
        throw new Error('Internal secret failure at line 99');
      },
      discoverNews: async () => {
        throw new Error('Internal secret failure at line 99');
      },
    } as unknown as RssDiscoveryService;

    const errApp = createApp(
      testConfig,
      elioDb,
      createAIProvider('demo', false),
      brokenRssService,
      createMockWikipediaService()
    );
    const errRes = await request(errApp).get('/api/discover');
    expect(errRes.status).toBe(502);
    expect(errRes.body.error.message).toBe('Unable to fetch discovery feeds right now');
    expect(JSON.stringify(errRes.body)).not.toContain('Internal secret failure');
  });

  it('returns 503 degraded health when database fails to initialize', async () => {
    const degradedDb: ElioDatabase = {
      db: null,
      dbPath: ':memory:',
      status: 'error',
      errorMessage: 'Simulated disk error',
      save() {},
      close() {},
    };
    const degradedApp = createApp(
      testConfig,
      degradedDb,
      createAIProvider('demo', false),
      createMockRssService(),
      createMockWikipediaService()
    );
    const res = await request(degradedApp).get('/api/health');
    expect(res.status).toBe(503);
    expect(res.body.status).toBe('degraded');
    expect(res.body.database.status).toBe('error');
  });

  it('serves POST /api/ai/explain and POST /api/ai/summarize with validation and graceful error handling', async () => {
    const badExplain = await request(app).post('/api/ai/explain').send({ topic: '' });
    expect(badExplain.status).toBe(400);

    const explainRes = await request(app)
      .post('/api/ai/explain')
      .send({
        topic: 'Quantum computing',
        level: 'Beginner',
        question: 'What makes a qubit different from a classical bit?',
      });
    expect(explainRes.status).toBe(200);
    expect(explainRes.body.aiGenerated).toBe(true);
    expect(explainRes.body.mode).toBe('demo');
    expect(explainRes.body.level).toBe('Beginner');
    expect(explainRes.body.explanation).toContain('qubit');
    expect(Array.isArray(explainRes.body.keyPoints)).toBe(true);

    const badSummary = await request(app).post('/api/ai/summarize').send({});
    expect(badSummary.status).toBe(400);

    const summaryRes = await request(app)
      .post('/api/ai/summarize')
      .send({
        action: 'summarize',
        resource: {
          title: 'Voice Interfaces for Scientific Discovery',
          source: 'Nature Machine Intelligence',
          kind: 'research',
          content: 'Speech interfaces accelerate reading across scientific literature abstracts.',
          contentAvailability: 'abstract',
        },
      });
    expect(summaryRes.status).toBe(200);
    expect(summaryRes.body.aiGenerated).toBe(true);
    expect(summaryRes.body.contentAvailability).toBe('abstract');
    expect(summaryRes.body.contentNotice).toContain('full paper text was not retrieved');
    expect(summaryRes.body.keyTakeaways.length).toBeGreaterThan(0);

    const failingAiProvider: AIProvider = {
      name: 'gemini',
      getStatus: () => ({ provider: 'gemini', configured: true, mode: 'live' }),
      explain: async () => {
        throw new AIProviderError('rate_limited', 'Gemini rate limit reached.', 429);
      },
      explainTopic: async () => {
        throw new AIProviderError('rate_limited', 'Gemini rate limit reached.', 429);
      },
      summarizeResource: async () => {
        throw new AIProviderError('unavailable', 'Gemini service unreachable.', 503);
      },
      voiceConverse: async () => {
        throw new AIProviderError('unavailable', 'Gemini voice service unreachable.', 503);
      },
    };

    const failingAiApp = createApp(
      testConfig,
      elioDb,
      failingAiProvider,
      createMockRssService(),
      createMockWikipediaService()
    );

    const failExplain = await request(failingAiApp)
      .post('/api/ai/explain')
      .send({ topic: 'Physics', level: 'Intermediate' });
    expect(failExplain.status).toBe(429);
    expect(failExplain.body.error.message).toBe('Gemini rate limit reached.');

    const failSummary = await request(failingAiApp)
      .post('/api/ai/summarize')
      .send({
        resource: { title: 'Sample', contentAvailability: 'metadata_only' },
      });
    expect(failSummary.status).toBe(503);
  });

  it('supports multilingual /api/ai/explain and /api/ai/summarize with default English and 400 validation', async () => {
    const defaultExplain = await request(app)
      .post('/api/ai/explain')
      .send({ topic: 'Photosynthesis', level: 'Beginner' });
    expect(defaultExplain.status).toBe(200);
    expect(defaultExplain.body.language).toBe('English');
    expect(defaultExplain.body.languageCode).toBe('en-US');

    const mlExplain = await request(app)
      .post('/api/ai/explain')
      .send({
        topic: 'Quantum computing',
        level: 'Beginner',
        language: 'Malayalam',
        question: 'enthanu quantum computing?',
      });
    expect(mlExplain.status).toBe(200);
    expect(mlExplain.body.language).toBe('Malayalam');
    expect(mlExplain.body.languageCode).toBe('ml-IN');
    expect(mlExplain.body.explanation).toContain('മലയാളം');
    expect(mlExplain.body.explanation).toContain('Malayalam-English');

    const hiExplain = await request(app)
      .post('/api/ai/explain')
      .send({
        topic: 'Neural networks',
        level: 'Intermediate',
        language: 'Hindi',
      });
    expect(hiExplain.status).toBe(200);
    expect(hiExplain.body.language).toBe('Hindi');
    expect(hiExplain.body.languageCode).toBe('hi-IN');

    const esSummary = await request(app)
      .post('/api/ai/summarize')
      .send({
        action: 'summarize',
        language: 'Spanish',
        resource: {
          title: 'Grid Storage Breakthrough',
          source: 'MIT News',
          content: 'Long-duration storage cuts renewable curtailment.',
          contentAvailability: 'excerpt',
        },
      });
    expect(esSummary.status).toBe(200);
    expect(esSummary.body.language).toBe('Spanish');
    expect(esSummary.body.languageCode).toBe('es-ES');
    expect(esSummary.body.summary).toContain('Español');

    const badExplainLang = await request(app)
      .post('/api/ai/explain')
      .send({ topic: 'Physics', level: 'Beginner', language: 'Klingon' });
    expect(badExplainLang.status).toBe(400);
    expect(badExplainLang.body.error.message).toContain('Unsupported AI response language');

    const badSummaryLang = await request(app)
      .post('/api/ai/summarize')
      .send({
        language: 'Klingon',
        resource: { title: 'Test', contentAvailability: 'metadata_only' },
      });
    expect(badSummaryLang.status).toBe(400);
    expect(badSummaryLang.body.error.message).toContain('Unsupported AI response language');
  });
});
